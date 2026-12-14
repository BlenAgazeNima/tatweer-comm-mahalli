import logging

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, ConfigDict

from app.services.auth_service import require_roles
from app.services.admin_service import get_admin_client


router = APIRouter(
    prefix="/api/producer",
    tags=["Producer Registration"]
)

logger = logging.getLogger(__name__)


Emirate = Literal[
    "Abu Dhabi",
    "Dubai",
    "Sharjah",
    "Ajman",
    "Umm Al Quwain",
    "Ras Al Khaimah",
    "Fujairah"
]


class ProducerRegistrationRequest(BaseModel):

    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid"
    )

    business_name: str = Field(
        min_length=2,
        max_length=150
    )

    business_name_ar: str | None = Field(
        default=None,
        max_length=150
    )

    description: str = Field(
        min_length=10,
        max_length=2000
    )

    emirate: Emirate

    city: str = Field(
        min_length=2,
        max_length=100
    )

    contact_name: str = Field(
        min_length=2,
        max_length=100
    )

    contact_phone: str | None = Field(
        default=None,
        max_length=30
    )

    business_registration_number: str | None = Field(
        default=None,
        max_length=100
    )

    additional_information: str | None = Field(
        default=None,
        max_length=2000
    )


# ==========================================
# REGISTER A PRODUCER
# ==========================================

@router.post("/register", status_code=201)
def register_producer(
    request: ProducerRegistrationRequest,
    user: dict = Depends(require_roles("customer"))
):

    client = get_admin_client()

    if not user.get("email_verified"):
        raise HTTPException(403, "Verify your email before applying.")

    if not user.get("email"):
        raise HTTPException(
            status_code=400,
            detail="An account email is required."
        )

    existing = (
        client.table("producers")
        .select("id")
        .eq("owner_id", user["id"])
        .limit(1)
        .execute()
    ).data

    if existing:
        raise HTTPException(
            status_code=409,
            detail="You already have a registered business."
        )

    try:

        response = client.rpc(
            "register_producer",
            {
                "p_user_id": user["id"],
                "p_business_name": request.business_name,
                "p_business_name_ar": request.business_name_ar,
                "p_description": request.description,
                "p_emirate": request.emirate,
                "p_city": request.city,
                "p_contact_name": request.contact_name,
                "p_contact_email": user["email"],
                "p_contact_phone": request.contact_phone,
                "p_registration_number":
                    request.business_registration_number,
                "p_additional_information":
                    request.additional_information
            }
        ).execute()

    except Exception:
        logger.exception("Producer registration failed.")

        raise HTTPException(
            status_code=500,
            detail="Unable to complete producer registration."
        )

    return {
        "message": (
            "Your business application has been "
            "submitted successfully."
        ),
        "producer_id": response.data,
        "role": "producer",
        "status": "pending"
    }


# ==========================================
# CHECK APPLICATION STATUS
# ==========================================

@router.get("/application")
def get_application(
    user: dict = Depends(require_roles("producer"))
):

    client = get_admin_client()

    response = (
        client.table("producer_applications")
        .select("""
            id,
            producer_id,
            contact_name,
            contact_email,
            contact_phone,
            business_registration_number,
            additional_information,
            created_at,
            reviewed_at,
            admin_notes,
            producers(
                id,
                business_name,
                business_name_ar,
                description,
                emirate,
                city,
                status
            )
        """)
        .eq("applicant_id", user["id"])
        .limit(1)
        .execute()
    )

    return {
        "application": response.data[0] if response.data else None
    }
