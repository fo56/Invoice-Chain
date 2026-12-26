"""Create an admin account. Run from backend/:

python -m scripts.create_admin admin@example.com
"""

import argparse
import getpass
from datetime import datetime, timezone

from app.auth.hashing import hash_password
from app.database import SessionLocal
from app.models import User, UserRole


def main() -> None:
    parser = argparse.ArgumentParser(description="Create an admin account")
    parser.add_argument("email")
    args = parser.parse_args()

    password = getpass.getpass("Password (at least 8 characters): ")
    if len(password) < 8:
        raise SystemExit("Password must be at least 8 characters")

    db = SessionLocal()
    try:
        if db.query(User).filter(User.email == args.email).first():
            raise SystemExit("Email already registered")
        db.add(
            User(
                email=args.email,
                password_hash=hash_password(password),
                role=UserRole.ADMIN,
                is_active=True,
                email_verified=True,
                verified_at=datetime.now(timezone.utc),
            )
        )
        db.commit()
    finally:
        db.close()
    print(f"Admin {args.email} created")


if __name__ == "__main__":
    main()
