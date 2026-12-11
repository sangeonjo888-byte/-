"""신고 본문과 당시 공개 리뷰를 기존 상세 컬럼에 함께 보관합니다."""
from base64 import b64encode
from hashlib import sha256
import json
from typing import Literal
from pydantic import BaseModel, Field

from .storage import private_path


class ReviewReportInput(BaseModel):
    reason: Literal[
        'profanity', 'sexual_harassment', 'family_insult', 'spam', 'malicious_off_topic',
        'abuse', 'privacy', 'false_info', 'other',
    ]
    details: str = Field(default='', max_length=300)


def review_revision(review):
    values = [review.rating, review.memo, getattr(review, 'photo_key', None)]
    return sha256(json.dumps(values, ensure_ascii=False).encode()).hexdigest()


def capture_review(review, details):
    snapshot = {'revision': review_revision(review), 'rating': review.rating, 'memo': review.memo}
    if getattr(review, 'photo_key', None):
        try:
            snapshot['photo'] = b64encode(private_path(review.photo_key).read_bytes()).decode('ascii')
        except FileNotFoundError:
            pass
    return json.dumps({'format': 'kfood_report_v1', 'details': details, 'snapshot': snapshot},
                      ensure_ascii=False, separators=(',', ':'))


def report_evidence(details):
    if details.startswith(('{"format":"kfood_report_v1",', '{"format":"kfood_report_legacy",')):
        try:
            payload = json.loads(details)
            if isinstance(payload.get('details'), str):
                snapshot = payload.get('snapshot')
                return payload['details'], snapshot if isinstance(snapshot, dict) else None
        except ValueError:
            pass
    # 기존 신고의 추가 설명은 저장 형식이 일반 문자열입니다.
    return details, None


def already_reported(reports, revision):
    return any(report.status == 'pending' or (
        (snapshot := report_evidence(report.details)[1]) is not None and snapshot.get('revision') == revision
    ) for report in reports)


def review_deleted(review):
    # 별점과 본문이 모두 비어 있는 비공개 행은 신고 기록의 연결용으로 보존합니다.
    return review.rating is None and not review.memo and not review.public


def combination_review_deleted(review):
    # 조합 별점의 기존 NOT NULL 계약을 유지하며 빈 비공개 본문을 연결 보존용 행으로 사용합니다.
    return not review.memo and not review.public
