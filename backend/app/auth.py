from datetime import datetime, timedelta, timezone
import hmac
from typing import Annotated, Literal, Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from app.config import settings


ALGORITHM = "HS256"
bearer = HTTPBearer(auto_error=False)


def create_access_token(username: str, role: Literal["admin", "volunteer"]) -> str:
    expires = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_minutes)
    return jwt.encode({"sub": username, "role": role, "exp": expires}, settings.jwt_secret, algorithm=ALGORITHM)


def authenticate(username: str, password: str, role: Literal["admin", "volunteer"]) -> bool:
    expected_username = settings.admin_username if role == "admin" else settings.volunteer_username
    expected_password = settings.admin_password if role == "admin" else settings.volunteer_password
    return hmac.compare_digest(username.encode("utf-8"), expected_username.encode("utf-8")) and hmac.compare_digest(
        password.encode("utf-8"), expected_password.encode("utf-8")
    )


async def current_user(
    credentials: Annotated[Optional[HTTPAuthorizationCredentials], Depends(bearer)],
) -> dict[str, str]:
    if credentials is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sign in to continue.")
    try:
        payload = jwt.decode(credentials.credentials, settings.jwt_secret, algorithms=[ALGORITHM])
        username = payload.get("sub")
        role = payload.get("role")
        if not username or role not in ("admin", "volunteer"):
            raise JWTError("Invalid token claims")
        return {"username": username, "role": role}
    except JWTError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired. Please sign in again.") from exc


def require_role(role: Literal["admin", "volunteer"]):
    async def dependency(user: Annotated[dict[str, str], Depends(current_user)]) -> dict[str, str]:
        if user["role"] != role:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have permission to access this resource.")
        return user

    return dependency
