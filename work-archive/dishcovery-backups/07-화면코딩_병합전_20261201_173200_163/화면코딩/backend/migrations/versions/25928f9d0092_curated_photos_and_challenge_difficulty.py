"""사진 승인 여부와 챌린지 난이도를 추가합니다.

현재 버전: 25928f9d0092
이전 버전: 115fb81fb106
생성 일시: 2026-11-10 14:07:01.078503

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# Alembic이 사용하는 마이그레이션 버전 식별자입니다.
revision: str = '25928f9d0092'
down_revision: Union[str, Sequence[str], None] = '115fb81fb106'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """변경된 테이블 구조를 적용합니다."""
    # Alembic이 생성한 구조 변경 명령입니다. 실제 적용 전에 검토해야 합니다.
    constraints=sa.inspect(op.get_bind()).get_unique_constraints('challenge_missions')
    old_name=next(c['name'] for c in constraints if c['column_names']==['mission_date']) or 'uq_challenge_missions_mission_date'
    with op.batch_alter_table('challenge_missions',naming_convention={'uq':'uq_%(table_name)s_%(column_0_name)s'}) as batch:
        batch.add_column(sa.Column('difficulty', sa.String(length=16), nullable=False,server_default='beginner'))
        batch.drop_constraint(old_name,type_='unique')
        batch.create_unique_constraint('uq_mission_date_difficulty',['mission_date','difficulty'])
    op.add_column('food_images', sa.Column('display_approved', sa.Boolean(), nullable=False,server_default=sa.false()))
    op.add_column('food_images', sa.Column('challenge_level', sa.String(length=16), nullable=False,server_default='beginner'))
    # 구조 변경 명령 끝.


def downgrade() -> None:
    """이전 버전의 테이블 구조로 되돌립니다."""
    # Alembic이 생성한 구조 변경 명령입니다. 실제 적용 전에 검토해야 합니다.
    op.drop_column('food_images', 'challenge_level')
    op.drop_column('food_images', 'display_approved')
    with op.batch_alter_table('challenge_missions') as batch:
        batch.drop_constraint('uq_mission_date_difficulty',type_='unique')
        batch.create_unique_constraint('uq_challenge_missions_mission_date',['mission_date'])
        batch.drop_column('difficulty')
    # 구조 변경 명령 끝.
