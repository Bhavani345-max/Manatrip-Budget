from pathlib import Path

from dotenv import dotenv_values
from sqlalchemy import URL, create_engine
from sqlalchemy.orm import Session

config = dotenv_values(Path(__file__).resolve().parents[1] / "database" / ".env")
url = URL.create(
    "postgresql+psycopg",
    username=config["POSTGRES_USER"],
    password=config["POSTGRES_PASSWORD"],
    host="127.0.0.1",
    port=int(config["DB_PORT"]),
    database=config["POSTGRES_DB"],
)
engine = create_engine(url, pool_pre_ping=True, connect_args={"connect_timeout": 4})


def get_session():
    with Session(engine) as session:
        yield session
