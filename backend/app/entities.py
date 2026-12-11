"""계정, 검색, 활동 기록과 데이터 소유권을 저장하는 모델입니다."""
from datetime import date
import time
from sqlalchemy import BigInteger, Boolean, CheckConstraint, Date, Float, ForeignKey, Index, Integer, JSON, LargeBinary, String, Text, UniqueConstraint, text, true
from sqlalchemy.orm import Mapped, mapped_column
from .db import Base

def now(): return int(time.time())


class ContentTranslation(Base):
    """원문이 바뀌면 별도 키로 번역을 저장해 오래된 설명을 재사용하지 않습니다."""
    __tablename__ = 'content_translations'
    source_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    language: Mapped[str] = mapped_column(String(10), primary_key=True)
    source_text: Mapped[str] = mapped_column(Text)
    translated_text: Mapped[str] = mapped_column(Text)
    model: Mapped[str] = mapped_column(String(100))
    created_at: Mapped[int] = mapped_column(BigInteger, default=now)

class User(Base):
    __tablename__ = 'users'
    user_id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    nickname: Mapped[str] = mapped_column(String(40))
    nickname_key: Mapped[str | None] = mapped_column(String(64), unique=True)
    nickname_configured: Mapped[bool] = mapped_column(Boolean, default=True, server_default=true())
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[int] = mapped_column(default=now)

class Credential(Base):
    __tablename__ = 'user_credentials'
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id', ondelete='CASCADE'), primary_key=True)
    password_hash: Mapped[str] = mapped_column(Text)
    failed_count: Mapped[int] = mapped_column(default=0)
    locked_until: Mapped[int] = mapped_column(default=0)

class GoogleIdentity(Base):
    __tablename__ = 'google_identities'
    subject: Mapped[str] = mapped_column(String(255), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id', ondelete='CASCADE'), unique=True)


class GoogleLoginFlow(Base):
    __tablename__ = 'google_login_flows'
    state_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    proof_hash: Mapped[str] = mapped_column(String(64))
    browser_hash: Mapped[str | None] = mapped_column(String(64))
    verifier: Mapped[str] = mapped_column(String(100))
    nonce: Mapped[str] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(16))
    expires_at: Mapped[int] = mapped_column(index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey('users.user_id', ondelete='CASCADE'))

class LoginSession(Base):
    __tablename__ = 'user_sessions'
    session_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id', ondelete='CASCADE'), index=True)
    access_hash: Mapped[str] = mapped_column(String(64), unique=True)
    refresh_hash: Mapped[str] = mapped_column(String(64), unique=True)
    access_expires: Mapped[int]
    refresh_expires: Mapped[int]
    revoked: Mapped[bool] = mapped_column(default=False)

class Ticket(Base):
    __tablename__ = 'account_tokens'
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id', ondelete='CASCADE'), index=True)
    purpose: Mapped[str] = mapped_column(String(10))
    expires_at: Mapped[int]
    used: Mapped[bool] = mapped_column(default=False)

class Audit(Base):
    __tablename__ = 'security_audit_logs'
    audit_id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey('users.user_id', ondelete='SET NULL'))
    event: Mapped[str] = mapped_column(String(40))
    created_at: Mapped[int] = mapped_column(default=now)

class FoodPhoto(Base):
    __tablename__ = 'food_images'
    image_id: Mapped[int] = mapped_column(primary_key=True)
    source_image_id: Mapped[int | None] = mapped_column(Integer, unique=True)
    source_review: Mapped[dict | None] = mapped_column(JSON)
    food_id: Mapped[int] = mapped_column(ForeignKey('foods.food_id'), index=True)
    storage_key: Mapped[str] = mapped_column(String(80), unique=True)
    source_url: Mapped[str] = mapped_column(Text, unique=True)
    author: Mapped[str] = mapped_column(Text)
    license: Mapped[str] = mapped_column(String(80))
    license_url: Mapped[str] = mapped_column(Text)
    split_type: Mapped[str] = mapped_column(String(15), default='reference')
    display_approved: Mapped[bool] = mapped_column(default=False)
    challenge_level: Mapped[str] = mapped_column(String(16),default='beginner')
    sha256: Mapped[str] = mapped_column(String(64), unique=True)

class FoodPhotoCutout(Base):
    """도감에서 보여줄 투명 PNG를 원본 사진 해시와 함께 보관합니다."""
    __tablename__ = 'food_photo_cutouts'
    image_id: Mapped[int] = mapped_column(ForeignKey('food_images.image_id', ondelete='CASCADE'), primary_key=True)
    source_sha256: Mapped[str] = mapped_column(String(64))
    sha256: Mapped[str] = mapped_column(String(64))
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)
    png: Mapped[bytes] = mapped_column(LargeBinary, deferred=True)


class Ingredient(Base):
    __tablename__ = 'ingredients'
    ingredient_id: Mapped[int] = mapped_column(primary_key=True)
    name_ko: Mapped[str] = mapped_column(String(100), unique=True)
    name_en: Mapped[str] = mapped_column(String(100))

class FoodIngredient(Base):
    __tablename__ = 'food_ingredients'
    food_id: Mapped[int] = mapped_column(ForeignKey('foods.food_id'), primary_key=True)
    ingredient_id: Mapped[int] = mapped_column(ForeignKey('ingredients.ingredient_id'), primary_key=True)

class FoodRecipe(Base):
    __tablename__ = 'food_recipes'
    name_notes_en: Mapped[str] = mapped_column(Text,default="")
    food_id: Mapped[int] = mapped_column(ForeignKey('foods.food_id'), primary_key=True)
    steps_ko: Mapped[list] = mapped_column(JSON)
    steps_en: Mapped[list] = mapped_column(JSON)
    name_notes: Mapped[str] = mapped_column(Text)
    verified: Mapped[bool] = mapped_column(default=False)

class IngredientSubstitution(Base):
    __tablename__ = 'ingredient_substitutions'
    note_en: Mapped[str] = mapped_column(Text,default="")
    ingredient_id: Mapped[int] = mapped_column(ForeignKey('ingredients.ingredient_id'), primary_key=True)
    substitute_id: Mapped[int] = mapped_column(ForeignKey('ingredients.ingredient_id'), primary_key=True)
    note: Mapped[str] = mapped_column(Text)

class SearchSession(Base):
    __tablename__ = 'search_sessions'
    search_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    secret_hash: Mapped[str] = mapped_column(String(64))
    candidates: Mapped[list] = mapped_column(JSON)
    answers: Mapped[dict] = mapped_column(JSON, default=dict)
    final_food_id: Mapped[int | None] = mapped_column(ForeignKey('foods.food_id'))
    expires_at: Mapped[int]

class UserFood(Base):
    __tablename__ = 'user_foods'
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id'), primary_key=True)
    food_id: Mapped[int] = mapped_column(ForeignKey('foods.food_id'), primary_key=True)
    favorite: Mapped[bool] = mapped_column(default=False)
    eaten: Mapped[bool] = mapped_column(default=False)
    wanted: Mapped[bool] = mapped_column(default=False)
    collected: Mapped[bool] = mapped_column(default=False)

class Review(Base):
    __tablename__ = 'reviews'
    __table_args__ = (UniqueConstraint('user_id', 'food_id'), CheckConstraint('rating BETWEEN 1 AND 5'))
    review_id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id'), index=True)
    food_id: Mapped[int] = mapped_column(ForeignKey('foods.food_id'), index=True)
    rating: Mapped[int | None]
    memo: Mapped[str] = mapped_column(Text)
    public: Mapped[bool] = mapped_column(default=False)
    photo_key: Mapped[str | None] = mapped_column(String(80))
    created_at: Mapped[int] = mapped_column(default=now)

class ReviewReport(Base):
    __tablename__ = 'review_reports'
    __table_args__ = (Index(
        'uq_review_report_pending_user_review', 'user_id', 'review_id', unique=True,
        postgresql_where=text("status = 'pending'"), sqlite_where=text("status = 'pending'"),
    ),)

    report_id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey('users.user_id', ondelete='SET NULL'), index=True)
    review_id: Mapped[int] = mapped_column(ForeignKey('reviews.review_id', ondelete='CASCADE'), index=True)
    reason: Mapped[str] = mapped_column(String(24))
    details: Mapped[str] = mapped_column(Text, default='')
    status: Mapped[str] = mapped_column(String(16), default='pending')
    created_at: Mapped[int] = mapped_column(default=now)


class Region(Base):
    __tablename__ = 'regions'
    region_id: Mapped[int] = mapped_column(primary_key=True)
    name_ko: Mapped[str] = mapped_column(String(40))
    name_en: Mapped[str] = mapped_column(String(50))
    map_x: Mapped[int]
    map_y: Mapped[int]

class RegionFood(Base):
    __tablename__ = 'region_foods'
    name_en: Mapped[str] = mapped_column(String(100),default="")
    region_food_id: Mapped[int] = mapped_column(primary_key=True)
    region_id: Mapped[int] = mapped_column(ForeignKey('regions.region_id'), index=True)
    food_id: Mapped[int | None] = mapped_column(ForeignKey('foods.food_id'))
    name_ko: Mapped[str] = mapped_column(String(100))

class TravelCheck(Base):
    __tablename__ = 'travel_checks'
    __table_args__ = (UniqueConstraint('user_id', 'region_food_id'),)
    check_id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id'), index=True)
    region_food_id: Mapped[int] = mapped_column(ForeignKey('region_foods.region_food_id'))
    visited_on: Mapped[str] = mapped_column(String(10))
    place: Mapped[str] = mapped_column(String(200), default='')
    memo: Mapped[str] = mapped_column(Text, default='')
    cover_photo_id: Mapped[str | None] = mapped_column(String(36))

class TravelPhoto(Base):
    __tablename__ = 'travel_photos'
    photo_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    check_id: Mapped[int] = mapped_column(ForeignKey('travel_checks.check_id', ondelete='CASCADE'), index=True)
    storage_key: Mapped[str] = mapped_column(String(80), unique=True)
    created_at: Mapped[int] = mapped_column(BigInteger, default=lambda:int(time.time()*1000))

class TravelJournalEntry(Base):
    """지도에서 같은 지역을 여러 번 방문한 기록을 계정에 연결합니다."""
    __tablename__ = 'travel_journal_entries'
    __table_args__ = (CheckConstraint("ate_signature IN ('yes', 'no')", name='ck_travel_journal_signature'),)
    entry_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id', ondelete='CASCADE'), index=True)
    province_name: Mapped[str] = mapped_column(String(30))
    region_id: Mapped[str] = mapped_column(String(80), default='')
    visited_on: Mapped[str] = mapped_column(String(10))
    title: Mapped[str] = mapped_column(String(60))
    memo: Mapped[str] = mapped_column(Text)
    ate_signature: Mapped[str] = mapped_column(String(3))
    marker_photo_id: Mapped[str | None] = mapped_column(String(36))
    updated_at: Mapped[int] = mapped_column(BigInteger, default=now)


class TravelJournalPhoto(Base):
    __tablename__ = 'travel_journal_photos'
    photo_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    entry_id: Mapped[str] = mapped_column(ForeignKey('travel_journal_entries.entry_id', ondelete='CASCADE'), index=True)
    position: Mapped[int] = mapped_column(Integer)
    jpeg: Mapped[bytes] = mapped_column(LargeBinary, deferred=True)


class Product(Base):
    __tablename__ = 'convenience_products'
    catalog_key: Mapped[str | None] = mapped_column(String(150), unique=True)
    catalog_data: Mapped[dict | None] = mapped_column(JSON)
    volume_en: Mapped[str] = mapped_column(String(40),default="")
    ingredients_en: Mapped[str] = mapped_column(Text,default="")
    product_id: Mapped[int] = mapped_column(primary_key=True)
    brand: Mapped[str] = mapped_column(String(30))
    name: Mapped[str] = mapped_column(String(100))
    name_en: Mapped[str] = mapped_column(String(100))
    volume: Mapped[str] = mapped_column(String(40))
    ingredients: Mapped[str] = mapped_column(Text)
    image_key: Mapped[str | None] = mapped_column(String(80))
    is_demo: Mapped[bool] = mapped_column(default=True)

class ProductPhotoCutout(Base):
    """레시피에서 사용하는 상품 사진의 투명 PNG를 저장합니다."""
    __tablename__ = 'recipe_product_photo_cutouts'
    product_id: Mapped[int] = mapped_column(ForeignKey('convenience_products.product_id', ondelete='CASCADE'), primary_key=True)
    filename: Mapped[str] = mapped_column(String(255), primary_key=True)
    source_sha256: Mapped[str] = mapped_column(String(64))
    sha256: Mapped[str] = mapped_column(String(64))
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)
    png: Mapped[bytes] = mapped_column(LargeBinary, deferred=True)


class RecipeIngredientPhotoCutout(Base):
    """원자료의 재료 사진 ID와 해시에 연결되는 레시피용 투명 PNG입니다."""
    __tablename__ = 'recipe_ingredient_photo_cutouts'
    ingredient_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False)
    source_sha256: Mapped[str] = mapped_column(String(64))
    sha256: Mapped[str] = mapped_column(String(64))
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)
    png: Mapped[bytes] = mapped_column(LargeBinary, deferred=True)


class Combination(Base):
    __tablename__ = 'combinations'
    catalog_data: Mapped[dict | None] = mapped_column(JSON)
    source_combination_id: Mapped[int | None] = mapped_column(Integer, unique=True)
    steps_en: Mapped[list] = mapped_column(JSON,default=list)
    name_en: Mapped[str] = mapped_column(String(150),default="")
    description_en: Mapped[str] = mapped_column(Text,default="")
    caution_en: Mapped[str] = mapped_column(Text,default="")
    combination_id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(Text)
    steps: Mapped[list] = mapped_column(JSON)
    caution: Mapped[str] = mapped_column(Text)

class CombinationPhotoCutout(Base):
    """꿀조합의 표시용 투명 PNG와 원본 사진 해시를 저장합니다."""
    __tablename__ = 'combination_photo_cutouts'
    combination_id: Mapped[int] = mapped_column(ForeignKey('combinations.combination_id', ondelete='CASCADE'), primary_key=True)
    filename: Mapped[str] = mapped_column(String(255), primary_key=True)
    source_url: Mapped[str] = mapped_column(Text)
    source_sha256: Mapped[str] = mapped_column(String(64))
    sha256: Mapped[str] = mapped_column(String(64))
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)
    png: Mapped[bytes] = mapped_column(LargeBinary, deferred=True)
    original: Mapped[bytes | None] = mapped_column(LargeBinary, deferred=True)
    original_media_type: Mapped[str | None] = mapped_column(String(32))


class CombinationItem(Base):
    __tablename__ = 'combination_items'
    catalog_data: Mapped[dict | None] = mapped_column(JSON)
    combination_id: Mapped[int] = mapped_column(ForeignKey('combinations.combination_id'), primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey('convenience_products.product_id'), primary_key=True)
    quantity: Mapped[int] = mapped_column(default=1)

class DailyCombinationRecommendation(Base):
    """한국 날짜별 편의점 추천 조합을 고정해 저장합니다."""
    __tablename__ = 'daily_combination_recommendations'
    recommendation_date: Mapped[date] = mapped_column(Date, primary_key=True)
    combination_id: Mapped[int | None] = mapped_column(
        ForeignKey('combinations.combination_id', ondelete='SET NULL'), nullable=True,
    )

class CombinationReview(Base):
    """원본 조합과 앱 조합의 ID를 구분하여 사용자별 후기 한 건을 저장합니다."""
    __tablename__ = 'combination_reviews'
    __table_args__ = (UniqueConstraint('user_id','combination_id',name='uq_combination_review_user'), CheckConstraint('rating BETWEEN 1 AND 5',name='ck_combination_review_rating'))
    review_id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id',ondelete='CASCADE'),index=True)
    combination_id: Mapped[int] = mapped_column(ForeignKey('combinations.combination_id',ondelete='CASCADE'),index=True)
    rating: Mapped[int]
    memo: Mapped[str] = mapped_column(Text)
    public: Mapped[bool] = mapped_column(default=True)
    photo_key: Mapped[str | None] = mapped_column(String(80))
    created_at: Mapped[int] = mapped_column(default=now)
    updated_at: Mapped[int] = mapped_column(default=now)


class CombinationReviewReport(Base):
    """편의점 조합 후기 신고와 검토 상태를 저장합니다."""
    __tablename__ = 'combination_review_reports'
    __table_args__ = (
        Index('uq_combo_report_pending_user_review', 'user_id', 'review_id', unique=True,
              postgresql_where=text("status = 'pending'"), sqlite_where=text("status = 'pending'")),
        CheckConstraint("status IN ('pending','hidden','dismissed','restored')", name='ck_combo_report_status'),
    )
    report_id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey('users.user_id', ondelete='SET NULL'), index=True)
    review_id: Mapped[int] = mapped_column(ForeignKey('combination_reviews.review_id', ondelete='CASCADE'), index=True)
    reason: Mapped[str] = mapped_column(String(24))
    details: Mapped[str] = mapped_column(Text, default='')
    status: Mapped[str] = mapped_column(String(16), default='pending')
    created_at: Mapped[int] = mapped_column(BigInteger, default=now)

class ReviewTrash(Base):
    """본인 리뷰를 일정 기간 보관하고 복원할 수 있도록 저장합니다."""
    __tablename__ = 'review_trash'
    trash_id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id', ondelete='CASCADE'), index=True)
    kind: Mapped[str] = mapped_column(String(12))
    target_id: Mapped[int]
    snapshot: Mapped[dict] = mapped_column(JSON)
    expires_at: Mapped[int] = mapped_column(BigInteger)

class SavedCombination(Base):
    __tablename__ = 'saved_combinations'
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id'), primary_key=True)
    combination_id: Mapped[int] = mapped_column(ForeignKey('combinations.combination_id'), primary_key=True)

class Mission(Base):
    __tablename__ = 'challenge_missions'
    __table_args__ = (UniqueConstraint('mission_date','difficulty',name='uq_mission_date_difficulty'),)
    mission_id: Mapped[int] = mapped_column(primary_key=True)
    mission_date: Mapped[str] = mapped_column(String(10))
    difficulty: Mapped[str] = mapped_column(String(16),default='beginner')
    food_id: Mapped[int] = mapped_column(ForeignKey('foods.food_id'))
    image_id: Mapped[int] = mapped_column(ForeignKey('food_images.image_id'))

class ChallengeRecord(Base):
    __tablename__ = 'challenge_records'
    __table_args__ = (UniqueConstraint('user_id', 'mission_id'), CheckConstraint('total_score BETWEEN 0 AND 100'))
    record_id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id'), index=True)
    mission_id: Mapped[int] = mapped_column(ForeignKey('challenge_missions.mission_id'))
    photo_key: Mapped[str] = mapped_column(String(80))
    subscores: Mapped[dict] = mapped_column(JSON)
    total_score: Mapped[float] = mapped_column(Float)
    exp: Mapped[int]
    season: Mapped[str] = mapped_column(String(10), index=True)
    created_at: Mapped[int] = mapped_column(default=now)
    deleted: Mapped[bool] = mapped_column(default=False)

class UserStats(Base):
    __tablename__ = 'user_stats'
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id'), primary_key=True)
    total_exp: Mapped[int] = mapped_column(default=0)
    streak: Mapped[int] = mapped_column(default=0)
    last_date: Mapped[str | None] = mapped_column(String(10))

class GradeHistory(Base):
    __tablename__ = 'user_grade_history'
    history_id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id'), index=True)
    grade: Mapped[str] = mapped_column(String(20))
    created_at: Mapped[int] = mapped_column(default=now)


class CommunityPost(Base):
    """닉네임은 사용자 테이블에서 조회하여 변경한 이름을 함께 반영합니다."""
    __tablename__ = 'community_posts'
    post_id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id', ondelete='CASCADE'), index=True)
    title: Mapped[str] = mapped_column(String(120))
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[int] = mapped_column(BigInteger, default=now)
    updated_at: Mapped[int] = mapped_column(BigInteger, default=now)


class CommunityComment(Base):
    """댓글은 게시글 또는 도감 음식 한 곳에만 연결합니다."""
    __tablename__ = 'community_comments'
    __table_args__ = (CheckConstraint('(post_id IS NOT NULL AND food_id IS NULL) OR (post_id IS NULL AND food_id IS NOT NULL)', name='ck_comment_target'),)
    comment_id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.user_id', ondelete='CASCADE'), index=True)
    post_id: Mapped[int | None] = mapped_column(ForeignKey('community_posts.post_id', ondelete='CASCADE'), index=True)
    food_id: Mapped[int | None] = mapped_column(ForeignKey('foods.food_id', ondelete='CASCADE'), index=True)
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[int] = mapped_column(BigInteger, default=now)
    updated_at: Mapped[int] = mapped_column(BigInteger, default=now)
