from app.services.purchase import valid_purchase_url
import logging

from uuid import UUID
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, ConfigDict

from app.services.auth_service import require_roles
from app.services.admin_service import get_admin_client


router = APIRouter(
    prefix="/api/admin",
    tags=["Administration"]
)

logger = logging.getLogger(__name__)


class ReviewApplicationRequest(BaseModel):

    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid"
    )

    decision: Literal["approved", "rejected"]

    admin_notes: str | None = Field(
        default=None,
        max_length=2000
    )


# ==========================================
# LIST PRODUCER APPLICATIONS
# ==========================================

@router.get("/applications")
def list_applications(
    status: Literal[
        "pending",
        "approved",
        "rejected",
        "suspended"
    ] | None = None,

    user: dict = Depends(require_roles("admin"))
):

    client = get_admin_client()

    response = (
        client.table("producer_applications")
        .select("""
            id,
            applicant_id,
            producer_id,
            contact_name,
            contact_email,
            contact_phone,
            business_registration_number,
            additional_information,
            admin_notes,
            reviewed_by,
            reviewed_at,
            created_at,
            producers(
                id,
                business_name,
                business_name_ar,
                description,
                emirate,
                city,
                status,
                listing_type
            )
        """)
        .order("created_at", desc=True)
        .execute()
    )

    applications = [dict(row) for row in response.data]

    if status:
        applications = [
            application
            for application in applications
            if (
                application.get("producers") or {}
            ).get("status") == status
        ]

    if applications:
        owners = {row["producer_id"]: row for row in applications}
        links = client.table("purchase_channels").select("id,producer_id,label,url").in_(
            "producer_id", list(owners)).is_("product_id", "null").eq("is_active", True).execute().data
        for link in links:
            if valid_purchase_url(link["url"]):
                owners[link["producer_id"]].setdefault("store_links", []).append(link)

    return {
        "total": len(applications),
        "applications": applications
    }


# ==========================================
# REVIEW PRODUCER APPLICATION
# ==========================================

@router.patch("/applications/{application_id}/review")
def review_application(
    application_id: UUID,
    request: ReviewApplicationRequest,
    user: dict = Depends(require_roles("admin"))
):

    client = get_admin_client()

    if (
        request.decision == "rejected"
        and not request.admin_notes
    ):
        raise HTTPException(
            status_code=422,
            detail="Review notes are required for rejection."
        )

    response = (
        client.table("producer_applications")
        .select("""
            id,
            producer_id,
            producers(status)
        """)
        .eq("id", str(application_id))
        .limit(1)
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=404,
            detail="Application not found."
        )

    application = response.data[0]

    if (
        application.get("producers") or {}
    ).get("status") != "pending":
        raise HTTPException(
            status_code=409,
            detail="Application has already been reviewed."
        )

    try:

        result = client.rpc(
            "review_producer_application",
            {
                "p_application_id": str(application_id),
                "p_admin_id": user["id"],
                "p_decision": request.decision,
                "p_admin_notes": request.admin_notes
            }
        ).execute()

    except Exception:
        logger.exception("Application review failed.")

        raise HTTPException(
            status_code=500,
            detail="Unable to review application."
        )

    return {
        "message": (
            f"Application {request.decision} successfully."
        ),
        "application_id": str(application_id),
        "producer_id": result.data,
        "status": request.decision
    }