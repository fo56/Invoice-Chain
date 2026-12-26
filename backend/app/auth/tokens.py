from datetime import datetime, timedelta, timezone
from jose import jwt
import logging
import os
import secrets
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

# Configuration
PLACEHOLDER_SECRETS = {
    "your_super_secret_jwt_string_here",
    "your-secret-key-change-in-production",
}


def _load_secret_key() -> str:
    secret = os.getenv("JWT_SECRET", "").strip()
    if secret and secret not in PLACEHOLDER_SECRETS:
        return secret
    logger.warning(
        "JWT_SECRET is not set to a private value. Using a random key, so everyone "
        "is logged out whenever the server restarts. Set JWT_SECRET in backend/.env."
    )
    return secrets.token_hex(32)


SECRET_KEY = _load_secret_key()
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 15
REFRESH_TOKEN_EXPIRE_DAYS = 7


def create_access_token(user_id: int) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "user_id": user_id,
        "type": "access",
        "exp": now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
        "iat": now,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def create_refresh_token(user_id: int) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "user_id": user_id,
        "type": "refresh",
        "exp": now + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS),
        "iat": now,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def decode_token(token: str) -> dict:
    # algorithms=[ALGORITHM] prevents "none" algorithm attacks
    return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])


def verify_token_type(payload: dict, expected_type: str) -> bool:
    token_type = payload.get("type")
    return token_type == expected_type
