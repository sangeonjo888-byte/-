"""Add reports for public food reviews."""
from alembic import op
import sqlalchemy as sa

revision = 'a8f1c2d9e704'
down_revision = 'f3e3d41a90bc'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'review_reports',
        sa.Column('report_id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.user_id', ondelete='CASCADE'), nullable=False),
        sa.Column('review_id', sa.Integer(), sa.ForeignKey('reviews.review_id', ondelete='CASCADE'), nullable=False),
        sa.Column('reason', sa.String(length=24), nullable=False),
        sa.Column('details', sa.String(length=300), nullable=False, server_default=''),
        sa.Column('status', sa.String(length=16), nullable=False, server_default='pending'),
        sa.Column('created_at', sa.Integer(), nullable=False),
        sa.UniqueConstraint('user_id', 'review_id', name='uq_review_report_user_review'),
    )
    op.create_index('ix_review_reports_user_id', 'review_reports', ['user_id'])
    op.create_index('ix_review_reports_review_id', 'review_reports', ['review_id'])


def downgrade():
    op.drop_table('review_reports')
