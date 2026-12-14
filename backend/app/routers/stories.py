from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, Form
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from app.routers.producer_images import BUCKET_NAME, optimize_image

from app.routers.producer_products import get_owned_business
from app.routers.memories import attach_photos
from app.services.admin_service import get_admin_client
from app.services.auth_service import require_roles

from app.database import supabase
from app.services.catalogue import PUBLIC_PRODUCT


router = APIRouter(
    prefix="/api/stories",
    tags=["Cultural Heritage Stories"]
)


STORY_FIELDS = """
    id,
    title,
    title_ar,
    slug,
    summary,
    summary_ar,
    cover_image_url,
    image_credit,
    region,
    reading_time_minutes,
    is_featured,
    published_at,
    categories(id, name, slug),
    producers(id, business_name, city, emirate)
"""


class HeritageStory(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    title: str = Field(min_length=3, max_length=150)
    summary: str = Field(min_length=10)
    content: str = Field(min_length=30)


@router.post("", status_code=201)
def publish_story(story: HeritageStory, user: dict = Depends(require_roles("producer"))):
    return save_story(story, user)


@router.post("/with-cover", status_code=201)
def publish_with_cover(file: UploadFile, title: str = Form(), summary: str = Form(),
                       content: str = Form(), user: dict = Depends(require_roles("producer"))):
    try:
        story = HeritageStory(title=title, summary=summary, content=content)
    except ValidationError as exc:
        raise HTTPException(422, detail=exc.errors()[0]["msg"]) from exc
    return save_story(story, user, file)


def save_story(story, user, file=None):
    business = get_owned_business(user["id"])
    row = {
        **story.model_dump(),
        "producer_id": business["id"],
        "slug": f"story-{uuid4().hex}",
        "status": "published",
        "published_at": datetime.now(timezone.utc).isoformat(),
        "source_urls": [],
        "is_featured": False,
    }
    client = get_admin_client()
    if file:
        image = optimize_image(file)
        bucket = client.storage.from_(BUCKET_NAME)
        path = f"{business['id']}/stories/{row['slug']}.webp"
        try:
            bucket.upload(path=path, file=image, file_options={"content-type": "image/webp"})
        except Exception as exc:
            raise HTTPException(502, detail="Cover upload failed. Your story was not published.") from exc
    try:
        if file:
            row["cover_image_url"] = bucket.get_public_url(path)
        client.table("cultural_stories").insert(row).execute()
    except Exception:
        if file:
            bucket.remove([path])
        raise
    return {"slug": row["slug"]}

@router.get("")
def get_stories(
    featured: bool | None = None,
    category: str | None = None,
    limit: int = Query(default=20, ge=1, le=100)
):

    query = (
        supabase.table("cultural_stories")
        .select(STORY_FIELDS)
        .eq("status", "published")
    )

    if featured is not None:
        query = query.eq("is_featured", featured)

    if category:

        categories = (
            supabase.table("categories")
            .select("id")
            .eq("slug", category)
            .limit(1)
            .execute()
        ).data

        if not categories:
            return {
                "total": 0,
                "stories": []
            }

        query = query.eq(
            "category_id",
            categories[0]["id"]
        )

    response = (
        query
        .order("published_at", desc=True)
        .limit(limit)
        .execute()
    )

    attach_photos(response.data, published=True)
    return {
        "total": len(response.data),
        "stories": response.data
    }


# ==========================================
# GET INDIVIDUAL STORY
# ==========================================

@router.get("/{slug}")
def get_story(slug: str):

    response = (
        supabase.table("cultural_stories")
        .select(
            STORY_FIELDS +
            ", content, content_ar, source_urls"
        )
        .eq("slug", slug)
        .eq("status", "published")
        .limit(1)
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=404,
            detail="Story not found."
        )

    story = response.data[0]
    attach_photos([story], published=True)

    related = (
        supabase.table("story_products")
        .select(f"""product_id, products!inner({PUBLIC_PRODUCT})""")
        .eq("products.status", "published")
        .eq("products.producers.status", "approved")
        .neq("products.producers.listing_type", "demo")
        .eq("products.product_variants.is_active", True)
        .eq("story_id", story["id"])
        .execute()
    )

    story["related_products"] = [
        item["products"]
        for item in related.data
        if item.get("products")
    ]

    return story
