"""대표 음식 사진의 투명 PNG 파생본을 원본과 별도로 저장합니다."""
from alembic import op
import sqlalchemy as sa


revision = 'f1e09d2a64b7'
down_revision = 'e4c1b2f93d67'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'food_photo_cutouts',
        sa.Column('image_id', sa.Integer(), sa.ForeignKey('food_images.image_id', ondelete='CASCADE'), primary_key=True),
        sa.Column('source_sha256', sa.String(64), nullable=False),
        sa.Column('sha256', sa.String(64), nullable=False),
        sa.Column('width', sa.Integer(), nullable=False),
        sa.Column('height', sa.Integer(), nullable=False),
        sa.Column('png', sa.LargeBinary(), nullable=False),
    )


def downgrade():
    op.drop_table('food_photo_cutouts')
