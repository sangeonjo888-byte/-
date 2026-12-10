"""Link optional photos to combination reviews."""

import sqlalchemy as sa
from alembic import op

revision = '82a7e2b19f04'
down_revision = '5e09bc7d31a4'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('combination_reviews', sa.Column('photo_key', sa.String(80), nullable=True))


def downgrade():
    op.drop_column('combination_reviews', 'photo_key')
