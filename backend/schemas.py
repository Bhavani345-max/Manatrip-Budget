from datetime import date
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, model_validator

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Paise = Annotated[int, Field(strict=True, gt=0, le=9007199254740991)]


class TripInput(BaseModel):
    planned_members: int | None = Field(None, strict=True, gt=0, le=9999)
    name: Name
    start_date: date
    end_date: date
    budget_paise: Paise

    @model_validator(mode="after")
    def check_dates(self) -> Self:
        if self.end_date < self.start_date:
            raise ValueError("End date must be on or after the start date.")
        return self


class MemberInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: Name = Field(max_length=80)
    age: int | None = Field(None, ge=0, le=120, strict=True)
    place: str | None = Field(None, max_length=100)
    phone: str | None = Field(None, pattern=r"^\+?[0-9]{7,15}$")
    email: EmailStr | None = None
    aadhaar_last4: str | None = Field(None, pattern=r"^[0-9]{4}$")


Category = Literal["Transport", "Stay", "Food", "Other"]


class MemberEntry(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    given_paise: Paise | None = None
    spent_paise: Paise | None = None
    entry_date: date
    note: str | None = Field(None, max_length=160)
    item: Name | None = Field(None, max_length=160)
    category: Category = "Other"

    @model_validator(mode="after")
    def check_amounts(self) -> Self:
        if not self.given_paise and not self.spent_paise:
            raise ValueError("Enter money given or money spent.")
        if self.spent_paise and not self.item:
            raise ValueError("Enter what the member spent money on.")
        return self


class MemberCreate(MemberInput):
    entry: MemberEntry | None = None


class ContributionView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    member_id: int
    amount_paise: int
    given_on: date
    note: str | None


class MemberView(MemberInput):
    id: int
    spent_paise: int
    given_paise: int


class ExpenseInput(BaseModel):
    name: Name
    category: Category
    amount_paise: Paise
    member_id: int | None = Field(None, gt=0, strict=True)
    spent_on: date | None = None


class ExpenseView(ExpenseInput):
    model_config = ConfigDict(from_attributes=True)
    id: int
    trip_id: int


class Dashboard(TripInput):
    id: int
    private: bool
    members: list[MemberView]
    unassigned_paise: int
    members_spent_paise: int
    members_given_paise: int
    contributions: list[ContributionView]
    expenses: list[ExpenseView]
    spent_paise: int
    remaining_paise: int
