"""편의점 카탈로그의 원본 식별자, 사진 및 레시피 수량을 보존합니다."""
from alembic import op
import sqlalchemy as sa

revision = '693d2c351acf'
down_revision = 'e19b204a7160'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('convenience_products') as table:
        table.add_column(sa.Column('catalog_key', sa.String(150), nullable=True))
        table.add_column(sa.Column('catalog_data', sa.JSON(), nullable=True))
        table.create_unique_constraint('uq_convenience_product_catalog_key', ['catalog_key'])
    op.add_column('combinations', sa.Column('catalog_data', sa.JSON(), nullable=True))
    op.add_column('combination_items', sa.Column('catalog_data', sa.JSON(), nullable=True))


def downgrade():
    op.drop_column('combination_items', 'catalog_data')
    op.drop_column('combinations', 'catalog_data')
    with op.batch_alter_table('convenience_products') as table:
        table.drop_constraint('uq_convenience_product_catalog_key', type_='unique')
        table.drop_column('catalog_data')
        table.drop_column('catalog_key')
