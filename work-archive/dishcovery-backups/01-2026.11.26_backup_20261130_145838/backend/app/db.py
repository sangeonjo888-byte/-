from sqlalchemy import create_engine, event
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import settings


class Base(DeclarativeBase):
    pass


database_url = make_url(settings.database_url)
if settings.database_schema:
    if database_url.get_backend_name() != 'postgresql':
        raise ValueError('DATABASE_SCHEMA는 PostgreSQL 연결에서만 설정할 수 있습니다.')
    options = database_url.query.get('options', '')
    if not isinstance(options, str):
        raise ValueError('PostgreSQL 연결 URL의 options는 한 번만 지정해 주세요.')
    # 앱과 마이그레이션이 사용하는 모든 새 연결에서 같은 스키마를 선택합니다.
    database_url = database_url.update_query_dict(
        {'options': f'{options} -csearch_path={settings.database_schema}'.strip()},
    )

engine = create_engine(database_url, pool_pre_ping=True)
if database_url.get_backend_name() == 'sqlite':
    @event.listens_for(engine, 'connect')
    def sqlite_foreign_keys(connection, _):
        connection.execute('PRAGMA foreign_keys=ON')
SessionLocal = sessionmaker(engine, expire_on_commit=False)


def get_session():
    with SessionLocal() as session:
        yield session
