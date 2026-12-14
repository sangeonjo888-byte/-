from datetime import datetime, timezone

from sqlalchemy import Boolean, CheckConstraint, DateTime, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


class Food(Base):
    __tablename__ = 'foods'
    __table_args__ = (CheckConstraint('spice_level BETWEEN 0 AND 5'),)

    food_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name_ko: Mapped[str] = mapped_column(String(100))
    name_en: Mapped[str] = mapped_column(String(150))
    description_ko: Mapped[str] = mapped_column(Text)
    description_en: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(30))
    spice_level: Mapped[int | None] = mapped_column(Integer)
    source_food_id: Mapped[int | None] = mapped_column(Integer, unique=True)
    eating_guide_ko: Mapped[str] = mapped_column(Text)
    eating_guide_en: Mapped[str] = mapped_column(Text)
    ingredient_summary_ko: Mapped[list[str]] = mapped_column(JSON)
    ingredient_summary_en: Mapped[list[str]] = mapped_column(JSON)
    catalog_status: Mapped[str] = mapped_column(String(16), default='approved', server_default='approved')
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
