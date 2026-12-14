"""Private Supabase review queue."""
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, UploadFile, Form
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from app.routers.producer_images import optimize_image

from app.services.admin_service import get_admin_client
from app.services.auth_service import require_roles

router = APIRouter(prefix="/api/memories", tags=["Community memories"])


class Memory(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str = Field(min_length=3, max_length=150)
    credit: str = Field(default="", max_length=60, pattern=r"^[^\r\n]*$")
    content: str = Field(min_length=30)
    consent: Literal[True]


class Review(BaseModel):
    decision: Literal["publish", "decline"]


@router.post("", status_code=201)
def submit(memory: Memory, user: dict = Depends(require_roles("customer"))):
    return save_memory(memory, user)


@router.post("/with-cover", status_code=201)
def with_cover(file: UploadFile, title: str = Form(), content: str = Form(),
               consent: bool = Form(), credit: str = Form(""),
               user: dict = Depends(require_roles("customer"))):
    try:
        memory = Memory(title=title, content=content, consent=consent, credit=credit)
    except ValidationError as exc:
        raise HTTPException(422, exc.errors()[0]["msg"]) from exc
    return save_memory(memory, user, optimize_image(file))


def save_memory(memory, user, photo=None):
    key = str(uuid4())
    client = get_admin_client()
    if photo:
        bucket = client.storage.from_("memory-photos")
        try:
            bucket.upload(path=f"{key}.webp", file=photo, file_options={"content-type":"image/webp"})
        except Exception as exc:
            raise HTTPException(502, "Photo upload failed. Please retry.") from exc
    try:
        client.table("community_memories").insert({
            "id": key, "owner": user["id"], "title": memory.title,
            "credit": memory.credit or "Anonymous", "content": memory.content,
        }).execute()
    except Exception:
        if photo:
            bucket.remove([f"{key}.webp"])
        raise
    return {"id": key, "status": "pending"}


def attach_photos(rows, *, published=False):
    # Only sign keys from the admin queue or verified, published memories.
    mapping = {}
    for row in rows:
        try:
            key = str(UUID(row["slug"].removeprefix("memory-") if published else row["id"]))
        except (KeyError, ValueError):
            continue
        if not published or row["slug"] == "memory-" + key:
            mapping[key] = row
    if not mapping:
        return
    client = get_admin_client()
    if published:
        matches = (client.table("community_memories").select("id").eq("status", "published")
                   .in_("id", list(mapping)).execute().data)
        mapping = {item["id"]: mapping[item["id"]] for item in matches}
    if mapping:
        keys = list(mapping)
        links = client.storage.from_("memory-photos").create_signed_urls(
            [key + ".webp" for key in keys], 900)
        for link in links:
            key = (link.get("path") or "").removesuffix(".webp")
            if key in mapping and link.get("signedURL") and not link.get("error"):
                mapping[key]["cover_image_url"] = link["signedURL"]


@router.get("/mine")
def mine(user: dict = Depends(require_roles("customer"))):
    rows = (get_admin_client().table("community_memories").select("id,title,status,created")
            .eq("owner", user["id"]).order("created", desc=True).execute())
    return {"memories": rows.data}


@router.get("/pending")
def pending(user: dict = Depends(require_roles("admin"))):
    rows = (get_admin_client().table("community_memories").select("id,title,credit,content,created")
            .eq("status", "pending").order("created").execute())
    attach_photos(rows.data)
    return {"memories": rows.data}


@router.patch("/{key}")
def review(key: UUID, request: Review, user: dict = Depends(require_roles("admin"))):
    status = "published" if request.decision == "publish" else "declined"
    result = get_admin_client().rpc("review_community_memory", {
        "p_id": str(key), "p_reviewer": user["id"], "p_status": status,
    }).execute()
    if not result.data:
        raise HTTPException(409, "This submission is no longer pending.")
    return {"status": status}
