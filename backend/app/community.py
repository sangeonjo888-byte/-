"""로그인 사용자에게 게시판과 음식별 댓글을 제공합니다."""
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .auth import current_user
from .catalog import visible_foods
from .db import get_session
from .entities import CommunityComment, CommunityPost, User, now
from .images import InputError
from .models import Food

router = APIRouter(prefix='/api', tags=['community'], dependencies=[Depends(current_user)])


class CommentInput(BaseModel):
    body: str = Field(min_length=1, max_length=2000)

    @field_validator('body', mode='before')
    @classmethod
    def trim_body(cls, value):
        return value.strip() if isinstance(value, str) else value


class PostInput(CommentInput):
    title: str = Field(min_length=1, max_length=120)
    body: str = Field(min_length=1, max_length=10000)

    @field_validator('title', mode='before')
    @classmethod
    def trim_title(cls, value):
        return value.strip() if isinstance(value, str) else value


def writer(user: User = Depends(current_user)):
    if not user.nickname_configured:
        raise InputError(403, 'NICKNAME_REQUIRED', '닉네임을 먼저 설정해 주세요.')
    return user


def require_post(db, post_id):
    post = db.get(CommunityPost, post_id)
    if post is None:
        raise InputError(404, 'POST_NOT_FOUND', '게시글을 찾을 수 없습니다.')
    return post


def require_food(db, food_id):
    if db.scalar(select(Food.food_id).where(Food.food_id == food_id, visible_foods())) is None:
        raise InputError(404, 'FOOD_NOT_FOUND', '음식을 찾을 수 없습니다.')


def post_info(db, post, nickname):
    count = db.scalar(select(func.count()).select_from(CommunityComment).where(CommunityComment.post_id == post.post_id))
    return {'post_id': post.post_id, 'user_id': post.user_id, 'nickname': nickname, 'title': post.title,
            'body': post.body, 'created_at': post.created_at, 'updated_at': post.updated_at, 'comment_count': count}


def comment_info(comment, nickname):
    return {'comment_id': comment.comment_id, 'user_id': comment.user_id, 'nickname': nickname,
            'body': comment.body, 'created_at': comment.created_at, 'updated_at': comment.updated_at}


def comment_page(db, condition, before, size):
    query = select(CommunityComment, User.nickname).join(User, User.user_id == CommunityComment.user_id).where(condition)
    if before is not None:
        query = query.where(CommunityComment.comment_id < before)
    rows = list(db.execute(query.order_by(CommunityComment.comment_id.desc()).limit(size + 1)))
    items = [comment_info(row, nickname) for row, nickname in rows[:size]]
    return {'items': items, 'next_cursor': items[-1]['comment_id'] if len(rows) > size else None}


@router.get('/community/posts')
def posts(before: int | None = Query(None, gt=0), size: int = Query(20, ge=1, le=50), db: Session = Depends(get_session)):
    query = select(CommunityPost, User.nickname).join(User, User.user_id == CommunityPost.user_id)
    if before is not None:
        query = query.where(CommunityPost.post_id < before)
    rows = list(db.execute(query.order_by(CommunityPost.post_id.desc()).limit(size + 1)))
    items = [post_info(db, post, nickname) for post, nickname in rows[:size]]
    return {'items': items, 'next_cursor': items[-1]['post_id'] if len(rows) > size else None}


@router.post('/community/posts', status_code=201)
def create_post(data: PostInput, user: User = Depends(writer), db: Session = Depends(get_session)):
    post = CommunityPost(user_id=user.user_id, title=data.title, body=data.body)
    db.add(post)
    db.commit()
    return post_info(db, post, user.nickname)


@router.get('/community/posts/{post_id}')
def detail(post_id: int, db: Session = Depends(get_session)):
    post = require_post(db, post_id)
    return post_info(db, post, db.get(User, post.user_id).nickname)


@router.put('/community/posts/{post_id}')
def edit_post(post_id: int, data: PostInput, user: User = Depends(writer), db: Session = Depends(get_session)):
    post = require_post(db, post_id)
    if post.user_id != user.user_id:
        raise InputError(403, 'POST_FORBIDDEN', '내 게시글만 수정할 수 있습니다.')
    post.title, post.body, post.updated_at = data.title, data.body, now()
    db.commit()
    return post_info(db, post, user.nickname)


@router.delete('/community/posts/{post_id}', status_code=204)
def delete_post(post_id: int, user: User = Depends(writer), db: Session = Depends(get_session)):
    post = require_post(db, post_id)
    if post.user_id != user.user_id:
        raise InputError(403, 'POST_FORBIDDEN', '내 게시글만 삭제할 수 있습니다.')
    db.delete(post)
    db.commit()


@router.get('/community/posts/{post_id}/comments')
def post_comments(post_id: int, before: int | None = Query(None, gt=0), size: int = Query(20, ge=1, le=50), db: Session = Depends(get_session)):
    require_post(db, post_id)
    return comment_page(db, CommunityComment.post_id == post_id, before, size)


@router.post('/community/posts/{post_id}/comments', status_code=201)
def add_post_comment(post_id: int, data: CommentInput, user: User = Depends(writer), db: Session = Depends(get_session)):
    # 게시글 삭제와 댓글 저장이 겹치면 먼저 잠근 작업이 끝날 때까지 기다립니다.
    post = db.scalar(select(CommunityPost).where(CommunityPost.post_id == post_id).with_for_update())
    if post is None:
        raise InputError(404, 'POST_NOT_FOUND', '게시글을 찾을 수 없습니다.')
    comment = CommunityComment(post_id=post_id, user_id=user.user_id, body=data.body)
    db.add(comment)
    db.commit()
    return comment_info(comment, user.nickname)


@router.get('/foods/{food_id}/comments')
def food_comments(food_id: int, before: int | None = Query(None, gt=0), size: int = Query(20, ge=1, le=50), db: Session = Depends(get_session)):
    require_food(db, food_id)
    return comment_page(db, CommunityComment.food_id == food_id, before, size)


@router.post('/foods/{food_id}/comments', status_code=201)
def add_food_comment(food_id: int, data: CommentInput, user: User = Depends(writer), db: Session = Depends(get_session)):
    require_food(db, food_id)
    comment = CommunityComment(food_id=food_id, user_id=user.user_id, body=data.body)
    db.add(comment)
    db.commit()
    return comment_info(comment, user.nickname)


@router.put('/community/comments/{comment_id}')
def edit_comment(comment_id: int, data: CommentInput, user: User = Depends(writer), db: Session = Depends(get_session)):
    comment = db.get(CommunityComment, comment_id)
    if comment is None:
        raise InputError(404, 'COMMENT_NOT_FOUND', '댓글을 찾을 수 없습니다.')
    if comment.user_id != user.user_id:
        raise InputError(403, 'COMMENT_FORBIDDEN', '내 댓글만 수정할 수 있습니다.')
    comment.body, comment.updated_at = data.body, now()
    db.commit()
    return comment_info(comment, user.nickname)


@router.delete('/community/comments/{comment_id}', status_code=204)
def delete_comment(comment_id: int, user: User = Depends(writer), db: Session = Depends(get_session)):
    comment = db.get(CommunityComment, comment_id)
    if comment is None:
        raise InputError(404, 'COMMENT_NOT_FOUND', '댓글을 찾을 수 없습니다.')
    if comment.user_id != user.user_id:
        raise InputError(403, 'COMMENT_FORBIDDEN', '내 댓글만 삭제할 수 있습니다.')
    db.delete(comment)
    db.commit()
