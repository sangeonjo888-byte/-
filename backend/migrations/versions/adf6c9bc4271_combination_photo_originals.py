"""편의점 조합 사진의 원본 파일 메타데이터를 저장합니다."""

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
