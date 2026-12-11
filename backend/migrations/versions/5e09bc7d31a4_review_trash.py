"""본인 리뷰의 휴지통을 저장합니다."""

import sqlalchemy as sa
from alembic import op

revision = '5e09bc7d31a4'
down_revision = '315df82b7a60'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'review_trash',
        sa.Column('trash_id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.user_id', ondelete='CASCADE'), nullable=False),
        sa.Column('kind', sa.String(12), nullable=False),
        sa.Column('target_id', sa.Integer(), nullable=False),
        sa.Column('snapshot', sa.JSON(), nullable=False),
        sa.Column('expires_at', sa.BigInteger(), nullable=False),
    )
    op.create_index('ix_review_trash_user_id', 'review_trash', ['user_id'])


def downgrade():
    op.drop_table('review_trash')
