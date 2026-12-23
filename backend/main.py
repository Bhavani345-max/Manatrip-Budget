import os
import hashlib
import secrets
from collections import Counter
from datetime import datetime
from zoneinfo import ZoneInfo
from typing import Annotated

from cryptography.fernet import Fernet
from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Response
from auth import router as auth_router, require_session
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from db import engine, get_session
from models import Contribution, Expense, Member, Trip
from schemas import Dashboard, ExpenseInput, MemberCreate, MemberEntry, MemberInput, MemberView, TripInput

app = FastAPI(title="ManaTrip Budget")
app.include_router(auth_router)
trips = APIRouter(dependencies=[Depends(require_session)])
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
        raise HTTPException(503, "Cannot reach PostgreSQL. Check the database connection settings.") from exc
    return {"database": "connected"}


Key = Annotated[str, Header(alias="X-Trip-Key")]


def digest(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


def find_trip(trip_id: int, db: Session, key: str) -> Trip:
    trip = db.get(Trip, trip_id) if 0 < trip_id <= 2147483647 else None
    if trip is None:
        raise HTTPException(404, "Trip not found. Check the trip URL.")
    if trip.key_digest and not secrets.compare_digest(trip.key_digest, digest(key)):
        raise HTTPException(403, "This trip is private. Enter the trip key to open it.")
    return trip


def dashboard(trip: Trip, key: str) -> Dashboard:
    totals = Counter()
    for item in trip.expenses:
        totals[item.member_id] += item.amount_paise
    spent = sum(totals.values())
    given = Counter()
    for contribution in trip.contributions:
        given[contribution.member_id] += contribution.amount_paise
    members = []
    for member in trip.members:
        profile = MemberInput.model_validate_json(Fernet(key.encode()).decrypt(member.profile))
        members.append(MemberView(id=member.id, spent_paise=totals[member.id],
                                  given_paise=given[member.id], **profile.model_dump()))
    return Dashboard(
        planned_members=trip.planned_members,
        private=bool(trip.key_digest),
        members=members,
        contributions=trip.contributions,
        members_given_paise=sum(given.values()),
        members_spent_paise=spent - totals[None],
        unassigned_paise=totals[None],
        id=trip.id,
        name=trip.name,
        start_date=trip.start_date,
        end_date=trip.end_date,
        budget_paise=trip.budget_paise,
        expenses=trip.expenses,
        spent_paise=spent,
        remaining_paise=trip.budget_paise - spent,
    )


@trips.post("/trips", status_code=201)
def create_trip(data: TripInput, db: Database, response: Response) -> Dashboard:
    trip = Trip(**data.model_dump())
    return save_private(trip, db, response)


def save_private(trip: Trip, db: Session, response: Response) -> Dashboard:
    key = Fernet.generate_key().decode()
    trip.key_digest = digest(key)
    db.add(trip)
    db.commit()
    response.headers["X-Trip-Key"] = key
    return dashboard(trip, key)


@trips.post("/trips/{trip_id}/copy", status_code=201)
def private_copy(trip_id: int, db: Database, response: Response) -> Dashboard:
    source = find_trip(trip_id, db, "")
    trip = Trip(name=source.name, start_date=source.start_date, planned_members=source.planned_members,
                end_date=source.end_date, budget_paise=source.budget_paise)
    trip.expenses = [Expense(name=e.name, category=e.category,
                             amount_paise=e.amount_paise, spent_on=e.spent_on)
                     for e in source.expenses]
    return save_private(trip, db, response)


if not os.getenv("DATABASE_URL") and not os.getenv("VERCEL"):
    # Only the local Docker database has a shared trip list.
    @trips.get("/trips")
    def local_trips(db: Database):
        spent = func.coalesce(func.sum(Expense.amount_paise), 0)
        query = (
            select(Trip.id, Trip.name, Trip.start_date, Trip.end_date, Trip.planned_members,
                   Trip.budget_paise, spent.label("spent_paise"),
                   (Trip.budget_paise - spent).label("remaining_paise"))
            .outerjoin(Expense)
            .where(Trip.key_digest.is_(None))
            .group_by(Trip.id)
            .order_by(Trip.id.desc())
        )
        return [dict(row) for row in db.execute(query).mappings()]


@trips.get("/trips/{trip_id}")
def get_trip(trip_id: int, db: Database, key: Key = "") -> Dashboard:
    return dashboard(find_trip(trip_id, db, key), key)


@trips.post("/trips/{trip_id}/members", status_code=201)
def add_member(trip_id: int, data: MemberCreate, db: Database, key: Key = "") -> Dashboard:
    trip = find_trip(trip_id, db, key)
    if not trip.key_digest:
        raise HTTPException(403, "Create a private copy before adding members.")
    if any(m.name.casefold() == data.name.casefold() for m in dashboard(trip, key).members):
        raise HTTPException(422, "This name is already in the group. Add an initial to distinguish them.")
    encrypted = Fernet(key.encode()).encrypt(data.model_dump_json(exclude={"entry"}).encode())
    member = Member(trip_id=trip.id, profile=encrypted)
    db.add(member)
    if data.entry:
        db.flush()
        record_entry(db, trip, member.id, data.entry)
    db.commit()
    return dashboard(trip, key)


def record_entry(db: Session, trip: Trip, member_id: int, entry: MemberEntry):
    # Save both amounts in one transaction. Only purchases count against the budget.
    if entry.spent_paise:
        if not trip.start_date <= entry.entry_date <= trip.end_date:
            raise HTTPException(422, "Choose a spending date within the trip.")
        db.add(Expense(trip_id=trip.id, member_id=member_id, amount_paise=entry.spent_paise,
                       name=entry.item, category=entry.category, spent_on=entry.entry_date))
    if entry.given_paise:
        db.add(Contribution(trip_id=trip.id, member_id=member_id, amount_paise=entry.given_paise,
                            note=entry.note, given_on=entry.entry_date))


@trips.post("/trips/{trip_id}/members/{member_id}/entries", status_code=201)
def add_entry(trip_id: int, member_id: int, data: MemberEntry, db: Database, key: Key = "") -> Dashboard:
    trip = find_trip(trip_id, db, key)
    if not trip.key_digest or not any(member.id == member_id for member in trip.members):
        raise HTTPException(404, "Member not found on this trip.")
    record_entry(db, trip, member_id, data)
    db.commit()
    return dashboard(trip, key)


@trips.post("/trips/{trip_id}/expenses", status_code=201)
def add_expense(trip_id: int, data: ExpenseInput, db: Database, key: Key = "") -> Dashboard:
    trip = find_trip(trip_id, db, key)
    if data.member_id is not None and not any(m.id == data.member_id for m in trip.members):
        raise HTTPException(422, "Choose a member of this trip.")
    if data.spent_on is None:
        today = datetime.now(ZoneInfo("Asia/Kolkata")).date()
        data.spent_on = min(max(today, trip.start_date), trip.end_date)
    if not trip.start_date <= data.spent_on <= trip.end_date:
        raise HTTPException(422, "Choose a date within the trip.")
    db.add(Expense(trip_id=trip.id, **data.model_dump()))
    db.commit()
    return dashboard(trip, key)


app.include_router(trips)
