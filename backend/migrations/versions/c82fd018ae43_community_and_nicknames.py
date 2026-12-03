"""커뮤니티 게시글과 음식별 댓글, 닉네임 중복 방지를 추가합니다."""
import hashlib
import unicodedata

from alembic import op
import sqlalchemy as sa

revision = 'c82fd018ae43'
down_revision = 'b40d1138a12f'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('users', sa.Column('nickname_key', sa.String(64), nullable=True))
    users = sa.table('users', sa.column('user_id', sa.Integer), sa.column('nickname', sa.String), sa.column('nickname_configured', sa.Boolean), sa.column('nickname_key', sa.String))
    connection = op.get_bind()
    claimed = set()
    rows = list(connection.execute(sa.select(users.c.user_id, users.c.nickname, users.c.nickname_configured).order_by(users.c.user_id)))
    for user_id, nickname, configured in rows:
        if not configured:
            continue
        normalized = unicodedata.normalize('NFKC', nickname.strip()).casefold()
        key = hashlib.sha256(normalized.encode()).hexdigest()
        if not normalized or key in claimed:
            connection.execute(users.update().where(users.c.user_id == user_id).values(nickname_configured=False))
        else:
            claimed.add(key)
            connection.execute(users.update().where(users.c.user_id == user_id).values(nickname_key=key))
    op.create_index('uq_users_nickname_key', 'users', ['nickname_key'], unique=True)
    op.create_table('community_posts',
        sa.Column('post_id', sa.Integer, primary_key=True),
        sa.Column('user_id', sa.Integer, sa.ForeignKey('users.user_id', ondelete='CASCADE'), nullable=False),
        sa.Column('title', sa.String(120), nullable=False),
        sa.Column('body', sa.Text, nullable=False),
        sa.Column('created_at', sa.BigInteger, nullable=False),
        sa.Column('updated_at', sa.BigInteger, nullable=False))
    op.create_index('ix_community_posts_user_id', 'community_posts', ['user_id'])
    op.create_table('community_comments',
        sa.Column('comment_id', sa.Integer, primary_key=True),
        sa.Column('user_id', sa.Integer, sa.ForeignKey('users.user_id', ondelete='CASCADE'), nullable=False),
        sa.Column('post_id', sa.Integer, sa.ForeignKey('community_posts.post_id', ondelete='CASCADE')),
        sa.Column('food_id', sa.Integer, sa.ForeignKey('foods.food_id', ondelete='CASCADE')),
        sa.Column('body', sa.Text, nullable=False),
        sa.Column('created_at', sa.BigInteger, nullable=False),
        sa.Column('updated_at', sa.BigInteger, nullable=False),
        sa.CheckConstraint('(post_id IS NOT NULL AND food_id IS NULL) OR (post_id IS NULL AND food_id IS NOT NULL)', name='ck_comment_target'))
    for column in ('user_id', 'post_id', 'food_id'):
        op.create_index('ix_community_comments_' + column, 'community_comments', [column])


def downgrade():
    op.drop_table('community_comments')
    op.drop_table('community_posts')
    op.drop_index('uq_users_nickname_key', table_name='users')
    op.drop_column('users', 'nickname_key')
