"""편의점 꿀조합 표시용 투명 사진을 저장합니다."""
from alembic import op
import sqlalchemy as sa


revision = 'c2c8ec5bd701'
down_revision = 'f1e09d2a64b7'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'combination_photo_cutouts',
        sa.Column('combination_id', sa.Integer(), sa.ForeignKey('combinations.combination_id', ondelete='CASCADE'), primary_key=True),
        sa.Column('filename', sa.String(255), primary_key=True),
        sa.Column('source_url', sa.Text(), nullable=False),
        sa.Column('source_sha256', sa.String(64), nullable=False),
        sa.Column('sha256', sa.String(64), nullable=False),
        sa.Column('width', sa.Integer(), nullable=False),
        sa.Column('height', sa.Integer(), nullable=False),
        sa.Column('png', sa.LargeBinary(), nullable=False),
    )


def downgrade():
    op.drop_table('combination_photo_cutouts')
