"""첫 Google 로그인 뒤 닉네임을 설정했는지 기록합니다."""
from alembic import op
import sqlalchemy as sa

revision = 'af4c9147ce30'
down_revision = '36cb2d62d12e'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('users', sa.Column('nickname_configured', sa.Boolean(), nullable=False, server_default=sa.true()))
    op.execute('UPDATE users SET nickname_configured = false WHERE user_id IN (SELECT user_id FROM google_identities)')


def downgrade():
    op.drop_column('users', 'nickname_configured')
