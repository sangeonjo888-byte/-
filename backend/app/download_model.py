"""공개 CLIP·SigLIP 모델을 내려받아 로컬 추론에 사용할 캐시를 준비합니다."""
import argparse

from .ai import encoder_classes, load_encoder_model, load_processor
from .config import settings

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--encoder', choices=('clip', 'siglip', 'all'), default='all')
    args = parser.parse_args()
    for encoder in ('clip', 'siglip') if args.encoder == 'all' else (args.encoder,):
        model, processor, model_id = encoder_classes(encoder)
        load_processor(encoder, processor, model_id, cache_dir=settings.ai_cache_dir)
        load_encoder_model(encoder, model, model_id, cache_dir=settings.ai_cache_dir)
        print(f'{encoder.upper()} 모델 캐시 준비 완료: {model_id}')
