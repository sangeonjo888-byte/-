"""AI 시연본에 넣을 모델 파일과 가중치 설정을 준비합니다."""
import argparse
import json
from pathlib import Path
from shutil import copy2, copytree
from uuid import uuid4

from app.config import settings
from snapshot_demo_catalog import snapshot


MODEL_DIRS = (
    'models--google--siglip-base-patch16-224', 'models--openai--clip-vit-base-patch32',
    'models--Helsinki-NLP--opus-mt-ko-en', 'menu-ocr', 'team-food-search-v1',
)
MODEL_FILES = ('food-label-index.npz', 'food-photo-index.npz', 'u2netp.onnx')
SAFE_MODEL_SETTING_NAMES = (
    'ai_model', 'ai_siglip_model', 'ai_photo_encoder', 'ai_challenge_encoder',
    'food_classifier_primary_weight', 'food_classifier_robust_weight',
    'food_classifier_probability_power', 'food_prototype_weight',
    'food_prototype_exposure_mix', 'food_prototype_daylight_factor', 'food_prototype_margin_scale',
    'food_photo_exposure_mix', 'food_classifier_exposure_mix', 'food_auto_crop_mix',
)


def prepare(stage, oauth):
    models = Path(settings.ai_cache_dir)
    bundled_models = stage / 'model-payload'
    bundled_models.mkdir()
    for name in MODEL_DIRS:
        copytree(models / name, bundled_models / name,
                 ignore=lambda _, names: [n for n in names if n.startswith(('.env', '.locks', '.no_exist'))])
    for name in MODEL_FILES:
        copy2(models / name, bundled_models / name)

    meta = {'id': uuid4().hex, 'ai': True, 'model_settings': {
        key: getattr(settings, key) for key in SAFE_MODEL_SETTING_NAMES
    }}
    (stage / 'release.json').write_text(json.dumps(meta, ensure_ascii=False), encoding='utf-8')

    if oauth:
        raw = json.loads(oauth.read_text(encoding='utf-8-sig'))
        client = raw.get('installed') or {}
        if not client.get('client_id', '').endswith('.apps.googleusercontent.com') or not client.get('client_secret'):
            raise SystemExit('Google Cloud에서 만든 데스크톱 앱용 OAuth JSON을 지정해 주세요.')
        fields = {key: client[key] for key in ('client_id', 'client_secret')}
        (stage / 'desktop-oauth.json').write_text(json.dumps({'installed': fields}), encoding='utf-8')

    snapshot(stage / 'demo-catalog.json', stage / 'demo-photos')
    print('모델과 시연 카탈로그 준비 완료')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('stage', type=Path)
    parser.add_argument('--oauth', type=Path)
    args = parser.parse_args()
    prepare(args.stage, args.oauth)
