"""${message}

현재 버전: ${up_revision}
이전 버전: ${down_revision | comma,n}
생성 일시: ${create_date}

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
${imports if imports else ""}

# Alembic이 사용하는 마이그레이션 버전 식별자입니다.
revision: str = ${repr(up_revision)}
down_revision: Union[str, Sequence[str], None] = ${repr(down_revision)}
branch_labels: Union[str, Sequence[str], None] = ${repr(branch_labels)}
depends_on: Union[str, Sequence[str], None] = ${repr(depends_on)}


def upgrade() -> None:
    """변경된 테이블 구조를 적용합니다."""
    ${upgrades if upgrades else "pass"}


def downgrade() -> None:
    """이전 버전의 테이블 구조로 되돌립니다."""
    ${downgrades if downgrades else "pass"}
