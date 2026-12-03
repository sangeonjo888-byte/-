# Dishcovery 버전 이력과 복구 방법

2026-12-03 기준. GitHub에서 확인한 커밋과 이 PC에서 확인한 ZIP을 기록합니다. 시각은 한국 시간(KST)입니다. 집에서 실행하는 절차는 [README.md](README.md), 기능별 검증 상태는 [WORK_PROGRESS.md](WORK_PROGRESS.md)를 참고하세요.

## Git 복구 지점

| 커밋 시각 | 태그 | 커밋 ID | 완료 기능과 변경 사항 | 미해결·미검증 |
| --- | --- | --- | --- | --- |
| 2026-12-03 17:52:57 | `dishcovery-2026.12.03-baseline` | `127d4a438d9b4b01e3a3f7a3fef27391a4171915` | GitHub 최초 소스 스냅샷. 웹·백엔드·Expo 소스와 기능 선택 가이드, 메뉴판 번역 및 편의점 꿀조합 가이드가 들어 있습니다. | 이 커밋 시점의 전체 통합 테스트 이력은 확인되지 않았습니다. 아래 선별 병합은 다음 커밋에 들어 있습니다. |
| 2026-12-03 19:22:26 | `dishcovery-2026.12.03-merged` | `e7358f9dad5121e18334ac4ec1c75754f728ab65` | 도감 목록·상세 및 배경 제거 WebP, 검색·뒤로가기·관심 목록·리뷰·로그인 개선. 메뉴판 번역의 요청 언어 및 지연 응답 보호. 지도 기록 계정 분리와 저장 보호, 챌린지·편의점 화면 내 로그인 후 갱신, 챌린지 제출 사진 누락 시 404 처리. | 챌린지 기준 원본·ZIP 복구는 보류했습니다. 실제 Google 로그인, 집 PC의 DB·미디어 연동, 실기기 및 전체 통합 테스트는 미검증입니다. 팀원본 AI 음식 찾기 비교는 남아 있습니다. |
| 2026-12-03 19:27:13 | `dishcovery-2026.12.03-handoff` | `bdf2ac2606bbe99225fc7d021c19ac8acca7e745` | 위 병합본과 같은 앱 소스. README의 실행·복원 절차와 WORK_PROGRESS의 진척을 갱신하고 다음 시작점을 **AI 음식 찾기 기능 선별 병합**으로 명시했습니다. | 병합본의 미해결·미검증 항목이 이어집니다. |

## 확인한 로컬 ZIP 백업

경로는 백업이 있는 PC 기준입니다. `%USERPROFILE%`은 해당 PC의 사용자 폴더입니다. 생성 시각은 Windows 파일 메타데이터 기준이며, ZIP 내부 파일의 CRC 검사를 모두 통과했습니다. ZIP의 무결성과 앱 실행 여부는 별개의 검증입니다. 각 ZIP과 Git 커밋 사이의 파일 일치 여부는 확정되지 않아 별도의 태그를 만들지 않았습니다.

| 생성 시각 | 파일명 | 저장 폴더 | 확인 범위 |
| --- | --- | --- | --- |
| 2026-11-27 17:14:04 | `K-Food_Lens_2026.11.26_backup_20261127_171351.zip` | `%USERPROFILE%\Desktop\K-Food_Lens_Backups` | 구 작업본 소스와 환경·DB 파일. 당시 기능 및 오류 상태는 미확인. |
| 2026-11-30 14:59:16 | `2026.11.26_backup_20261130_145838.zip` | `%USERPROFILE%\Desktop\K-Food_Lens_Backups` | 2026.11.26 작업본 백업. 당시 기능 및 오류 상태는 미확인. |
| 2026-11-30 15:15:09 | `2026.11.30_premerge_20261130_151509.zip` | `%USERPROFILE%\Desktop\K-Food_Lens_Backups` | 11월 30일 병합 전 스냅샷. 당시 검증 결과는 미확인. |
| 2026-12-01 17:32:00 | `화면코딩_병합전_20261201_173200_163.zip` | `%USERPROFILE%\Desktop\K-Food_Lens_Backups` | 화면코딩 병합 전 스냅샷. 당시 검증 결과는 미확인. |
| 2026-12-02 16:50:07 | `Dishcovery_PWA_백업_20261202_165007.zip` | `%USERPROFILE%\Desktop\K-Food_Lens_Backups` | PWA 작업 시점의 소스와 환경·DB 파일. 실기기 실행 여부는 미확인. |
| 2026-12-03 15:04:57 | `Dishcovery_도감반영전_소스백업_20261203_150457_961421.zip` | `%USERPROFILE%\Desktop\K-Food_Lens_Backups` | 이름에 명시된 도감 반영 전 소스. 당시 미해결 오류 목록은 미확인. |
| 2026-12-03 16:21:57 | `Dishcovery_현재작업본_20261203_162157_543294.zip` | `%USERPROFILE%\Desktop\K-Food_Lens_Backups` | 작업본 소스. 당시 미반영·미해결 목록은 같은 폴더의 `Dishcovery_미반영_미해결_20261203_162157_543294.txt` 참고. |
| 2026-12-03 17:48:45 | `Dishcovery_전체_소스_20261203_174845.zip` | `%USERPROFILE%\Desktop` | 전체 소스 공유본. 특정 Git 커밋에 대응하는지는 미확인. |

## 특정 파일 복구

아래 명령은 저장소 루트에서 실행합니다. 먼저 `git status`로 작업 내용을 확인하고, 복구 대상 파일에 저장할 수정이 있다면 별도 커밋에 보존하세요. 복구 명령은 지정한 파일의 작업 사본을 바꿉니다. 예시는 `README.md`입니다.

```powershell
git fetch origin --tags
$restoreTag = 'dishcovery-2026.12.03-merged'
git status --short
git diff HEAD $restoreTag -- README.md
git restore --source=$restoreTag --worktree -- README.md
git diff -- README.md
```

결과를 확인한 뒤 필요한 경우 복구 변경을 새 커밋으로 남깁니다. `git diff`에 변경이 표시되지 않으면 현재 파일과 해당 버전의 내용이 같습니다.

## 전체 프로젝트 복구

**Git 버전 실행.** 현재 작업본을 보존하려면 저장소 루트에서 별도 폴더에 지정한 태그의 작업 트리를 만듭니다. 목적지 폴더에는 기존 작업물이 없어야 합니다.

```powershell
git fetch origin --tags
git worktree add --detach ../Dishcovery-restore dishcovery-2026.12.03-handoff
Set-Location ../Dishcovery-restore
git log -1 --oneline
```

복구 폴더에서 README에 따라 환경설정, 개발 DB, 미디어, 모델을 별도로 복원한 뒤 실행합니다. `main`에 복구를 반영해야 할 때는 `main` 최신 커밋에서 복구용 브랜치를 만들고 필요한 변경을 복원해 새 커밋으로 올립니다. 기존 커밋·태그는 계속 복구 기준으로 사용합니다.

**로컬 ZIP 복구.** ZIP을 현재 프로젝트 밖의 빈 폴더에 풉니다. 아래 예시는 최근 전체 소스 공유본을 사용합니다.

```powershell
$desktop = [Environment]::GetFolderPath('Desktop')
$sourceZip = Join-Path $desktop 'Dishcovery_전체_소스_20261203_174845.zip'
$destination = Join-Path $desktop ('Dishcovery-zip-restore-' + (Get-Date -Format yyyyMMdd-HHmmss))
Expand-Archive -LiteralPath $sourceZip -DestinationPath $destination
```

압축을 푼 뒤 `frontend`와 `backend`가 들어 있는 폴더를 실행 기준으로 삼습니다. 일부 구 백업의 `.env`와 DB는 민감 자료이므로 로컬에서만 취급합니다. 설정은 현재 PC에 맞추고, DB는 별도 개발 환경을 사용합니다. 누락된 모델과 미디어는 README의 절차로 복구합니다.

## 이후 기록 방법

주요 작업을 병합할 때 커밋 ID, 완료 기능, 미해결 오류, 실제 검증 범위를 이 표에 추가합니다. 재사용할 복구 지점은 확인된 커밋에 고유한 주석 태그를 붙입니다. 백업을 새로 만들면 ZIP의 실제 경로와 생성 시각, 무결성 확인 결과를 기록합니다.
