"""웹 방문 기록과 비공개 사진을 계정별로 저장합니다."""

from alembic import op
import sqlalchemy as sa

revision = '7d15bc265f49'
down_revision = 'ef4d351ab982'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'travel_journal_entries',
        sa.Column('entry_id', sa.String(36), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.user_id', ondelete='CASCADE'), nullable=False),
        sa.Column('province_name', sa.String(30), nullable=False),
        sa.Column('region_id', sa.String(80), nullable=False),
        sa.Column('visited_on', sa.String(10), nullable=False),
        sa.Column('title', sa.String(60), nullable=False),
        sa.Column('memo', sa.Text(), nullable=False),
        sa.Column('ate_signature', sa.String(3), nullable=False),
        sa.Column('marker_photo_id', sa.String(36)),
        sa.Column('updated_at', sa.BigInteger(), nullable=False),
        sa.CheckConstraint("ate_signature IN ('yes', 'no')", name='ck_travel_journal_signature'),
    )
    op.create_index('ix_travel_journal_entries_user_id', 'travel_journal_entries', ['user_id'])
    op.create_table(
        'travel_journal_photos',
        sa.Column('photo_id', sa.String(36), primary_key=True),
        sa.Column('entry_id', sa.String(36), sa.ForeignKey('travel_journal_entries.entry_id', ondelete='CASCADE'), nullable=False),
        sa.Column('position', sa.Integer(), nullable=False),
        sa.Column('jpeg', sa.LargeBinary(), nullable=False),
    )
    op.create_index('ix_travel_journal_photos_entry_id', 'travel_journal_photos', ['entry_id'])


def downgrade():
    op.drop_table('travel_journal_photos')
    op.drop_table('travel_journal_entries')
