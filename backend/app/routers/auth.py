from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, SecretStr
from supabase import create_client
from supabase_auth.errors import AuthApiError
from app.config import SUPABASE_URL, SUPABASE_KEY
from app.services.admin_service import get_admin_client

from app.services.auth_service import (
    get_current_user, require_roles
)


router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)


@router.get("/me")
def get_my_profile(
    user: dict = Depends(get_current_user)
):
    return {
        "authenticated": True,
        "user": user
    }


class CloseAccount(BaseModel):
    model_config = ConfigDict(extra="forbid")
    password: SecretStr


@router.delete("/me")
def close_account(body: CloseAccount, user: dict = Depends(require_roles("customer", "producer"))):
    # Reauthenticate separately so the service client never inherits a user session.
    verifier = create_client(SUPABASE_URL, SUPABASE_KEY)
    try:
        proof = verifier.auth.sign_in_with_password({
            "email": user["email"], "password": body.password.get_secret_value()
        })
    except AuthApiError as exc:
        raise HTTPException(403, "Could not confirm your password.") from exc
    if not proof.user or str(proof.user.id) != user["id"] or not proof.session:
        raise HTTPException(403, "Could not confirm your account.")
    try:
        get_admin_client().auth.admin.delete_user(user["id"])
    except AuthApiError as exc:
        raise HTTPException(409, "Account deletion could not be completed. Contact Mahalli support.") from exc
    return {"deleted": True}
