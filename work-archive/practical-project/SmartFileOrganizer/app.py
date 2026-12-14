import os
import sys
import subprocess
from pathlib import Path

import streamlit as st

st.set_page_config(page_title="스마트 파일 정리 Beta", page_icon="📁")
st.title("📁 스마트 파일 정리 프로그램")
st.caption("Beta 1.0 · Windows 로컬 PC용 · 파일 삭제 없음")
st.write("폴더를 선택해 파일을 분석하고, 확인한 뒤 종류별로 정리합니다.")

CATEGORIES = {
    "문서": {".pdf", ".docx", ".txt", ".hwp", ".hwpx"},
    "이미지": {".jpg", ".jpeg", ".png", ".gif", ".webp"},
    "동영상": {".mp4", ".avi", ".mov", ".mkv"},
}
FOLDER_NAMES = ("문서", "이미지", "동영상", "기타")


def category_for(path):
    return next((name for name, exts in CATEGORIES.items() if path.suffix.lower() in exts), "기타")


def is_category_folder(path):
    return path.name.casefold() in {name.casefold() for name in FOLDER_NAMES}


def choose_folder():
    if os.name != "nt":
        raise OSError("폴더 선택 기능은 Windows 전용입니다.")
    program = '''import tkinter as tk
from tkinter import filedialog
root = tk.Tk()
root.withdraw()
root.attributes("-topmost", True)
selected = filedialog.askdirectory(title="정리할 폴더 선택", parent=root)
print(selected)
root.destroy()
'''
    env = os.environ.copy()
    env["PYTHONIOENCODING"] = "utf-8"
    proc = subprocess.run(
        [sys.executable, "-c", program], capture_output=True,
        encoding="utf-8", errors="replace", timeout=120,
        env=env, creationflags=subprocess.CREATE_NO_WINDOW,
    )
    if proc.returncode:
        raise RuntimeError(proc.stderr or "폴더 선택 창을 열 수 없습니다.")
    return proc.stdout.strip()


def snapshot(folder):
    grouped = {name: [] for name in FOLDER_NAMES}
    for f in sorted(folder.iterdir()):
        if f.is_symlink() or not f.is_file():
            continue
        stat = f.stat()
        grouped[category_for(f)].append({
            "name": f.name, "size": stat.st_size,
            "mtime": stat.st_mtime_ns,
        })
    return grouped


def unchanged(path, record):
    if path.is_symlink() or not path.is_file():
        return False
    info = path.stat()
    return info.st_size == record["size"] and info.st_mtime_ns == record["mtime"]


if "path_input" not in st.session_state:
    st.session_state.path_input = ""
if "analysis" not in st.session_state:
    st.session_state.analysis = None
if "analyzed_path" not in st.session_state:
    st.session_state.analyzed_path = None
if "undo" not in st.session_state:
    st.session_state.undo = []

if st.button("📂 폴더 선택"):
    try:
        chosen = choose_folder()
        if chosen:
            st.session_state.path_input = chosen
            st.session_state.analysis = None
            st.session_state.analyzed_path = None
    except (OSError, RuntimeError, subprocess.TimeoutExpired) as exc:
        st.error(f"폴더 선택 오류: {exc}")

path_text = st.text_input("분석할 폴더", key="path_input")

if st.button("🔍 파일 분석하기"):
    st.session_state.analysis = None
    st.session_state.analyzed_path = None
    folder = Path(path_text.strip().strip('"'))
    if not path_text.strip():
        st.warning("먼저 폴더를 선택하세요.")
    elif folder.is_symlink() or not folder.is_dir():
        st.error("올바른 폴더 경로가 아닙니다.")
    elif is_category_folder(folder):
        st.error("이미 분류된 폴더입니다. 상위 폴더를 선택해 주세요.")
    else:
        try:
            st.session_state.analysis = snapshot(folder)
            st.session_state.analyzed_path = str(folder.resolve())
        except OSError as exc:
            st.error(f"파일 분석 오류: {exc}")

result = st.session_state.analysis
if result is not None:
    folder = Path(st.session_state.analyzed_path)
    try:
        matching = Path(path_text.strip().strip('"')).resolve() == folder
    except (OSError, ValueError, RuntimeError):
        matching = False
    if not matching:
        st.warning("폴더 경로가 변경되었습니다. 다시 분석해 주세요.")
    elif folder.is_symlink() or not folder.is_dir() or is_category_folder(folder):
        st.error("정리할 수 없는 폴더입니다.")
    else:
        total = sum(len(v) for v in result.values())
        st.success(f"총 {total}개의 파일을 분석했습니다.")
        st.subheader("📋 파일 분류 미리보기")
        duplicates = 0
        invalid = []
        for category, items in result.items():
            target_folder = folder / category
            st.write(f"**{category}: {len(items)}개**")
            if target_folder.is_symlink() or (target_folder.exists() and not target_folder.is_dir()):
                invalid.append(category)
                st.error(f"이동할 폴더를 사용할 수 없습니다: {category}")
                continue
            for item in items:
                target = target_folder / item["name"]
                if target.exists() or target.is_symlink():
                    duplicates += 1
                    st.warning(f"중복 발견: {item['name']}")
                else:
                    st.write(f"📄 {item['name']} → {category}/")
        st.info(f"중복 예상: {duplicates}개 / 이동 예상: {total - duplicates}개")
        if total and not invalid:
            st.divider()
            checked = st.checkbox("파일 이동 내용을 확인했습니다.", key="approve_move")
            if st.button("📂 파일 정리하기", disabled=not checked):
                moved, skipped, failed = 0, 0, 0
                journal = []
                if folder.is_symlink() or not folder.is_dir() or is_category_folder(folder):
                    st.error("원본 폴더가 변경되었습니다.")
                    st.stop()
                try:
                    for name in FOLDER_NAMES:
                        destination_dir = folder / name
                        if destination_dir.is_symlink():
                            raise OSError(f"연결 폴더는 사용할 수 없습니다: {name}")
                        destination_dir.mkdir(exist_ok=True)
                        if not destination_dir.is_dir():
                            raise OSError(f"폴더를 사용할 수 없습니다: {name}")
                except OSError as exc:
                    st.error(f"분류 폴더 생성 실패: {exc}")
                    st.stop()
                for category, items in result.items():
                    dest_dir = folder / category
                    for item in items:
                        source = folder / item["name"]
                        target = dest_dir / item["name"]
                        try:
                            if not unchanged(source, item):
                                skipped += 1
                                st.warning(f"변경된 파일 건너뜀: {source.name}")
                                continue
                            if dest_dir.is_symlink() or not dest_dir.is_dir():
                                raise OSError("분류 폴더가 변경되었습니다.")
                            if target.exists() or target.is_symlink():
                                skipped += 1
                                st.warning(f"중복 파일 건너뜀: {source.name}")
                                continue
                            # Windows에서 기존 파일이 존재하면 실패하므로 덮어쓰지 않음
                            os.rename(source, target)
                            moved += 1
                            journal.append({"original": str(source), "current": str(target), **item})
                        except FileExistsError:
                            skipped += 1
                            st.warning(f"중복 파일 건너뜀: {source.name}")
                        except OSError as exc:
                            failed += 1
                            st.error(f"이동 실패 ({source.name}): {exc}")
                if journal:
                    st.session_state.undo = journal
                st.success(f"이동 완료: {moved}개")
                st.info(f"건너뛴 파일: {skipped}개")
                if failed:
                    st.error(f"오류: {failed}개")
                st.session_state.analysis = None
                st.session_state.analyzed_path = None
                st.caption("다시 분석하면 이동 후 폴더 상태를 확인할 수 있습니다.")

if st.session_state.undo:
    st.divider()
    st.subheader("↩️ 마지막 정리 실행 취소")
    st.write(f"복원 대상: {len(st.session_state.undo)}개")
    for item in st.session_state.undo:
        st.write(f"📄 {Path(item['current']).name}")
    approval = st.checkbox("파일을 원래 위치로 복원하겠습니다.", key="approve_undo")
    if st.button("↩️ 실행 취소", disabled=not approval):
        restored, errors, remaining = 0, 0, []
        for item in reversed(st.session_state.undo):
            current = Path(item["current"])
            original = Path(item["original"])
            try:
                if not unchanged(current, item):
                    errors += 1
                    remaining.append(item)
                    st.warning(f"파일이 변경되었거나 없습니다: {current.name}")
                    continue
                if original.exists() or original.is_symlink():
                    errors += 1
                    remaining.append(item)
                    st.warning(f"원래 위치에 같은 이름의 파일이 있습니다: {original.name}")
                    continue
                if (current.parent.is_symlink() or original.parent.is_symlink()
                        or not original.parent.is_dir()):
                    raise OSError("복원 폴더가 변경되었습니다.")
                os.rename(current, original)
                restored += 1
            except OSError as exc:
                errors += 1
                remaining.append(item)
                st.error(f"복원 실패 ({current.name}): {exc}")
        st.session_state.undo = list(reversed(remaining))
        st.session_state.analysis = None
        st.session_state.analyzed_path = None
        st.success(f"복원 완료: {restored}개")
        if errors:
            st.warning(f"복원하지 못한 파일: {errors}개")
        else:
            st.info("마지막 파일 정리 작업을 취소했습니다.")
