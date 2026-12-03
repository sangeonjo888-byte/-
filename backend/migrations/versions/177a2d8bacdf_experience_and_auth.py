"""계정 인증과 사용자 활동 기록 테이블을 추가합니다.

현재 버전: 177a2d8bacdf
이전 버전: 0001
생성 일시: 2026-11-10 12:33:41.856904

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# Alembic이 사용하는 마이그레이션 버전 식별자입니다.
revision: str = '177a2d8bacdf'
down_revision: Union[str, Sequence[str], None] = '0001'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """변경된 테이블 구조를 적용합니다."""
    # Alembic이 생성한 구조 변경 명령입니다. 실제 적용 전에 검토해야 합니다.
    op.create_table('combinations',
    sa.Column('combination_id', sa.Integer(), nullable=False),
    sa.Column('name', sa.String(length=100), nullable=False),
    sa.Column('description', sa.Text(), nullable=False),
    sa.Column('steps', sa.JSON(), nullable=False),
    sa.Column('caution', sa.Text(), nullable=False),
    sa.PrimaryKeyConstraint('combination_id')
    )
    op.create_table('convenience_products',
    sa.Column('product_id', sa.Integer(), nullable=False),
    sa.Column('brand', sa.String(length=30), nullable=False),
    sa.Column('name', sa.String(length=100), nullable=False),
    sa.Column('name_en', sa.String(length=100), nullable=False),
    sa.Column('volume', sa.String(length=40), nullable=False),
    sa.Column('ingredients', sa.Text(), nullable=False),
    sa.Column('image_key', sa.String(length=80), nullable=True),
    sa.Column('is_demo', sa.Boolean(), nullable=False),
    sa.PrimaryKeyConstraint('product_id')
    )
    op.create_table('ingredients',
    sa.Column('ingredient_id', sa.Integer(), nullable=False),
    sa.Column('name_ko', sa.String(length=100), nullable=False),
    sa.Column('name_en', sa.String(length=100), nullable=False),
    sa.PrimaryKeyConstraint('ingredient_id'),
    sa.UniqueConstraint('name_ko')
    )
    op.create_table('regions',
    sa.Column('region_id', sa.Integer(), nullable=False),
    sa.Column('name_ko', sa.String(length=40), nullable=False),
    sa.Column('name_en', sa.String(length=50), nullable=False),
    sa.Column('map_x', sa.Integer(), nullable=False),
    sa.Column('map_y', sa.Integer(), nullable=False),
    sa.PrimaryKeyConstraint('region_id')
    )
    op.create_table('users',
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('email', sa.String(length=254), nullable=False),
    sa.Column('nickname', sa.String(length=40), nullable=False),
    sa.Column('verified', sa.Boolean(), nullable=False),
    sa.Column('created_at', sa.Integer(), nullable=False),
    sa.PrimaryKeyConstraint('user_id'),
    sa.UniqueConstraint('email')
    )
    op.create_table('account_tokens',
    sa.Column('token_hash', sa.String(length=64), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('purpose', sa.String(length=10), nullable=False),
    sa.Column('expires_at', sa.Integer(), nullable=False),
    sa.Column('used', sa.Boolean(), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('token_hash')
    )
    op.create_index(op.f('ix_account_tokens_user_id'), 'account_tokens', ['user_id'], unique=False)
    op.create_table('combination_items',
    sa.Column('combination_id', sa.Integer(), nullable=False),
    sa.Column('product_id', sa.Integer(), nullable=False),
    sa.Column('quantity', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['combination_id'], ['combinations.combination_id'], ),
    sa.ForeignKeyConstraint(['product_id'], ['convenience_products.product_id'], ),
    sa.PrimaryKeyConstraint('combination_id', 'product_id')
    )
    op.create_table('food_images',
    sa.Column('image_id', sa.Integer(), nullable=False),
    sa.Column('food_id', sa.Integer(), nullable=False),
    sa.Column('storage_key', sa.String(length=80), nullable=False),
    sa.Column('source_url', sa.Text(), nullable=False),
    sa.Column('author', sa.Text(), nullable=False),
    sa.Column('license', sa.String(length=80), nullable=False),
    sa.Column('license_url', sa.Text(), nullable=False),
    sa.Column('split_type', sa.String(length=15), nullable=False),
    sa.Column('sha256', sa.String(length=64), nullable=False),
    sa.ForeignKeyConstraint(['food_id'], ['foods.food_id'], ),
    sa.PrimaryKeyConstraint('image_id'),
    sa.UniqueConstraint('sha256'),
    sa.UniqueConstraint('source_url'),
    sa.UniqueConstraint('storage_key')
    )
    op.create_index(op.f('ix_food_images_food_id'), 'food_images', ['food_id'], unique=False)
    op.create_table('food_ingredients',
    sa.Column('food_id', sa.Integer(), nullable=False),
    sa.Column('ingredient_id', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['food_id'], ['foods.food_id'], ),
    sa.ForeignKeyConstraint(['ingredient_id'], ['ingredients.ingredient_id'], ),
    sa.PrimaryKeyConstraint('food_id', 'ingredient_id')
    )
    op.create_table('region_foods',
    sa.Column('region_food_id', sa.Integer(), nullable=False),
    sa.Column('region_id', sa.Integer(), nullable=False),
    sa.Column('food_id', sa.Integer(), nullable=True),
    sa.Column('name_ko', sa.String(length=100), nullable=False),
    sa.ForeignKeyConstraint(['food_id'], ['foods.food_id'], ),
    sa.ForeignKeyConstraint(['region_id'], ['regions.region_id'], ),
    sa.PrimaryKeyConstraint('region_food_id')
    )
    op.create_index(op.f('ix_region_foods_region_id'), 'region_foods', ['region_id'], unique=False)
    op.create_table('reviews',
    sa.Column('review_id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('food_id', sa.Integer(), nullable=False),
    sa.Column('rating', sa.Integer(), nullable=False),
    sa.Column('memo', sa.Text(), nullable=False),
    sa.Column('public', sa.Boolean(), nullable=False),
    sa.Column('photo_key', sa.String(length=80), nullable=True),
    sa.Column('created_at', sa.Integer(), nullable=False),
    sa.CheckConstraint('rating BETWEEN 1 AND 5'),
    sa.ForeignKeyConstraint(['food_id'], ['foods.food_id'], ),
    sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ),
    sa.PrimaryKeyConstraint('review_id'),
    sa.UniqueConstraint('user_id', 'food_id')
    )
    op.create_index(op.f('ix_reviews_food_id'), 'reviews', ['food_id'], unique=False)
    op.create_index(op.f('ix_reviews_user_id'), 'reviews', ['user_id'], unique=False)
    op.create_table('saved_combinations',
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('combination_id', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['combination_id'], ['combinations.combination_id'], ),
    sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ),
    sa.PrimaryKeyConstraint('user_id', 'combination_id')
    )
    op.create_table('search_sessions',
    sa.Column('search_id', sa.String(length=36), nullable=False),
    sa.Column('secret_hash', sa.String(length=64), nullable=False),
    sa.Column('candidates', sa.JSON(), nullable=False),
    sa.Column('answers', sa.JSON(), nullable=False),
    sa.Column('final_food_id', sa.Integer(), nullable=True),
    sa.Column('expires_at', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['final_food_id'], ['foods.food_id'], ),
    sa.PrimaryKeyConstraint('search_id')
    )
    op.create_table('security_audit_logs',
    sa.Column('audit_id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=True),
    sa.Column('event', sa.String(length=40), nullable=False),
    sa.Column('created_at', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('audit_id')
    )
    op.create_table('user_credentials',
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('password_hash', sa.Text(), nullable=False),
    sa.Column('failed_count', sa.Integer(), nullable=False),
    sa.Column('locked_until', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('user_id')
    )
    op.create_table('user_foods',
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('food_id', sa.Integer(), nullable=False),
    sa.Column('favorite', sa.Boolean(), nullable=False),
    sa.Column('eaten', sa.Boolean(), nullable=False),
    sa.Column('wanted', sa.Boolean(), nullable=False),
    sa.Column('collected', sa.Boolean(), nullable=False),
    sa.ForeignKeyConstraint(['food_id'], ['foods.food_id'], ),
    sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ),
    sa.PrimaryKeyConstraint('user_id', 'food_id')
    )
    op.create_table('user_grade_history',
    sa.Column('history_id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('grade', sa.String(length=20), nullable=False),
    sa.Column('created_at', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ),
    sa.PrimaryKeyConstraint('history_id')
    )
    op.create_index(op.f('ix_user_grade_history_user_id'), 'user_grade_history', ['user_id'], unique=False)
    op.create_table('user_sessions',
    sa.Column('session_id', sa.String(length=36), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('access_hash', sa.String(length=64), nullable=False),
    sa.Column('refresh_hash', sa.String(length=64), nullable=False),
    sa.Column('access_expires', sa.Integer(), nullable=False),
    sa.Column('refresh_expires', sa.Integer(), nullable=False),
    sa.Column('revoked', sa.Boolean(), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('session_id'),
    sa.UniqueConstraint('access_hash'),
    sa.UniqueConstraint('refresh_hash')
    )
    op.create_index(op.f('ix_user_sessions_user_id'), 'user_sessions', ['user_id'], unique=False)
    op.create_table('user_stats',
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('total_exp', sa.Integer(), nullable=False),
    sa.Column('streak', sa.Integer(), nullable=False),
    sa.Column('last_date', sa.String(length=10), nullable=True),
    sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ),
    sa.PrimaryKeyConstraint('user_id')
    )
    op.create_table('challenge_missions',
    sa.Column('mission_id', sa.Integer(), nullable=False),
    sa.Column('mission_date', sa.String(length=10), nullable=False),
    sa.Column('food_id', sa.Integer(), nullable=False),
    sa.Column('image_id', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['food_id'], ['foods.food_id'], ),
    sa.ForeignKeyConstraint(['image_id'], ['food_images.image_id'], ),
    sa.PrimaryKeyConstraint('mission_id'),
    sa.UniqueConstraint('mission_date')
    )
    op.create_table('travel_checks',
    sa.Column('check_id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('region_food_id', sa.Integer(), nullable=False),
    sa.Column('visited_on', sa.String(length=10), nullable=False),
    sa.Column('place', sa.String(length=200), nullable=False),
    sa.Column('memo', sa.Text(), nullable=False),
    sa.Column('cover_photo_id', sa.String(length=36), nullable=True),
    sa.ForeignKeyConstraint(['region_food_id'], ['region_foods.region_food_id'], ),
    sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ),
    sa.PrimaryKeyConstraint('check_id'),
    sa.UniqueConstraint('user_id', 'region_food_id')
    )
    op.create_index(op.f('ix_travel_checks_user_id'), 'travel_checks', ['user_id'], unique=False)
    op.create_table('challenge_records',
    sa.Column('record_id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('mission_id', sa.Integer(), nullable=False),
    sa.Column('photo_key', sa.String(length=80), nullable=False),
    sa.Column('subscores', sa.JSON(), nullable=False),
    sa.Column('total_score', sa.Float(), nullable=False),
    sa.Column('exp', sa.Integer(), nullable=False),
    sa.Column('season', sa.String(length=10), nullable=False),
    sa.Column('created_at', sa.Integer(), nullable=False),
    sa.CheckConstraint('total_score BETWEEN 0 AND 100'),
    sa.ForeignKeyConstraint(['mission_id'], ['challenge_missions.mission_id'], ),
    sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ),
    sa.PrimaryKeyConstraint('record_id'),
    sa.UniqueConstraint('user_id', 'mission_id')
    )
    op.create_index(op.f('ix_challenge_records_season'), 'challenge_records', ['season'], unique=False)
    op.create_index(op.f('ix_challenge_records_user_id'), 'challenge_records', ['user_id'], unique=False)
    op.create_table('travel_photos',
    sa.Column('photo_id', sa.String(length=36), nullable=False),
    sa.Column('check_id', sa.Integer(), nullable=False),
    sa.Column('storage_key', sa.String(length=80), nullable=False),
    sa.ForeignKeyConstraint(['check_id'], ['travel_checks.check_id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('photo_id'),
    sa.UniqueConstraint('storage_key')
    )
    op.create_index(op.f('ix_travel_photos_check_id'), 'travel_photos', ['check_id'], unique=False)
    # 구조 변경 명령 끝.


def downgrade() -> None:
    """이전 버전의 테이블 구조로 되돌립니다."""
    # Alembic이 생성한 구조 변경 명령입니다. 실제 적용 전에 검토해야 합니다.
    op.drop_index(op.f('ix_travel_photos_check_id'), table_name='travel_photos')
    op.drop_table('travel_photos')
    op.drop_index(op.f('ix_challenge_records_user_id'), table_name='challenge_records')
    op.drop_index(op.f('ix_challenge_records_season'), table_name='challenge_records')
    op.drop_table('challenge_records')
    op.drop_index(op.f('ix_travel_checks_user_id'), table_name='travel_checks')
    op.drop_table('travel_checks')
    op.drop_table('challenge_missions')
    op.drop_table('user_stats')
    op.drop_index(op.f('ix_user_sessions_user_id'), table_name='user_sessions')
    op.drop_table('user_sessions')
    op.drop_index(op.f('ix_user_grade_history_user_id'), table_name='user_grade_history')
    op.drop_table('user_grade_history')
    op.drop_table('user_foods')
    op.drop_table('user_credentials')
    op.drop_table('security_audit_logs')
    op.drop_table('search_sessions')
    op.drop_table('saved_combinations')
    op.drop_index(op.f('ix_reviews_user_id'), table_name='reviews')
    op.drop_index(op.f('ix_reviews_food_id'), table_name='reviews')
    op.drop_table('reviews')
    op.drop_index(op.f('ix_region_foods_region_id'), table_name='region_foods')
    op.drop_table('region_foods')
    op.drop_table('food_ingredients')
    op.drop_index(op.f('ix_food_images_food_id'), table_name='food_images')
    op.drop_table('food_images')
    op.drop_table('combination_items')
    op.drop_index(op.f('ix_account_tokens_user_id'), table_name='account_tokens')
    op.drop_table('account_tokens')
    op.drop_table('users')
    op.drop_table('regions')
    op.drop_table('ingredients')
    op.drop_table('convenience_products')
    op.drop_table('combinations')
    # 구조 변경 명령 끝.
