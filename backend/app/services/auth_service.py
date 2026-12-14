import logging

from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from supabase import create_client

from app.config import SUPABASE_URL, SUPABASE_KEY


logger = logging.getLogger(__name__)

security = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security)
):

    if credentials is None:
        raise HTTPException(
            status_code=401,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"}
        )

    token = credentials.credentials

    try:
        client = create_client(
            SUPABASE_URL,
            SUPABASE_KEY
        )

        response = client.auth.get_user(token)

        user = response.user

        if user is None:
            raise ValueError("User not found.")

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token.",
            headers={"WWW-Authenticate": "Bearer"}
        )

    # Apply the authenticated user's token to database requests
    client.postgrest.auth(token)

    try:
        profile_response = (
            client.table("profiles")
            .select("id, full_name, role, emirate")
            .eq("id", str(user.id))
            .limit(1)
            .execute()
        )

    except Exception:
        logger.exception("Failed to retrieve user profile.")

        raise HTTPException(
            status_code=503,
            detail="Unable to retrieve user profile."
        )

    if not profile_response.data:
        raise HTTPException(
            status_code=403,
            detail="User profile not found."
        )

    profile = profile_response.data[0]

    return {
        "id": str(user.id),
        "email": user.email,
        "email_verified": bool(user.email_confirmed_at),
        "full_name": profile["full_name"],
        "role": profile["role"],
        "emirate": profile["emirate"]
    }


def require_roles(*allowed_roles):

    def check_role(
        user: dict = Depends(get_current_user)
    ):

        if user["role"] not in allowed_roles:
            raise HTTPException(
                status_code=403,
                detail="You do not have permission to perform this action."
            )

        return user

    return check_role

def get_authenticated_client(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    user: dict = Depends(get_current_user)
):

    client = create_client(
        SUPABASE_URL,
        SUPABASE_KEY
    )

    client.postgrest.auth(
        credentials.credentials
    )

    return client

def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security)
):

    if credentials is None:
        return None

    return get_current_user(credentials)