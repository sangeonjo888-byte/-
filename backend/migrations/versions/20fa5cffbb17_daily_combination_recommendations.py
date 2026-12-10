"""편의점 꿀조합의 일일 추천을 저장합니다."""

from alembic import op
import sqlalchemy as sa

revision = '20fa5cffbb17'
down_revision = 'adf6c9bc4271'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'daily_combination_recommendations',
        sa.Column('recommendation_date', sa.Date(), primary_key=True),
        sa.Column('combination_id', sa.Integer(),
                  sa.ForeignKey('combinations.combination_id', ondelete='SET NULL'), nullable=True),
    )


def downgrade():
    op.drop_table('daily_combination_recommendations')
