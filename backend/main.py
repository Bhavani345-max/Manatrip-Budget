from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from db import engine, get_session
from models import Expense, Trip
from schemas import Dashboard, ExpenseInput, TripInput

app = FastAPI(title="ManaTrip Budget")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:3001", "http://localhost:3001"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
Database = Annotated[Session, Depends(get_session)]


@app.get("/health")
def health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(503, "Cannot reach PostgreSQL. Check Docker Compose and database/.env.") from exc
    return {"database": "connected"}


def find_trip(trip_id: int, db: Session) -> Trip:
    trip = db.get(Trip, trip_id) if 0 < trip_id <= 2147483647 else None
    if trip is None:
        raise HTTPException(404, "Trip not found. Check the trip URL.")
    return trip


def dashboard(trip: Trip) -> Dashboard:
    spent = sum(item.amount_paise for item in trip.expenses)
    return Dashboard(
        id=trip.id,
        name=trip.name,
        start_date=trip.start_date,
        end_date=trip.end_date,
        budget_paise=trip.budget_paise,
        expenses=trip.expenses,
        spent_paise=spent,
        remaining_paise=trip.budget_paise - spent,
    )


@app.post("/trips", status_code=201)
def create_trip(data: TripInput, db: Database) -> Dashboard:
    trip = Trip(**data.model_dump())
    db.add(trip)
    db.commit()
    return dashboard(trip)


@app.get("/trips/{trip_id}")
def get_trip(trip_id: int, db: Database) -> Dashboard:
    return dashboard(find_trip(trip_id, db))


@app.post("/trips/{trip_id}/expenses", status_code=201)
def add_expense(trip_id: int, data: ExpenseInput, db: Database) -> Dashboard:
    trip = find_trip(trip_id, db)
    db.add(Expense(trip_id=trip.id, **data.model_dump()))
    db.commit()
    return dashboard(trip)
