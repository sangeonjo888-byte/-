"""메뉴판 OCR·번역 모델을 최초 한 번 내려받습니다. 사용자 사진은 전송하지 않습니다."""
from pathlib import Path
import easyocr
from transformers import MarianTokenizer, MarianMTModel
from .config import settings
from .menu import MODEL, REVISION


def main():
    folder = Path(settings.ai_cache_dir)/'menu-ocr'
    folder.mkdir(parents=True, exist_ok=True)
    easyocr.Reader(['ko', 'en'], gpu=False, model_storage_directory=str(folder), verbose=False)
    MarianTokenizer.from_pretrained(MODEL, revision=REVISION, cache_dir=settings.ai_cache_dir)
    MarianMTModel.from_pretrained(MODEL, revision=REVISION, cache_dir=settings.ai_cache_dir)
    print('메뉴판 모델 다운로드 완료')


if __name__ == '__main__':
    main()
