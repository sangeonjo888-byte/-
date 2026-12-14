"""음식 도감의 초기 테이블 구조입니다. 재료 요약은 정규화된 재료 데이터를 적재하기 전까지 화면 표시용으로 사용합니다."""
from alembic import op
import sqlalchemy as sa

revision = '0001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('foods',
        sa.Column('food_id', sa.Integer(), primary_key=True),
        sa.Column('name_ko', sa.String(100), nullable=False),
        sa.Column('name_en', sa.String(150), nullable=False),
        sa.Column('description_ko', sa.Text(), nullable=False),
        sa.Column('description_en', sa.Text(), nullable=False),
        sa.Column('category', sa.String(30), nullable=False),
        sa.Column('spice_level', sa.Integer(), nullable=False),
        sa.Column('eating_guide_ko', sa.Text(), nullable=False),
        sa.Column('eating_guide_en', sa.Text(), nullable=False),
        sa.Column('ingredient_summary_ko', sa.JSON(), nullable=False),
        sa.Column('ingredient_summary_en', sa.JSON(), nullable=False),
        sa.Column('verified', sa.Boolean(), nullable=False),
        sa.Column('is_demo', sa.Boolean(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint('spice_level BETWEEN 0 AND 5'))


def downgrade():
    op.drop_table('foods')
