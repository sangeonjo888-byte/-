"""수집 원본 ID를 보존하고 미확인 매운맛을 구분합니다."""
from alembic import op
import sqlalchemy as sa

revision = 'ab31d802f001'
down_revision = '072bd56aa481'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('foods', sa.Column('source_food_id', sa.Integer(), nullable=True))
    op.create_unique_constraint('uq_foods_source_food_id', 'foods', ['source_food_id'])
    op.alter_column('foods', 'spice_level', existing_type=sa.Integer(), nullable=True)
    op.add_column('food_images', sa.Column('source_image_id', sa.Integer(), nullable=True))
    op.add_column('food_images', sa.Column('source_review', sa.JSON(), nullable=True))
    op.create_unique_constraint('uq_food_images_source_image_id', 'food_images', ['source_image_id'])


def downgrade():
    # 미확인 매운맛을 임의 값으로 바꾸는 데이터 손실을 방지합니다.
    connection = op.get_bind()
    if connection.scalar(sa.text('SELECT count(*) FROM foods WHERE spice_level IS NULL')):
        raise RuntimeError('미확인 매운맛 데이터가 있어 이전 버전으로 되돌릴 수 없습니다.')
    op.drop_constraint('uq_food_images_source_image_id', 'food_images', type_='unique')
    op.drop_column('food_images', 'source_review')
    op.drop_column('food_images', 'source_image_id')
    op.alter_column('foods', 'spice_level', existing_type=sa.Integer(), nullable=False)
    op.drop_constraint('uq_foods_source_food_id', 'foods', type_='unique')
    op.drop_column('foods', 'source_food_id')
