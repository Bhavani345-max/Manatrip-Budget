"""Run from backend to create the shared account or rotate its password."""
from getpass import getpass

from sqlalchemy import delete
from sqlalchemy.orm import Session

from auth import password_hash
from db import engine
from models import Account, LoginSession


def configure(email: str, password: str, *, replace=False):
    email = email.strip().casefold()
    if "@" not in email or not 8 <= len(password) <= 256:
        raise ValueError("Use an email and an 8–256 character password.")
    with Session(engine) as db:
        account = db.get(Account, 1)
        if account and not replace:
            raise ValueError("This database already has an account.")
        if not account:
            account = Account(id=1)
            db.add(account)
        account.email = email
        account.password_hash = password_hash(password)
        account.failures = 0
        account.retry_after = None
        db.execute(delete(LoginSession))
        db.commit()


if __name__ == "__main__":
    email = input("Account email: ")
    password = getpass("New password: ")
    if password != getpass("Confirm password: "):
        raise SystemExit("Passwords differ.")
    configure(email, password, replace=True)
    print("Account saved. Previous sessions signed out.")
