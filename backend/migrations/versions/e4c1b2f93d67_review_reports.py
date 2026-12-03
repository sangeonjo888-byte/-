"""공개 음식 후기의 신고를 저장합니다."""
from alembic import context, op
import sqlalchemy as sa


revision = 'e4c1b2f93d67'
down_revision = '693d2c351acf'
branch_labels = None
depends_on = None


def upgrade():
    if not context.is_offline_mode():
        inspector = sa.inspect(op.get_bind())
        if inspector.has_table('review_reports'):
            # 먼저 생성된 팀 DB의 신고 테이블은 참조 제약을 확인한 뒤 사용합니다.
            columns = {column['name'] for column in inspector.get_columns('review_reports')}
            primary = inspector.get_pk_constraint('review_reports')['constrained_columns']
            unique = {tuple(item['column_names']) for item in inspector.get_unique_constraints('review_reports')}
            foreign = {(tuple(item['constrained_columns']), item['referred_table'],
                        item['options'].get('ondelete'))
                       for item in inspector.get_foreign_keys('review_reports')}
            expected = {'report_id','user_id','review_id','reason','details','status','created_at'}
            if not expected <= columns or primary != ['report_id'] or ('user_id','review_id') not in unique or not {
                (('user_id',),'users','CASCADE'), (('review_id',),'reviews','CASCADE')
            } <= foreign:
                raise RuntimeError('기존 review_reports 테이블이 신고 저장 계약과 일치하지 않습니다.')
            return

    op.create_table(
        'review_reports',
        sa.Column('report_id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.user_id', ondelete='CASCADE'), nullable=False),
        sa.Column('review_id', sa.Integer(), sa.ForeignKey('reviews.review_id', ondelete='CASCADE'), nullable=False),
        sa.Column('reason', sa.String(24), nullable=False),
        sa.Column('details', sa.String(300), nullable=False),
        sa.Column('status', sa.String(16), nullable=False),
        sa.Column('created_at', sa.Integer(), nullable=False),
        sa.UniqueConstraint('user_id', 'review_id', name='uq_review_report_user_review'),
    )
    op.create_index('ix_review_reports_user_id', 'review_reports', ['user_id'])
    op.create_index('ix_review_reports_review_id', 'review_reports', ['review_id'])


def downgrade():
    op.drop_table('review_reports')
