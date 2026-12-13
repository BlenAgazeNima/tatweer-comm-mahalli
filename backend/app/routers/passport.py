from uuid import UUID
from app.services.catalogue import PUBLIC_PRODUCT, public_products

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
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


class UpdateNoteRequest(BaseModel):
    personal_note: str | None = Field(
        default=None,
        max_length=500
    )


# Retrieve saved products

@router.get("")
def get_passport(
    user: dict = Depends(require_roles("customer")),
    client: Client = Depends(get_authenticated_client)
):

    response = (
        client.table("saved_products")
        .select(f"id, product_id, personal_note, saved_at, products({PUBLIC_PRODUCT})")
        .eq("products.status", "published")
        .eq("products.producers.status", "approved")
        .neq("products.producers.listing_type", "demo")
        .eq("products.product_variants.is_active", True)
        .eq("user_id", user["id"])
        .order("saved_at", desc=True)
        .execute()
    )

    return {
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


# Update personal note

@router.patch("/{product_id}")
def update_note(
    product_id: UUID,
    request: UpdateNoteRequest,
    user: dict = Depends(require_roles("customer")),
    client: Client = Depends(get_authenticated_client)
):

    response = (
        client.table("saved_products")
        .update({
            "personal_note": request.personal_note
        })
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
        "message": "Personal note updated.",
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