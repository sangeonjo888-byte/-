"""Google 계정 식별자와 일회성 로그인 요청을 저장합니다."""
from alembic import op
import sqlalchemy as sa

revision = '36cb2d62d12e'
down_revision = 'ab31d802f001'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'google_identities',
        sa.Column('subject', sa.String(255), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.user_id', ondelete='CASCADE'), nullable=False, unique=True),
    )
    op.create_table(
        'google_login_flows',
        sa.Column('state_hash', sa.String(64), primary_key=True),
        sa.Column('proof_hash', sa.String(64), nullable=False),
        sa.Column('browser_hash', sa.String(64)),
        sa.Column('verifier', sa.String(100), nullable=False),
        sa.Column('nonce', sa.String(100), nullable=False),
        sa.Column('status', sa.String(16), nullable=False),
        sa.Column('expires_at', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.user_id', ondelete='CASCADE')),
    )
    op.create_index('ix_google_login_flows_expires_at', 'google_login_flows', ['expires_at'])


def downgrade():
    op.drop_table('google_login_flows')
    op.drop_table('google_identities')
