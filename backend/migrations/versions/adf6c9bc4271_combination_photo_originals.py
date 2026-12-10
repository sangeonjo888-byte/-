"""Keep the original composition for convenience-store combination photos."""

from alembic import op
import sqlalchemy as sa

revision = 'adf6c9bc4271'
down_revision = '7d15bc265f49'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('combination_photo_cutouts', sa.Column('original', sa.LargeBinary(), nullable=True))
    op.add_column('combination_photo_cutouts', sa.Column('original_media_type', sa.String(32), nullable=True))


def downgrade():
    op.drop_column('combination_photo_cutouts', 'original_media_type')
    op.drop_column('combination_photo_cutouts', 'original')
