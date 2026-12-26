import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.auth.hashing import hash_password
from app.auth.tokens import create_access_token
from app.database import get_db
from app.models import (
    Base,
    Invoice,
    KycDocType,
    KycStatus,
    KycSubmission,
    User,
    UserRole,
)
from app.routers import invoice as invoice_router
from app.services import email as email_service
from main import app

PASSWORD = "password123"


@pytest.fixture
def db(tmp_path):
    engine = create_engine(
        f"sqlite:///{tmp_path}/test.db", connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine, expire_on_commit=False)()
    previous = app.dependency_overrides.get(get_db)
    app.dependency_overrides[get_db] = lambda: session
    yield session
    session.close()
    if previous:
        app.dependency_overrides[get_db] = previous
    else:
        app.dependency_overrides.pop(get_db)


@pytest.fixture
def seller(db):
    return _user(db, UserRole.SELLER)


def _user(db, role):
    user = User(
        email=f"{role.value}@example.com",
        password_hash=hash_password(PASSWORD),
        role=role,
        is_active=True,
        email_verified=True,
    )
    db.add(user)
    db.commit()
    db.add(
        KycSubmission(
            user_id=user.id,
            doc_type=KycDocType.pan,
            status=KycStatus.approved,
            s3_bucket="b",
            s3_key=f"k{user.id}",
        )
    )
    db.commit()
    return user


def _client(user=None):
    client = TestClient(app)
    if user:
        client.cookies.set("access_token", create_access_token(user.id))
    return client


def _invoice(db, seller, status):
    invoice = Invoice(
        original_filename="a.pdf",
        file_path="uploads/a.pdf",
        invoice_number="INV1",
        seller_name="S",
        client_name="C",
        amount=1000,
        currency="INR",
        due_date="2030-01-01",
        canonical_hash="h1",
        status=status,
        seller_id=seller.id,
    )
    db.add(invoice)
    db.commit()
    return invoice


@pytest.mark.parametrize("status", ["pending_review", "flagged"])
def test_admin_can_approve(db, seller, status):
    invoice = _invoice(db, seller, status)
    response = _client(_user(db, UserRole.ADMIN)).put(
        f"/api/v1/invoice/{invoice.id}/review?action=approve"
    )
    assert response.status_code == 200
    assert response.json()["status"] == "approved"


def test_approval_stops_when_the_anomaly_check_flags(db, seller, monkeypatch):
    async def flag(*_args):
        return {"should_flag": True, "severity": "HIGH", "reasons": ["odd amount"]}

    monkeypatch.setattr(invoice_router, "evaluate_invoice_anomaly_ai", flag)
    invoice = _invoice(db, seller, "pending_review")
    response = _client(_user(db, UserRole.ADMIN)).put(
        f"/api/v1/invoice/{invoice.id}/review?action=approve"
    )
    assert response.status_code == 200
    assert response.json()["status"] == "flagged"


def test_settled_invoice_cannot_be_reviewed(db, seller):
    invoice = _invoice(db, seller, "settled")
    response = _client(_user(db, UserRole.ADMIN)).put(
        f"/api/v1/invoice/{invoice.id}/review?action=approve"
    )
    assert response.status_code == 400


def test_seller_edit_sends_invoice_back_to_review(db, seller):
    invoice = _invoice(db, seller, "approved")
    response = _client(seller).put(
        f"/api/v1/invoice/{invoice.id}", json={"amount": 1200}
    )
    assert response.status_code == 200
    assert response.json()["invoice"]["status"] == "pending_review"


def test_funded_invoice_cannot_be_edited(db, seller):
    invoice = _invoice(db, seller, "funded")
    response = _client(seller).put(
        f"/api/v1/invoice/{invoice.id}", json={"amount": 1200}
    )
    assert response.status_code == 400


@pytest.mark.parametrize(
    "status,expected",
    [
        ("pending_review", 400),
        ("flagged", 400),
        ("rejected", 400),
        ("funded", 400),
        ("approved", 200),
    ],
)
def test_only_approved_invoices_can_be_listed(db, seller, status, expected):
    invoice = _invoice(db, seller, status)
    response = _client(seller).post(
        "/api/v1/invoice/listings", json={"invoice_id": invoice.id, "ask_price": 900}
    )
    assert response.status_code == expected


@pytest.mark.parametrize("role,expected", [("admin", 400), ("investor", 201)])
def test_admin_cannot_self_register(db, monkeypatch, role, expected):
    monkeypatch.setattr(email_service, "send_verification_email", lambda *_: True)
    response = _client().post(
        "/api/v1/auth/register",
        json={"email": "new@example.com", "password": PASSWORD, "role": role},
    )
    assert response.status_code == expected


def test_risk_endpoints_need_an_admin(db, seller):
    path = "/api/v1/risk/admin/fraud-queue"
    assert _client().get(path).status_code == 401
    assert _client(seller).get(path).status_code == 403
    assert _client(_user(db, UserRole.ADMIN)).get(path).status_code == 200


def test_refresh_works_until_logout(db, seller):
    client = _client()
    login = client.post(
        "/api/v1/auth/login", json={"email": seller.email, "password": PASSWORD}
    )
    assert login.status_code == 200
    token = client.cookies.get("refresh_token")
    assert client.post("/api/v1/auth/refresh").status_code == 200
    client.post("/api/v1/auth/logout")

    replay = _client()
    replay.cookies.set("refresh_token", token)
    assert replay.post("/api/v1/auth/refresh").status_code == 401
