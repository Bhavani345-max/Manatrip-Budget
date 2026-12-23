"""One shared account. The trip key is a separate layer of access."""
from datetime import datetime, timedelta, timezone
from hashlib import sha256
import secrets
from typing import Annotated

from cryptography.exceptions import InvalidKey
from cryptography.hazmat.primitives.kdf.argon2 import Argon2id
from fastapi import APIRouter, Depends, Header, HTTPException, Response
from pydantic import BaseModel, Field, SecretStr
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from db import get_session
from models import Account, LoginSession

router = APIRouter(prefix="/auth")
Database = Annotated[Session, Depends(get_session)]
Token = Annotated[str, Header(alias="X-Mana-Session")]


class Credentials(BaseModel):
    email: str = Field(max_length=254)
    password: SecretStr = Field(max_length=256)


def password_hash(password: str) -> str:
    return Argon2id(salt=secrets.token_bytes(16), length=32, iterations=3,
                    lanes=1, memory_cost=65536).derive_phc_encoded(password.encode())


def session_id(token: str) -> str:
    return sha256(token.encode()).hexdigest()


def require_session(db: Database, token: Token = ""):
    session = db.get(LoginSession, session_id(token)) if token else None
    if not session or session.expires_at <= datetime.now(timezone.utc):
        raise HTTPException(401, "Please sign in to ManaTrip.")


@router.get("/session", dependencies=[Depends(require_session)])
def session_status():
    return {"signed_in": True}


@router.post("/login")
def login(credentials: Credentials, response: Response, db: Database):
    account = db.scalar(select(Account).where(Account.id == 1).with_for_update())
    if not account:
        raise HTTPException(503, "Account setup is incomplete.")
    now = datetime.now(timezone.utc)
    if account.retry_after and account.retry_after > now:
        raise HTTPException(429, "Too many attempts. Try again in a minute.")
    try:
        Argon2id.verify_phc_encoded(credentials.password.get_secret_value().encode(),
                                    account.password_hash)
        valid = credentials.email.strip().casefold() == account.email
    except InvalidKey:
        valid = False
    if not valid:
        account.failures += 1
        if account.failures >= 6:
            account.retry_after = now + timedelta(minutes=1)
            account.failures = 0
        db.commit()
        raise HTTPException(401, "Incorrect email or password.")
    account.failures = 0
    account.retry_after = None
    token = secrets.token_urlsafe(32)
    db.execute(delete(LoginSession).where(LoginSession.expires_at <= now))
    db.add(LoginSession(digest=session_id(token), account_id=account.id,
                        expires_at=now + timedelta(days=7)))
    db.commit()
    response.headers["X-Mana-Session"] = token
    response.headers["Cache-Control"] = "no-store"
    return {"signed_in": True}


@router.post("/logout")
def logout(db: Database, token: Token = ""):
    if token:
        db.execute(delete(LoginSession).where(LoginSession.digest == session_id(token)))
        db.commit()
    return {"signed_in": False}
