"""조합 후기와 직접 연결되는 전용 신고·증거 보관 테이블을 추가합니다."""
from alembic import op
import sqlalchemy as sa

revision = '315df82b7a60'
down_revision = '20fa5cffbb17'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('combination_review_reports',
        sa.Column('report_id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.user_id', ondelete='SET NULL'), nullable=True),
        sa.Column('review_id', sa.Integer(), sa.ForeignKey('combination_reviews.review_id', ondelete='CASCADE'), nullable=False),
        sa.Column('reason', sa.String(24), nullable=False),
        sa.Column('details', sa.Text(), nullable=False),
        sa.Column('status', sa.String(16), nullable=False),
        sa.Column('created_at', sa.Integer(), nullable=False),
        sa.CheckConstraint("status IN ('pending','hidden','dismissed','restored')", name='ck_combo_report_status'))
    op.create_index('ix_combination_review_reports_user_id', 'combination_review_reports', ['user_id'])
    op.create_index('ix_combination_review_reports_review_id', 'combination_review_reports', ['review_id'])
    op.create_index('uq_combo_report_pending_user_review', 'combination_review_reports', ['user_id','review_id'],
                    unique=True, postgresql_where=sa.text("status = 'pending'"), sqlite_where=sa.text("status = 'pending'"))


def downgrade():
    # 신고 기록이 남은 상태에서 테이블을 삭제해 검토 증거가 사라지는 것을 막습니다.
    if op.get_bind().scalar(sa.text('SELECT EXISTS(SELECT 1 FROM combination_review_reports)')):
        raise RuntimeError('조합 리뷰 신고 기록이 있어 되돌리기를 중단했습니다.')
    op.drop_table('combination_review_reports')
