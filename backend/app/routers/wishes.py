from uuid import UUID
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.services.catalogue import PUBLIC_PRODUCT, public_products
from app.services.admin_service import get_admin_client
from supabase import Client
from postgrest.exceptions import APIError
from app.services.auth_service import (
    require_roles,
    get_authenticated_client
)


router = APIRouter(
    prefix="/api/wishes",
    tags=["Mahalli Wishes"]
)


Emirate = Literal[
    "Abu Dhabi",
    "Dubai",
    "Sharjah",
    "Ajman",
    "Umm Al Quwain",
    "Ras Al Khaimah",
    "Fujairah"
]


class Recipient(BaseModel):
    recipient_id: UUID


class CreateWishRequest(Recipient):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True, allow_inf_nan=False)

    product_name: str = Field(
        min_length=2,
        max_length=150
    )

    description: str | None = Field(
        default=None,
        max_length=1000
    )

    category_id: UUID | None = None
    product_id: UUID | None = None

    emirate: Emirate

    city: str | None = Field(
        default=None,
        max_length=100
    )

    preferred_price_min: float | None = Field(
        default=None,
        ge=0
    )

    preferred_price_max: float | None = Field(
        default=None,
        ge=0
    )

    preferred_purchase_method: Literal[
        "delivery",
        "physical_store",
        "either"
    ] = "either"

    @model_validator(mode="after")
    def validate_wish(self):

        self.product_name = self.product_name.strip()

        if len(self.product_name) < 2:
            raise ValueError(
                "Please enter a valid product name."
            )

        if (
            self.preferred_price_min is not None
            and self.preferred_price_max is not None
            and self.preferred_price_min > self.preferred_price_max
        ):
            raise ValueError(
                "Minimum price cannot exceed maximum price."
            )

        return self


class UpdateWishStatusRequest(BaseModel):

    status: Literal[
        "fulfilled",
        "withdrawn"
    ]


def reachable(client):
    return (client.table("producers").select("id,business_name,business_name_ar,emirate")
            .eq("status", "approved").neq("listing_type", "demo").not_.is_("owner_id", "null"))


def require_recipient(recipient_id):
    if not reachable(get_admin_client()).eq("id", str(recipient_id)).execute().data:
        raise HTTPException(422, "Choose an approved producer accepting wishes.")


@router.get("/recipients")
def recipients(user: dict = Depends(require_roles("customer"))):
    return {"producers": reachable(get_admin_client()).order("business_name").execute().data}


@router.patch("/{wish_id}/recipient")
def address_wish(wish_id: UUID, request: Recipient, user: dict = Depends(require_roles("customer"))):
    require_recipient(request.recipient_id)
    rows = (get_admin_client().table("wishes")
            .update({"recipient_id": str(request.recipient_id), "suggested_product_id": None})
            .eq("id", str(wish_id)).eq("user_id", user["id"]).eq("status", "active")
            .is_("recipient_id", "null").execute().data)
    if not rows:
        raise HTTPException(404, "Unsent active wish not found.")
    return {"sent": True}


def owned_shops(client, user):
    return reachable(client).eq("owner_id", user["id"]).execute().data


@router.get("/inbox")
def inbox(user: dict = Depends(require_roles("producer"))):
    client = get_admin_client()
    shops = owned_shops(client, user)
    if not shops:
        raise HTTPException(403, "Approved business required.")
    ids = [shop["id"] for shop in shops]
    # Never return account IDs, contact details or city to the producer.
    rows = (client.table("wishes").select(
        "id,recipient_id,product_name,description,emirate,preferred_price_min,preferred_price_max,"
        "preferred_purchase_method,suggested_product_id,created_at")
        .in_("recipient_id", ids).eq("status", "active").order("created_at", desc=True).execute().data)
    products = (client.table("products").select("id,name,name_ar,producer_id")
                .in_("producer_id", ids).eq("status", "published").eq("is_available", True)
                .order("name").execute().data)
    return {"wishes": rows, "products": products, "shops": shops}


class Suggestion(BaseModel):
    product_id: UUID


@router.patch("/{wish_id}/suggestion")
def suggest(wish_id: UUID, request: Suggestion, user: dict = Depends(require_roles("producer"))):
    client = get_admin_client()
    ids = [shop["id"] for shop in owned_shops(client, user)]
    if not ids:
        raise HTTPException(403, "Approved business required.")
    product = (client.table("products").select("producer_id").eq("id", str(request.product_id))
               .in_("producer_id", ids).eq("status", "published").eq("is_available", True).execute().data)
    if not product:
        raise HTTPException(404, "Available product not found.")
    rows = (client.table("wishes").update({"suggested_product_id": str(request.product_id)})
            .eq("id", str(wish_id)).eq("recipient_id", product[0]["producer_id"])
            .eq("status", "active").execute().data)
    if not rows:
        raise HTTPException(404, "Active wish not found.")
    return {"sent": True}


# Retrieve customer's wishes

@router.get("")
def get_my_wishes(
    user: dict = Depends(require_roles("customer")),
    client: Client = Depends(get_authenticated_client)
):

    response = (
        client.table("wishes")
        .select("*")
        .eq("user_id", user["id"])
        .order("created_at", desc=True)
        .execute()
    )

    ids = [row["suggested_product_id"] for row in response.data if row.get("suggested_product_id")]
    if ids:
        matches = (public_products(client.table("products").select(PUBLIC_PRODUCT))
                   .in_("id", ids).eq("is_available", True).execute().data)
        lookup = {(p["id"], p["producer_id"]): p for p in matches}
        for row in response.data:
            row["suggestion"] = lookup.get((row.get("suggested_product_id"), row["recipient_id"]))
    return {
        "total": len(response.data),
        "wishes": response.data
    }


# Create a wish

@router.post("", status_code=201)
def create_wish(
    request: CreateWishRequest,
    user: dict = Depends(require_roles("customer")),
    client: Client = Depends(get_authenticated_client)
):

    require_recipient(request.recipient_id)
    if request.category_id:

        category = (
            client.table("categories")
            .select("id")
            .eq("id", str(request.category_id))
            .limit(1)
            .execute()
        )

        if not category.data:
            raise HTTPException(
                status_code=404,
                detail="Category not found."
            )

    if request.product_id:

        product = (
            public_products(client.table("products").select(PUBLIC_PRODUCT))
            .eq("id", str(request.product_id))
            .limit(1)
            .execute()
        )

        if not product.data:
            raise HTTPException(
                status_code=404,
                detail="Product not found."
            )

        if product.data[0]["producer_id"] != str(request.recipient_id):
            raise HTTPException(422, "Product belongs to a different producer.")
        product_category = product.data[0]["category_id"]

        if (
            request.category_id
            and str(request.category_id) != product_category
        ):
            raise HTTPException(
                status_code=422,
                detail="Category does not match the selected product."
            )

    data = request.model_dump(
        mode="json",
        exclude_none=True
    )

    if request.product_id and not request.category_id:
        if product_category:
            data["category_id"] = product_category

    data["user_id"] = user["id"]

    try:
        response = (
            client.table("wishes")
            .insert(data)
            .execute()
        )

    except APIError as error:

        if error.code == "23505":
            raise HTTPException(
                status_code=409,
                detail=(
                    "You already have an active wish "
                    "for this product in this emirate."
                )
            )

        raise

    return {
        "message": "Your Mahalli Wish has been submitted.",
        "wish": response.data[0]
    }


# Withdraw or mark a wish as fulfilled

@router.patch("/{wish_id}/status")
def update_wish_status(
    wish_id: UUID,
    request: UpdateWishStatusRequest,
    user: dict = Depends(require_roles("customer")),
    client: Client = Depends(get_authenticated_client)
):

    response = (
        client.table("wishes")
        .update({
            "status": request.status
        })
        .eq("id", str(wish_id))
        .eq("user_id", user["id"])
        .eq("status", "active")
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=404,
            detail="Active wish not found."
        )

    return {
        "message": "Wish status updated successfully.",
        "wish": response.data[0]
    }

# Permanently delete a wish

@router.delete("/{wish_id}")
def delete_wish(
    wish_id: UUID,
    user: dict = Depends(require_roles("customer")),
    client: Client = Depends(get_authenticated_client)
):

    response = (
        client.table("wishes")
        .delete()
        .eq("id", str(wish_id))
        .eq("user_id", user["id"])
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=404,
            detail="Wish not found."
        )

    return {
        "message": "Wish permanently deleted."
    }
