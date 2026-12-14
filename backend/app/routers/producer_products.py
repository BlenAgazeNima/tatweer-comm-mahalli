import logging

from uuid import UUID, uuid5, NAMESPACE_URL
from app.services.purchase import valid_purchase_url
from typing import Literal
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, ConfigDict

from app.services.auth_service import require_roles
from app.services.admin_service import get_admin_client


router = APIRouter(
    prefix="/api/producer/products",
    tags=["Producer Product Management"]
)

logger = logging.getLogger(__name__)


class CreateProductRequest(BaseModel):

    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid",
        allow_inf_nan=False
    )

    name: str = Field(
        min_length=2,
        max_length=150
    )

    name_ar: str | None = Field(
        default=None,
        max_length=150
    )

    description: str = Field(
        min_length=10
    )

    description_ar: str | None = Field(
        default=None
    )

    category_id: UUID

    price: float | None = Field(
        default=None,
        ge=0,
        le=99999999.99
    )

    ingredients: list[str] = Field(
        default_factory=list,
        max_length=50
    )

    flavors: list[str] = Field(
        default_factory=list,
        max_length=30
    )

    tags: list[str] = Field(
        default_factory=list,
        max_length=30
    )

    cultural_significance: str | None = Field(
        default=None,
        max_length=2000
    )

    origin: str | None = Field(
        default=None,
        max_length=150
    )

    festival_names: list[str] = Field(
        default_factory=list,
        max_length=20
    )

    is_available: bool | None = None


# ==========================================
# VERIFY BUSINESS OWNERSHIP AND APPROVAL
# ==========================================

def get_owned_business(user_id: str, *, for_content: bool = False):

    client = get_admin_client()

    businesses = (
        client.table("producers")
        .select("id, business_name, status, listing_type")
        .eq("owner_id", user_id)
        .execute()
    ).data

    if not businesses:
        raise HTTPException(
            status_code=404,
            detail="No registered business found."
        )

    if len(businesses) > 1:
        raise HTTPException(
            status_code=409,
            detail="Business selection required."
        )

    business = businesses[0]

    if for_content and business["status"] in ("pending", "approved"):
        return business

    if business["status"] != "approved" or business["listing_type"] == "demo":
        raise HTTPException(
            status_code=403,
            detail="Business approval is required."
        )

    return business


# ==========================================
# CREATE PRODUCT
# ==========================================

@router.post("", status_code=201)
def create_product(
    request: CreateProductRequest,
    user: dict = Depends(require_roles("producer"))
):

    client = get_admin_client()

    business = get_owned_business(user["id"], for_content=True)

    # Verify category
    category = (
        client.table("categories")
        .select("id")
        .eq("id", str(request.category_id))
        .limit(1)
        .execute()
    ).data

    if not category:
        raise HTTPException(
            status_code=404,
            detail="Product category not found."
        )

    data = request.model_dump(mode="json", exclude_none=True)

    # Assign protected fields on the server
    data["producer_id"] = business["id"]
    data["currency"] = "AED"
    data["status"] = "draft"
    data["is_featured"] = False

    try:

        response = (
            client.table("products")
            .insert(data)
            .execute()
        )

    except Exception:
        logger.exception("Product creation failed.")

        raise HTTPException(
            status_code=500,
            detail="Unable to create product."
        )

    return {
        "message": "Product draft created successfully.",
        "product": response.data[0]
    }


# ==========================================
# LIST OWN PRODUCTS
# ==========================================

@router.get("")
def list_own_products(
    user: dict = Depends(require_roles("producer"))
):

    client = get_admin_client()

    business = get_owned_business(user["id"], for_content=True)

    response = (
        client.table("products")
        .select("""
            *,
            categories(
                id,
                name,
                slug
            ),
            product_variants(*)
        """)
        .eq("producer_id", business["id"])
        .order("created_at", desc=True)
        .execute()
    )

    if response.data:
        keys = {story_key(p["id"]): p for p in response.data}
        stories = client.table("community_memories").select("id,status").eq(
            "owner", user["id"]).in_("id", list(keys)).execute().data
        for story in stories:
            keys[story["id"]]["story_status"] = story["status"]

    return {
        "business_name": business["business_name"],
        "total": len(response.data),
        "products": response.data
    }

# ==========================================
# PRODUCT UPDATE MODELS
# ==========================================

class UpdateProductRequest(BaseModel):

    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid",
        allow_inf_nan=False
    )

    name: str | None = Field(
        default=None,
        min_length=2,
        max_length=150
    )

    name_ar: str | None = Field(
        default=None,
        max_length=150
    )

    description: str | None = Field(
        default=None,
        min_length=10
    )

    description_ar: str | None = Field(
        default=None
    )

    category_id: UUID | None = None

    price: float | None = Field(
        default=None,
        ge=0,
        le=99999999.99
    )

    ingredients: list[str] | None = Field(
        default=None,
        max_length=50
    )

    flavors: list[str] | None = Field(
        default=None,
        max_length=30
    )

    tags: list[str] | None = Field(
        default=None,
        max_length=30
    )

    cultural_significance: str | None = Field(
        default=None,
        max_length=2000
    )

    origin: str | None = Field(
        default=None,
        max_length=150
    )

    festival_names: list[str] | None = Field(
        default=None,
        max_length=20
    )

    is_available: bool | None = None


class UpdateProductStatusRequest(BaseModel):

    model_config = ConfigDict(extra="forbid")

    status: Literal[
        "draft",
        "published",
        "archived"
    ]

# ==========================================
# VERIFY PRODUCT OWNERSHIP
# ==========================================

def get_owned_product(client, product_id, producer_id):

    response = (
        client.table("products")
        .select("*")
        .eq("id", str(product_id))
        .eq("producer_id", producer_id)
        .limit(1)
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=404,
            detail="Product not found."
        )

    return response.data[0]

# ==========================================
# EDIT PRODUCT
# ==========================================

@router.patch("/{product_id}")
def update_product(
    product_id: UUID,
    request: UpdateProductRequest,
    user: dict = Depends(require_roles("producer"))
):

    client = get_admin_client()

    business = get_owned_business(user["id"], for_content=True)

    product = get_owned_product(
        client,
        product_id,
        business["id"]
    )

    if product["status"] == "archived":
        raise HTTPException(
            status_code=409,
            detail="Restore this product before editing."
        )

    data = request.model_dump(
        mode="json",
        exclude_unset=True
    )

    if not data:
        raise HTTPException(
            status_code=422,
            detail="No changes were provided."
        )

    required_fields = [
        "name",
        "description",
        "category_id",
        "ingredients",
        "flavors",
        "tags",
        "festival_names",
        "is_available"
    ]

    for field in required_fields:

        if field in data and data[field] is None:
            raise HTTPException(
                status_code=422,
                detail=f"{field} cannot be null."
            )

    # Validate category changes
    if "category_id" in data:

        category = (
            client.table("categories")
            .select("id")
            .eq("id", data["category_id"])
            .limit(1)
            .execute()
        ).data

        if not category:
            raise HTTPException(
                status_code=404,
                detail="Product category not found."
            )

    # Prevent inconsistent variant pricing
    if "price" in data:

        variants = (
            client.table("product_variants")
            .select("id")
            .eq("product_id", str(product_id))
            .eq("is_active", True)
            .limit(1)
            .execute()
        ).data

        if variants:
            raise HTTPException(
                status_code=409,
                detail="Manage prices through product variants."
            )

    data["updated_at"] = (
        datetime.now(timezone.utc).isoformat()
    )

    response = (
        client.table("products")
        .update(data)
        .eq("id", str(product_id))
        .eq("producer_id", business["id"])
        .neq("status", "archived")
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=409,
            detail="Product could not be updated."
        )

    return {
        "message": "Product updated successfully.",
        "product": response.data[0]
    }


# ==========================================
# PUBLISH, UNPUBLISH, ARCHIVE AND RESTORE
# ==========================================

@router.patch("/{product_id}/status")
def update_product_status(
    product_id: UUID,
    request: UpdateProductStatusRequest,
    user: dict = Depends(require_roles("producer"))
):

    client = get_admin_client()

    business = get_owned_business(user["id"], for_content=request.status != "published")

    product = get_owned_product(
        client,
        product_id,
        business["id"]
    )

    current_status = product["status"]
    new_status = request.status

    allowed_transitions = {
        "draft": ["published", "archived"],
        "published": ["draft", "archived"],
        "archived": ["draft"]
    }

    if current_status == new_status:

        return {
            "message": "Product already has this status.",
            "product_id": str(product_id),
            "status": current_status
        }

    if new_status not in allowed_transitions.get(
        current_status, []
    ):
        raise HTTPException(
            status_code=409,
            detail="Invalid product status transition."
        )

    # Validate publication requirements
    if new_status == "published":

        links = client.table("purchase_channels").select("url,product_id").eq(
            "producer_id", business["id"]
        ).eq("is_active", True).execute().data
        if not any(link.get("product_id") in (None, str(product_id)) and
                   valid_purchase_url(link["url"]) for link in links):
            raise HTTPException(422, "Add a purchase link before publishing.")

        if not product["name"].strip():
            raise HTTPException(
                status_code=422,
                detail="Product name is required."
            )

        if not product["description"].strip():
            raise HTTPException(
                status_code=422,
                detail="Product description is required."
            )

        if not product["category_id"]:
            raise HTTPException(
                status_code=422,
                detail="Product category is required."
            )

    response = (
        client.table("products")
        .update({
            "status": new_status,
            "updated_at": (
                datetime.now(timezone.utc).isoformat()
            )
        })
        .eq("id", str(product_id))
        .eq("producer_id", business["id"])
        .eq("status", current_status)
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=409,
            detail="Product status could not be updated."
        )

    return {
        "message": (
            f"Product status changed to {new_status}."
        ),
        "product_id": str(product_id),
        "previous_status": current_status,
        "status": new_status
    }


def story_key(product_id):
    return str(uuid5(NAMESPACE_URL, f"mahalli:product-story:{product_id}"))


class ProductStory(BaseModel):
    content: str = Field(min_length=30)
    consent: Literal[True]
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


@router.post("/{product_id}/story", status_code=201)
def submit_product_story(product_id: UUID, story: ProductStory,
                         user: dict = Depends(require_roles("producer"))):
    client = get_admin_client()
    business = get_owned_business(user["id"])
    product = get_owned_product(client, product_id, business["id"])
    if product["status"] != "published":
        raise HTTPException(409, "Publish the product before sharing its story.")
    key = story_key(product_id)
    table = client.table("community_memories")
    if table.select("id").eq("id", key).execute().data:
        raise HTTPException(409, "Story already submitted.")
    client.table("community_memories").insert({
        "id": key, "owner": user["id"], "title": product["name"],
        "credit": business["business_name"], "content": story.content
    }).execute()
    return {"status": "pending"}
