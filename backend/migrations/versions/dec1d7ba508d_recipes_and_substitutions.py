"""레시피와 대체 재료 테이블을 추가합니다.

현재 버전: dec1d7ba508d
이전 버전: 177a2d8bacdf
생성 일시: 2026-11-10 12:55:57.369308

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# Alembic이 사용하는 마이그레이션 버전 식별자입니다.
revision: str = 'dec1d7ba508d'
down_revision: Union[str, Sequence[str], None] = '177a2d8bacdf'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """변경된 테이블 구조를 적용합니다."""
    # Alembic이 생성한 구조 변경 명령입니다. 실제 적용 전에 검토해야 합니다.
    op.create_table('food_recipes',
    sa.Column('food_id', sa.Integer(), nullable=False),
    sa.Column('steps_ko', sa.JSON(), nullable=False),
    sa.Column('steps_en', sa.JSON(), nullable=False),
    sa.Column('name_notes', sa.Text(), nullable=False),
    sa.Column('verified', sa.Boolean(), nullable=False),
    sa.ForeignKeyConstraint(['food_id'], ['foods.food_id'], ),
    sa.PrimaryKeyConstraint('food_id')
    )
    op.create_table('ingredient_substitutions',
    sa.Column('ingredient_id', sa.Integer(), nullable=False),
    sa.Column('substitute_id', sa.Integer(), nullable=False),
    sa.Column('note', sa.Text(), nullable=False),
    sa.ForeignKeyConstraint(['ingredient_id'], ['ingredients.ingredient_id'], ),
    sa.ForeignKeyConstraint(['substitute_id'], ['ingredients.ingredient_id'], ),
    sa.PrimaryKeyConstraint('ingredient_id', 'substitute_id')
    )
    # 구조 변경 명령 끝.


def downgrade() -> None:
    """이전 버전의 테이블 구조로 되돌립니다."""
    # Alembic이 생성한 구조 변경 명령입니다. 실제 적용 전에 검토해야 합니다.
    op.drop_table('ingredient_substitutions')
    op.drop_table('food_recipes')
    # 구조 변경 명령 끝.
