from datetime import date
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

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


class ExpenseInput(BaseModel):
    name: Name
    category: Literal["Transport", "Stay", "Food", "Other"]
    amount_paise: Paise


class ExpenseView(ExpenseInput):
    model_config = ConfigDict(from_attributes=True)
    id: int
    trip_id: int


class Dashboard(TripInput):
    id: int
    expenses: list[ExpenseView]
    spent_paise: int
    remaining_paise: int
