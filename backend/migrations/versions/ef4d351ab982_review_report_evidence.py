"""기존 리뷰와 신고 컬럼에서 선택 별점과 신고 당시의 내용을 지원합니다."""
import json

from alembic import context, op
import sqlalchemy as sa


revision = 'ef4d351ab982'
down_revision = 'd53b0e4a912c'
branch_labels = None
depends_on = None

_naming = {'fk': 'fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s'}
_foreign_key = 'fk_review_reports_user_id_users'
_pending_index = 'uq_review_report_pending_user_review'
_reports = sa.table('review_reports', sa.column('report_id', sa.Integer), sa.column('details', sa.Text))


def _current_reporter_fk():
    if context.is_offline_mode():
        return 'review_reports_user_id_fkey'
    for foreign_key in sa.inspect(op.get_bind()).get_foreign_keys('review_reports'):
        if foreign_key['constrained_columns'] == ['user_id']:
            return foreign_key['name'] or _foreign_key
    raise RuntimeError('리뷰 신고자 외래 키를 확인할 수 없습니다.')


def _upgrade():
    reporter_fk = _current_reporter_fk()
    sqlite_unnamed_check = op.get_context().dialect.name == 'sqlite' and any(
        check['name'] is None and 'rating' in check['sqltext']
        for check in sa.inspect(op.get_bind()).get_check_constraints('reviews')
    )
    with op.batch_alter_table('reviews') as batch:
        batch.alter_column('rating', existing_type=sa.Integer(), nullable=True)
        if sqlite_unnamed_check:
            batch.create_check_constraint('ck_reviews_rating_range', 'rating BETWEEN 1 AND 5')
    with op.batch_alter_table('review_reports', naming_convention=_naming) as batch:
        batch.drop_constraint('uq_review_report_user_review', type_='unique')
        batch.drop_constraint(reporter_fk, type_='foreignkey')
        batch.alter_column('user_id', existing_type=sa.Integer(), nullable=True)
        batch.alter_column('details', existing_type=sa.String(300), type_=sa.Text(), existing_nullable=False)
        batch.create_foreign_key(_foreign_key, 'users', ['user_id'], ['user_id'], ondelete='SET NULL')
    op.create_index(_pending_index, 'review_reports', ['user_id', 'review_id'], unique=True,
                    postgresql_where=sa.text("status = 'pending'"), sqlite_where=sa.text("status = 'pending'"))
    if not context.is_offline_mode():
        db = op.get_bind()
        originals = db.execute(sa.select(_reports.c.report_id, _reports.c.details)).all()
        if originals:
            db.execute(_reports.update().where(_reports.c.report_id == sa.bindparam('target')).values(
                details=sa.bindparam('wrapped'),
            ), [{'target': row.report_id, 'wrapped': json.dumps(
                {'format': 'kfood_report_legacy', 'details': row.details}, ensure_ascii=False, separators=(',', ':'),
            )} for row in originals])


def upgrade():
    if op.get_context().dialect.name != 'sqlite':
        _upgrade()
        return
    # SQLite의 테이블 복사 중 신고 관계의 삭제 연쇄가 발생하지 않도록 합니다.
    with op.get_context().autocommit_block():
        op.execute('PRAGMA foreign_keys=OFF')
        try:
            _upgrade()
        finally:
            op.execute('PRAGMA foreign_keys=ON')


def _downgrade():
    op.drop_index(_pending_index, table_name='review_reports')
    with op.batch_alter_table('review_reports', naming_convention=_naming) as batch:
        batch.drop_constraint(_foreign_key, type_='foreignkey')
        batch.alter_column('details', existing_type=sa.Text(), type_=sa.String(300), existing_nullable=False)
        batch.alter_column('user_id', existing_type=sa.Integer(), nullable=False)
        batch.create_foreign_key(_foreign_key, 'users', ['user_id'], ['user_id'], ondelete='CASCADE')
        batch.create_unique_constraint('uq_review_report_user_review', ['user_id', 'review_id'])
    with op.batch_alter_table('reviews') as batch:
        batch.alter_column('rating', existing_type=sa.Integer(), nullable=False)


def downgrade():
    if not context.is_offline_mode() and op.get_bind().scalar(sa.text("""
        SELECT EXISTS(SELECT 1 FROM reviews WHERE rating IS NULL)
            OR EXISTS(SELECT 1 FROM review_reports WHERE user_id IS NULL OR details LIKE '{"format":"kfood_report_v1",%')
            OR EXISTS(SELECT 1 FROM review_reports GROUP BY user_id, review_id HAVING count(*) > 1)
    """)):
        raise RuntimeError('기존 계약에서 표현할 수 없는 리뷰나 신고가 있어 데이터 보호를 위해 되돌리기를 중단했습니다.')
    if not context.is_offline_mode():
        db = op.get_bind()
        for row in db.execute(sa.select(_reports.c.report_id, _reports.c.details)).all():
            if row.details.startswith('{"format":"kfood_report_legacy",'):
                db.execute(_reports.update().where(_reports.c.report_id == row.report_id).values(
                    details=json.loads(row.details)['details'],
                ))
    if op.get_context().dialect.name != 'sqlite':
        _downgrade()
        return
    with op.get_context().autocommit_block():
        op.execute('PRAGMA foreign_keys=OFF')
        try:
            _downgrade()
        finally:
            op.execute('PRAGMA foreign_keys=ON')
