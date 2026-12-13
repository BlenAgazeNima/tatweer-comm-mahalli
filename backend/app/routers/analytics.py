from uuid import UUID
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.database import supabase
from app.services.catalogue import PUBLIC_PRODUCT, public_products
from app.services.purchase import valid_purchase_url

from app.services.auth_service import get_optional_user

from app.services.analytics_service import (
    track_product_view,
    track_channel_click
)


router = APIRouter(
    prefix="/api/analytics",
    tags=["Analytics"]
)


class ProductViewRequest(BaseModel):

    product_id: UUID

    source: Literal[
        "browse",
        "search",
        "ai_search",
        "qr",
        "passport",
        "direct"
    ] = "direct"


class ChannelClickRequest(BaseModel):

    channel_id: UUID
    product_id: UUID


# ==========================================
# PRODUCT VIEW TRACKING
# ==========================================

@router.post("/view")
def record_product_view(
    request: ProductViewRequest,
    user: dict | None = Depends(get_optional_user)
):

    product = (
        public_products(supabase.table("products").select(PUBLIC_PRODUCT))
        .eq("id", str(request.product_id))
        .limit(1)
        .execute()
    )

    if not product.data:
        raise HTTPException(
            status_code=404,
            detail="Product not found."
        )

    recorded = track_product_view(
        product_id=str(request.product_id),
        source=request.source,
        user_id=user["id"] if user else None,
        emirate=user["emirate"] if user else None
    )

    return {
        "recorded": recorded
    }


# ==========================================
# PURCHASE CHANNEL CLICK TRACKING
# ==========================================

@router.post("/click")
def record_channel_click(
    request: ChannelClickRequest,
    user: dict | None = Depends(get_optional_user)
):

    product = (
        public_products(supabase.table("products").select(PUBLIC_PRODUCT))
        .eq("id", str(request.product_id))
        .limit(1)
        .execute()
    )

    if not product.data:
        raise HTTPException(
            status_code=404,
            detail="Product not found."
        )

    channel = (
        supabase.table("purchase_channels")
        .select("id, product_id, producer_id, url")
        .eq("id", str(request.channel_id))
        .eq("is_active", True)
        .limit(1)
        .execute()
    )

    if not channel.data or not valid_purchase_url(channel.data[0]["url"]):
        raise HTTPException(
            status_code=404,
            detail="Purchase channel not found."
        )

    product_data = product.data[0]
    channel_data = channel.data[0]

    # Validate producer ownership
    if (
        channel_data["producer_id"]
        != product_data["producer_id"]
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid purchase channel for this product."
        )

    # Validate product-specific channels
    if (
        channel_data["product_id"] is not None
        and channel_data["product_id"]
        != str(request.product_id)
    ):
        raise HTTPException(
            status_code=400,
            detail="Purchase channel belongs to another product."
        )

    recorded = track_channel_click(
        channel_id=str(request.channel_id),
        product_id=str(request.product_id),
        user_id=user["id"] if user else None,
        emirate=user["emirate"] if user else None
    )

    return {
        "recorded": recorded,
        "url": channel_data["url"]
    }