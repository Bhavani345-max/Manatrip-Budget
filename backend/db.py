import os
from pathlib import Path

from dotenv import dotenv_values
from sqlalchemy import URL, create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session
from sqlalchemy.pool import NullPool


def database_url() -> URL:
    if value := os.getenv("DATABASE_URL"):
        return make_url(value).set(drivername="postgresql+psycopg")

    local = Path(__file__).resolve().parents[1] / "database" / ".env"
    if not local.is_file():
        raise RuntimeError("Set DATABASE_URL or configure database/.env locally.")
    config = dotenv_values(local)
    return URL.create(
        "postgresql+psycopg",
        username=config["POSTGRES_USER"],
        password=config["POSTGRES_PASSWORD"],
        host="127.0.0.1",
        port=int(config["DB_PORT"]),
        database=config["POSTGRES_DB"],
    )


# Use the provider's connection pool across serverless invocations.
pool_options = {"poolclass": NullPool} if os.getenv("DATABASE_URL") else {"pool_pre_ping": True}
engine = create_engine(database_url(), connect_args={"connect_timeout": 4}, **pool_options)


def get_session():
    with Session(engine) as session:
        yield session
