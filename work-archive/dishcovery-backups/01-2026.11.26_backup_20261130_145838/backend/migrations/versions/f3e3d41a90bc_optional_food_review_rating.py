"""음식 리뷰의 별점을 선택 항목으로 변경합니다."""
from alembic import op
import sqlalchemy as sa

revision = 'f3e3d41a90bc'
down_revision = 'e19b204a7160'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('reviews') as batch_op:
        batch_op.alter_column('rating', existing_type=sa.Integer(), nullable=True)


def downgrade():
    op.execute("UPDATE reviews SET rating = 5 WHERE rating IS NULL")
    with op.batch_alter_table('reviews') as batch_op:
        batch_op.alter_column('rating', existing_type=sa.Integer(), nullable=False)
