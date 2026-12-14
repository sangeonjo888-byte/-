"""음식 도감의 공개 및 재검수 상태를 저장합니다."""
from alembic import op
import sqlalchemy as sa

revision = 'd48ac7e2b091'
down_revision = 'c82fd018ae43'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('foods', sa.Column('catalog_status', sa.String(16), nullable=False, server_default='approved'))


def downgrade():
    op.drop_column('foods', 'catalog_status')
