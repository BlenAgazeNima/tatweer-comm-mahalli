from uuid import UUID
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, ConfigDict, HttpUrl

from app.services.auth_service import require_roles
from app.services.admin_service import get_admin_client
from app.routers.producer_products import get_owned_business
from app.services.purchase import valid_purchase_url


router = APIRouter(
    prefix="/api/producer/channels",
    tags=["Producer Purchase Channels"]
)


class CreateChannelRequest(BaseModel):

    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid"
    )

    product_id: UUID | None = None

    channel_type: Literal[
        "website",
        "whatsapp",
        "instagram",
        "noon",
        "amazon",
        "marketplace",
        "other"
    ]

    label: str = Field(
        min_length=2,
        max_length=100
    )

    url: HttpUrl

    is_primary: bool = False


# ==========================================
# CREATE PURCHASE CHANNEL
# ==========================================

@router.post("", status_code=201)
def create_channel(
    request: CreateChannelRequest,
    user: dict = Depends(require_roles("producer"))
):

    client = get_admin_client()
    business = get_owned_business(user["id"], for_content=True)

    if not valid_purchase_url(str(request.url)):
        raise HTTPException(
            status_code=422,
            detail="Only HTTPS links are allowed."
        )

    if request.product_id:

        product = (
            client.table("products")
            .select("id")
            .eq("id", str(request.product_id))
            .eq("producer_id", business["id"])
            .neq("status", "archived")
            .limit(1)
            .execute()
        ).data

        if not product:
            raise HTTPException(
                status_code=404,
                detail="Product not found."
            )

    data = request.model_dump(mode="json")

    data["producer_id"] = business["id"]
    data["is_active"] = True

    response = (
        client.table("purchase_channels")
        .insert(data)
        .execute()
    )

    return {
        "message": "Purchase channel created successfully.",
        "channel": response.data[0]
    }


# ==========================================
# LIST OWN PURCHASE CHANNELS
# ==========================================

@router.get("")
def list_channels(
    user: dict = Depends(require_roles("producer"))
):

    client = get_admin_client()
    business = get_owned_business(user["id"], for_content=True)

    response = (
        client.table("purchase_channels")
        .select("*")
        .eq("producer_id", business["id"])
        .order("created_at", desc=True)
        .execute()
    )

    return {
        "total": len(response.data),
        "channels": response.data
    }


# ==========================================
# ACTIVATE OR DEACTIVATE CHANNEL
# ==========================================

class ChannelStatusRequest(BaseModel):

    model_config = ConfigDict(extra="forbid")

    is_active: bool


@router.patch("/{channel_id}/status")
def update_channel_status(
    channel_id: UUID,
    request: ChannelStatusRequest,
    user: dict = Depends(require_roles("producer"))
):

    client = get_admin_client()
    business = get_owned_business(user["id"], for_content=True)

    if not request.is_active:
        active = client.table("purchase_channels").select("id,product_id,url").eq(
            "producer_id", business["id"]).eq("is_active", True).execute().data
        target = next((link for link in active if link["id"] == str(channel_id)), None)
        if target:
            remaining = {link["product_id"] for link in active
                         if link["id"] != str(channel_id) and valid_purchase_url(link["url"])}
            if None not in remaining:
                live = client.table("products").select("id").eq(
                    "producer_id", business["id"]).eq("status", "published").execute().data
                if any(target["product_id"] in (None, row["id"]) and row["id"] not in remaining
                       for row in live):
                    raise HTTPException(409, "Add another purchase link or unpublish the product first.")

    response = (
        client.table("purchase_channels")
        .update({
            "is_active": request.is_active
        })
        .eq("id", str(channel_id))
        .eq("producer_id", business["id"])
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=404,
            detail="Purchase channel not found."
        )

    return {
        "message": "Purchase channel status updated.",
        "channel": response.data[0]
    }