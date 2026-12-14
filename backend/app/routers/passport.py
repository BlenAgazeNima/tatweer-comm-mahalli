from datetime import date, datetime, timedelta, timezone
from typing import Literal
from uuid import UUID
from app.services.purchase import valid_purchase_url
from app.services.catalogue import PUBLIC_PRODUCT, public_products

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator
from postgrest.exceptions import APIError
from supabase import Client

from app.services.auth_service import (
    require_roles,
    get_authenticated_client
)


router = APIRouter(
    prefix="/api/passport",
    tags=["Digital Passport"]
)


class SaveProductRequest(BaseModel):
    product_id: UUID
    personal_note: str | None = Field(
        default=None,
        max_length=500
    )


class JournalUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    personal_note: str | None = Field(None, max_length=500)
    experience: Literal["online", "festival", "tried", "purchased"] | None = None
    discovered_on: date | None = None
    festival_name: str | None = Field(None, max_length=160)
    discovery_location: str | None = Field(None, max_length=160)
    memory: str | None = Field(None, max_length=5000)

    @field_validator("discovered_on")
    @classmethod
    def not_future(cls, value):
        if value and value > datetime.now(timezone(timedelta(hours=4))).date():
            raise ValueError("Discovery dates cannot be in the future.")
        return value


class Cover(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    display_name: str | None = Field(..., min_length=1, max_length=60)


@router.put("/cover")
def save_cover(request: Cover, user: dict = Depends(require_roles("customer")),
               client: Client = Depends(get_authenticated_client)):
    client.table("passport_covers").upsert({
        "user_id": user["id"], "display_name": request.display_name
    }, on_conflict="user_id").execute()
    return request


def attach_links(client, entries):
    products = [entry["products"] for entry in entries if entry.get("products")]
    makers = {p["producer_id"] for p in products}
    if not makers:
        return
    channels = (client.table("purchase_channels")
                .select("id,producer_id,product_id,label,url,is_primary")
                .in_("producer_id", list(makers)).eq("is_active", True)
                .order("is_primary", desc=True).execute().data)
    for product in products:
        applicable = [c for c in channels if c["producer_id"] == product["producer_id"]
                      and c["product_id"] in (None, product["id"]) and valid_purchase_url(c["url"])]
        product["purchase_channels"] = sorted(applicable, key=lambda c: c["product_id"] is None)


# Retrieve saved products

@router.get("")
def get_passport(
    user: dict = Depends(require_roles("customer")),
    client: Client = Depends(get_authenticated_client)
):

    response = (
        client.table("saved_products")
        .select(f"id, product_id, personal_note, saved_at, experience, discovered_on, festival_name, discovery_location, memory, products({PUBLIC_PRODUCT})")
        .eq("products.status", "published")
        .eq("products.producers.status", "approved")
        .neq("products.producers.listing_type", "demo")
        .eq("products.product_variants.is_active", True)
        .eq("user_id", user["id"])
        .order("saved_at", desc=True)
        .execute()
    )

    attach_links(client, response.data)
    covers = (client.table("passport_covers").select("display_name")
              .eq("user_id", user["id"]).limit(1).execute().data)
    return {
        "display_name": covers[0]["display_name"] if covers else None,
        "total": len(response.data),
        "saved_products": response.data
    }


# Save a product

@router.post("", status_code=201)
def save_product(
    request: SaveProductRequest,
    user: dict = Depends(require_roles("customer")),
    client: Client = Depends(get_authenticated_client)
):

    product_id = str(request.product_id)

    product = (
        public_products(client.table("products").select(PUBLIC_PRODUCT))
        .eq("id", product_id)
        .limit(1)
        .execute()
    )

    if not product.data:
        raise HTTPException(
            status_code=404,
            detail="Product not found."
        )

    try:
        response = (
            client.table("saved_products")
            .insert({
                "user_id": user["id"],
                "product_id": product_id,
                "personal_note": request.personal_note
            })
            .execute()
        )

    except APIError as error:

        if error.code == "23505":
            raise HTTPException(
                status_code=409,
                detail="Product is already in your passport."
            )

        raise

    return {
        "message": "Product added to your Digital Passport.",
        "saved_product": response.data[0]
    }


# Partial edits preserve existing notes and unedited journal fields.

@router.patch("/{product_id}")
def update_entry(
    product_id: UUID,
    request: JournalUpdate,
    user: dict = Depends(require_roles("customer")),
    client: Client = Depends(get_authenticated_client)
):

    changes = request.model_dump(mode="json", exclude_unset=True)
    if not changes:
        raise HTTPException(422, "Choose at least one journal field.")
    response = (
        client.table("saved_products")
        .update(changes)
        .eq("user_id", user["id"])
        .eq("product_id", str(product_id))
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=404,
            detail="Saved product not found."
        )

    return {
        "message": "Journal entry updated.",
        "saved_product": response.data[0]
    }


# Remove saved product

@router.delete("/{product_id}")
def remove_product(
    product_id: UUID,
    user: dict = Depends(require_roles("customer")),
    client: Client = Depends(get_authenticated_client)
):

    response = (
        client.table("saved_products")
        .delete()
        .eq("user_id", user["id"])
        .eq("product_id", str(product_id))
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=404,
            detail="Saved product not found."
        )

    return {
        "message": "Product removed from your Digital Passport."
    }
