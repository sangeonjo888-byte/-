from datetime import datetime
from pydantic import BaseModel, ConfigDict


class FoodOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    food_id: int
    name_ko: str
    name_en: str
    description_ko: str
    description_en: str
    category: str
    spice_level: int | None
    eating_guide_ko: str
    eating_guide_en: str
    ingredient_summary_ko: list[str]
    ingredient_summary_en: list[str]
    is_demo: bool
    created_at: datetime


class FoodPage(BaseModel):
    items: list[FoodOut]
    total: int
    page: int
    size: int


class ErrorOut(BaseModel):
    error_code: str
    message: str
    request_id: str
    field_errors: list[dict] | None = None
