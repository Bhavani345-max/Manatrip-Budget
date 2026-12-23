from datetime import date
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, model_validator

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Paise = Annotated[int, Field(strict=True, gt=0, le=9007199254740991)]


class TripInput(BaseModel):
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


class MemberView(MemberInput):
    id: int
    spent_paise: int


class ExpenseInput(BaseModel):
    name: Name
    category: Literal["Transport", "Stay", "Food", "Other"]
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
    expenses: list[ExpenseView]
    spent_paise: int
    remaining_paise: int
