from datetime import date

from sqlalchemy import BigInteger, CheckConstraint, ForeignKey
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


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
    expenses: Mapped[list["Expense"]] = relationship(order_by="Expense.id")


class Expense(Base):
    __tablename__ = "expenses"
    __table_args__ = (
        CheckConstraint("name ~ '[^[:space:]]'"),
        CheckConstraint("amount_paise > 0"),
        CheckConstraint("category IN ('Transport', 'Stay', 'Food', 'Other')"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id"), index=True)
    name: Mapped[str]
    category: Mapped[str]
    amount_paise: Mapped[int] = mapped_column(BigInteger)
