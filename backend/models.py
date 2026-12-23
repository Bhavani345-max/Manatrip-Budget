from datetime import date, datetime
from sqlalchemy import DateTime

from sqlalchemy import BigInteger, CheckConstraint, ForeignKey, ForeignKeyConstraint, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Account(Base):
    __tablename__ = "accounts"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(unique=True)
    password_hash: Mapped[str]
    failures: Mapped[int] = mapped_column(default=0)
    retry_after: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class LoginSession(Base):
    __tablename__ = "login_sessions"
    digest: Mapped[str] = mapped_column(primary_key=True)
    account_id: Mapped[int] = mapped_column(ForeignKey("accounts.id"))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Trip(Base):
    __tablename__ = "trips"
    __table_args__ = (
        CheckConstraint("name ~ '[^[:space:]]'"),
        CheckConstraint("end_date >= start_date"),
        CheckConstraint("budget_paise > 0"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]
    start_date: Mapped[date]
    end_date: Mapped[date]
    budget_paise: Mapped[int] = mapped_column(BigInteger)
    planned_members: Mapped[int | None] = mapped_column(CheckConstraint("planned_members > 0"))
    key_digest: Mapped[str | None]
    members: Mapped[list["Member"]] = relationship(order_by="Member.id")
    contributions: Mapped[list["Contribution"]] = relationship(order_by="Contribution.id")
    expenses: Mapped[list["Expense"]] = relationship(order_by="Expense.id")


class Member(Base):
    __tablename__ = "members"
    __table_args__ = (UniqueConstraint("trip_id", "id", name="uq_member_trip"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id"))
    profile: Mapped[bytes]


class Contribution(Base):
    __tablename__ = "contributions"
    __table_args__ = (
        CheckConstraint("amount_paise > 0"),
        ForeignKeyConstraint(["trip_id", "member_id"], ["members.trip_id", "members.id"],
                             name="fk_contribution_member_trip"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id"), index=True)
    member_id: Mapped[int]
    amount_paise: Mapped[int] = mapped_column(BigInteger)
    given_on: Mapped[date]
    note: Mapped[str | None]


class Expense(Base):
    __tablename__ = "expenses"
    __table_args__ = (
        CheckConstraint("name ~ '[^[:space:]]'"),
        CheckConstraint("amount_paise > 0"),
        ForeignKeyConstraint(["trip_id", "member_id"], ["members.trip_id", "members.id"],
                             name="fk_expense_member_trip"),
        CheckConstraint("category IN ('Transport', 'Stay', 'Food', 'Other')"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id"), index=True)
    name: Mapped[str]
    category: Mapped[str]
    amount_paise: Mapped[int] = mapped_column(BigInteger)
    member_id: Mapped[int | None]
    spent_on: Mapped[date | None]
