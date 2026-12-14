"""음식 설명과 레시피의 언어별 번역 캐시를 저장합니다."""
from alembic import op
import sqlalchemy as sa

revision = 'b40d1138a12f'
down_revision = 'af4c9147ce30'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('content_translations',
        sa.Column('source_hash',sa.String(64),primary_key=True),
        sa.Column('language',sa.String(10),primary_key=True),
        sa.Column('source_text',sa.Text(),nullable=False),
        sa.Column('translated_text',sa.Text(),nullable=False),
        sa.Column('model',sa.String(100),nullable=False),
        sa.Column('created_at',sa.BigInteger(),nullable=False))


def downgrade():
    op.drop_table('content_translations')
