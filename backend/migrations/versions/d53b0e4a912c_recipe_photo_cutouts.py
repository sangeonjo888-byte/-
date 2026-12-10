"""한식 재료와 편의점 레시피 상품의 투명 사진을 저장합니다."""
from alembic import op
import sqlalchemy as sa


revision = 'd53b0e4a912c'
down_revision = 'c2c8ec5bd701'
branch_labels = None
depends_on = None


def _photo_columns():
    return (
        sa.Column('source_sha256', sa.String(64), nullable=False),
        sa.Column('sha256', sa.String(64), nullable=False),
        sa.Column('width', sa.Integer(), nullable=False),
        sa.Column('height', sa.Integer(), nullable=False),
        sa.Column('png', sa.LargeBinary(), nullable=False),
    )


def upgrade():
    op.create_table(
        'recipe_product_photo_cutouts',
        sa.Column('product_id', sa.Integer(), sa.ForeignKey('convenience_products.product_id', ondelete='CASCADE'), primary_key=True),
        sa.Column('filename', sa.String(255), primary_key=True),
        *_photo_columns(),
    )
    op.create_table(
        'recipe_ingredient_photo_cutouts',
        sa.Column('ingredient_id', sa.Integer(), primary_key=True, autoincrement=False),
        *_photo_columns(),
    )


def downgrade():
    op.drop_table('recipe_ingredient_photo_cutouts')
    op.drop_table('recipe_product_photo_cutouts')
