"""팀 음식 검색 모델 묶음을 검증하고 현재 백엔드에 설치합니다."""
import argparse
from hashlib import file_digest, sha256
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import BadZipFile, ZipFile

from .images import InputError


MODEL_FILES = {
    'food-classifier.pt': (85_564_054, 'bc32f5b613db9b2508ebfcedb4c44f33816e6f0e340319c1a0ff9e26951c744a'),
    'food-classifier-robust.pt': (85_561_622, '17821554c2016999ba08804c16156662ca57716bb32dc66f618ebb95c3825f30'),
    'food-prototypes.npz': (19_358_104, '0b3a50bdcbd25e4c14b0b236c894fa4916f80e2f87617fd2e5bb35b80479fc51'),
}
MODEL_DIRECTORY = 'team-food-search-v1'
PROFILE = {
    'AI_PHOTO_ENCODER': 'siglip',
    'FOOD_CLASSIFIER_PATH': f'data/models/{MODEL_DIRECTORY}/food-classifier.pt',
    'FOOD_CLASSIFIER_ROBUST_PATH': f'data/models/{MODEL_DIRECTORY}/food-classifier-robust.pt',
    'FOOD_PROTOTYPES_PATH': f'data/models/{MODEL_DIRECTORY}/food-prototypes.npz',
    'FOOD_CLASSIFIER_PRIMARY_WEIGHT': '1.5',
    'FOOD_CLASSIFIER_ROBUST_WEIGHT': '3.0',
    'FOOD_CLASSIFIER_PROBABILITY_POWER': '0.4',
    'FOOD_PROTOTYPE_WEIGHT': '2.8',
    'FOOD_PROTOTYPE_EXPOSURE_MIX': '1.0',
    'FOOD_PROTOTYPE_DAYLIGHT_FACTOR': '0.6',
    'FOOD_PROTOTYPE_MARGIN_SCALE': '2.0',
    'FOOD_AUTO_CROP_MIX': '0.25',
}


def install(archive_path: Path, cache: Path) -> Path:
    cache.mkdir(parents=True, exist_ok=True)
    destination = cache / MODEL_DIRECTORY
    with TemporaryDirectory(prefix='.team-install-', dir=cache) as temporary:
        staging = Path(temporary)
        with ZipFile(archive_path) as archive:
            for name, (size, digest) in MODEL_FILES.items():
                member = archive.getinfo(name)
                if member.file_size != size:
                    raise ValueError(f'{name}: 검증된 모델과 크기가 다릅니다.')
                digest_calculator = sha256()
                with archive.open(member) as source, (staging / name).open('wb') as output:
                    while chunk := source.read(1024 * 1024):
                        digest_calculator.update(chunk)
                        output.write(chunk)
                if digest_calculator.hexdigest() != digest:
                    raise ValueError(f'{name}: 검증된 SHA-256과 일치하지 않습니다.')

        destination.mkdir(exist_ok=True)
        for name, (size, digest) in MODEL_FILES.items():
            target = destination / name
            if target.is_file() and target.stat().st_size == size:
                with target.open('rb') as current:
                    if file_digest(current, 'sha256').hexdigest() == digest:
                        continue
            (staging / name).replace(target)

        profile = cache / 'team-food-search.env'
        pending_profile = staging / profile.name
        pending_profile.write_text(
            ''.join(f'{name}={value}\n' for name, value in PROFILE.items()), encoding='utf-8',
        )
        pending_profile.replace(profile)
    return destination


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path, help='팀 GitHub Releases에서 받은 모델 ZIP')
    parser.add_argument('--local-only', action='store_true', help='공개 기본 모델과 자동 자르기 모델 다운로드를 생략')
    args = parser.parse_args()
    try:
        location = install(args.archive, Path('data/models'))
        print(f'팀 모델 3개 설치 완료: {location}', flush=True)
        if not args.local_only:
            for module in ('app.download_model', 'app.download_food_subject_model'):
                subprocess.run([sys.executable, '-m', module], check=True)
            from .ai import load_food_classifier, model_pair
            from .config import settings
            from .food_prototypes import load_food_prototypes

            override = [
                key for key in ('AI_PHOTO_ENCODER', 'FOOD_CLASSIFIER_PATH',
                                'FOOD_CLASSIFIER_ROBUST_PATH', 'FOOD_PROTOTYPES_PATH')
                if getattr(settings, key.lower()) != PROFILE[key]
            ]
            if override:
                raise ValueError('팀 모델 설정을 덮어쓰는 기존 설정을 확인하세요. ' + ', '.join(override))
            model_pair('clip')
            model_pair.cache_clear()
            primary = load_food_classifier(settings.food_classifier_path)
            robust = load_food_classifier(settings.food_classifier_robust_path)
            if primary is None or robust is None or not load_food_prototypes(
                settings.food_prototypes_path, settings.ai_siglip_model, primary[0].config.hidden_size,
            ):
                raise ValueError('분류기 또는 기준 벡터를 현재 모델 설정으로 열 수 없습니다.')
            print('챌린지 CLIP, 팀 분류기 두 개, 기준 벡터를 모두 불러왔습니다.')
    except InputError as error:
        parser.exit(1, f'모델 준비 중 오류가 발생했습니다. {error.message}\n')
    except (BadZipFile, OSError, KeyError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f'모델 준비 중 오류가 발생했습니다. {error}\n')


if __name__ == '__main__':
    main()
