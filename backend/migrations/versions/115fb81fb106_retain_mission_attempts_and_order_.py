"""미션 참여 이력을 보존하고 기록 사진의 정렬 기준을 추가합니다.

현재 버전: 115fb81fb106
이전 버전: dec1d7ba508d
생성 일시: 2026-11-10 13:01:15.126439

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# Alembic이 사용하는 마이그레이션 버전 식별자입니다.
revision: str = '115fb81fb106'
down_revision: Union[str, Sequence[str], None] = 'dec1d7ba508d'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """변경된 테이블 구조를 적용합니다."""
    # Alembic이 생성한 구조 변경 명령입니다. 실제 적용 전에 검토해야 합니다.
    op.add_column('challenge_records', sa.Column('deleted', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column('travel_photos', sa.Column('created_at', sa.BigInteger(), nullable=False, server_default='0'))
    # 구조 변경 명령 끝.


def downgrade() -> None:
    """이전 버전의 테이블 구조로 되돌립니다."""
    # Alembic이 생성한 구조 변경 명령입니다. 실제 적용 전에 검토해야 합니다.
    op.drop_column('travel_photos', 'created_at')
    op.drop_column('challenge_records', 'deleted')
    # 구조 변경 명령 끝.
