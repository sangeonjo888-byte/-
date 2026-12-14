r"""PostgreSQL의 테이블 구조만 내보냅니다. 사용자 데이터, 비밀번호, 인증 토큰은 포함하지 않습니다.

backend 폴더에서 실행: ..\.venv312\Scripts\python.exe export_schema.py
"""
import os
from pathlib import Path
import shutil
import subprocess

from sqlalchemy.engine import make_url
from sqlalchemy import text as sql_text
from app.db import engine
from app.config import settings


def main():
    url = make_url(settings.database_url)
    if url.get_backend_name() != 'postgresql':
        raise SystemExit('Configure a PostgreSQL DATABASE_URL first.')
    executable = shutil.which('pg_dump') or r'C:\Program Files\PostgreSQL\18\bin\pg_dump.exe'
    if not Path(executable).is_file():
        raise SystemExit('Install pg_dump and add it to PATH.')
    directory = Path(__file__).parent / 'database'
    directory.mkdir(exist_ok=True)
    target = directory / 'schema.sql'
    temporary = directory / 'schema.sql.tmp'
    environment = {key: value for key, value in os.environ.items() if not key.startswith('PG')}
    environment.update(PGHOST=url.host or 'localhost', PGPORT=str(url.port or 5432),
                       PGUSER=url.username or '', PGPASSWORD=url.password or '',
                       PGDATABASE=url.database or '', PGCLIENTENCODING='UTF8')
    with engine.connect() as connection:
        schema = connection.scalar(sql_text('SELECT current_schema()'))
    if not schema or not schema.replace('_', '').isalnum():
        raise SystemExit('A valid application schema is required.')
    # 원격 연결에서도 앱이 사용하는 스키마와 TLS 설정을 그대로 적용합니다.
    for key, value in url.query.items():
        if key in ('sslmode', 'connect_timeout', 'options'):
            environment['PG' + key.upper()] = value
    result = subprocess.run([executable, '--schema-only', f'--schema={schema}',
                             '--no-owner', '--no-privileges', '--no-password',
                             '--file', str(temporary)], env=environment,
                            capture_output=True, text=True, encoding='utf-8', errors='replace')
    if result.returncode:
        temporary.unlink(missing_ok=True)
        raise SystemExit('Schema export failed. Check the PostgreSQL connection and pg_dump version.')
    text = temporary.read_text(encoding='utf-8')
    if f'CREATE TABLE {schema}.foods' not in text:
        temporary.unlink(missing_ok=True)
        raise SystemExit('Expected application tables were not found; existing export preserved.')
    temporary.replace(target)
    print(f'Exported {text.count("CREATE TABLE ")} tables to database/schema.sql (structure only).')


if __name__ == '__main__':
    main()
