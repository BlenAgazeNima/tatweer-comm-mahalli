from uuid import UUID
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.services.catalogue import PUBLIC_PRODUCT, public_products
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


class CreateWishRequest(BaseModel):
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