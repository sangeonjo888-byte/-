"""꿀조합 원본 ID 연결과 사용자별 리뷰를 추가합니다."""
from alembic import op
import sqlalchemy as sa

revision='e19b204a7160'
down_revision='d48ac7e2b091'
branch_labels=None
depends_on=None

def upgrade():
    op.add_column('combinations',sa.Column('source_combination_id',sa.Integer(),nullable=True))
    op.create_unique_constraint('uq_combination_source_id','combinations',['source_combination_id'])
    op.create_table('combination_reviews',
        sa.Column('review_id',sa.Integer(),primary_key=True),
        sa.Column('user_id',sa.Integer(),sa.ForeignKey('users.user_id',ondelete='CASCADE'),nullable=False),
        sa.Column('combination_id',sa.Integer(),sa.ForeignKey('combinations.combination_id',ondelete='CASCADE'),nullable=False),
        sa.Column('rating',sa.Integer(),nullable=False),sa.Column('memo',sa.Text(),nullable=False),
        sa.Column('public',sa.Boolean(),nullable=False),sa.Column('created_at',sa.Integer(),nullable=False),sa.Column('updated_at',sa.Integer(),nullable=False),
        sa.UniqueConstraint('user_id','combination_id',name='uq_combination_review_user'),
        sa.CheckConstraint('rating BETWEEN 1 AND 5',name='ck_combination_review_rating'))
    op.create_index('ix_combination_reviews_user_id','combination_reviews',['user_id'])
    op.create_index('ix_combination_reviews_combination_id','combination_reviews',['combination_id'])

def downgrade():
    op.drop_table('combination_reviews')
    op.drop_constraint('uq_combination_source_id','combinations',type_='unique')
    op.drop_column('combinations','source_combination_id')
