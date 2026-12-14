# 데이터베이스 파일 안내

- **schema.sql**: 현재 PostgreSQL에서 내보낸 테이블 생성 SQL입니다. 컬럼, 기본키, 외래키, 고유 제약, 인덱스를 볼 수 있습니다.
- 사용자 데이터, 비밀번호, 인증 토큰, 개인 사진은 포함하지 않습니다. 데이터 행을 포함하는 전체 백업 파일이 아닙니다.
- 실제 개발 DB는 PostgreSQL 서버에서 실행됩니다. 현재 PC의 저장 위치는 `backend/data/pg/`, 포트는 `55432`, DB 이름은 `kfood`입니다. 이 폴더의 내부 파일을 직접 수정하지 마세요.
- `backend/kfood-local.db`는 초기 SQLite 개발 파일이며 현재 실행 서버가 사용하는 PostgreSQL DB와 다릅니다.

## 구조 변경과 재생성

프로젝트의 구조 변경 이력은 `backend/migrations/versions/`에 있습니다. 새 환경에서는 `backend` 폴더에서 아래 명령으로 테이블을 생성합니다.

```powershell
..\.venv312\Scripts\python.exe -m alembic upgrade head
```

`schema.sql`은 구조 확인 및 SQL 도구 검토를 위한 스냅샷입니다. 이미 테이블이 있는 개발 DB에 그대로 실행하지 마세요. 이 SQL과 Alembic 마이그레이션을 중복 실행할 필요는 없습니다.

구조 변경 후 SQL 파일을 갱신하려면 `backend` 폴더에서:

```powershell
..\.venv312\Scripts\python.exe export_schema.py
```

접속 설정은 `backend/.env`에서 읽습니다. 설정 파일과 PostgreSQL 내부 데이터 폴더는 공유하거나 Git에 올리지 않습니다. 다른 프론트엔드는 이 DB에 직접 접속하지 않고 백엔드 API를 사용합니다.
