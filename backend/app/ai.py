"""CLIP과 SigLIP으로 로컬에서 이미지·텍스트 유사도를 계산합니다."""
from functools import lru_cache
from hashlib import sha256
from io import BytesIO
import logging
from pathlib import Path
from tempfile import NamedTemporaryFile
from threading import Lock, RLock, Thread
from zipfile import BadZipFile
import numpy as np
from PIL import Image, ImageFilter, ImageOps
from .config import settings
from .images import InputError
from .food_preprocessing import restore_food_exposure
from .food_photo_gate import (FOOD_DETECTION_PROMPTS, INPUT_PROMPTS, PHOTO_REJECTION_MESSAGES,
                              photo_rejection, requires_original_view)
from .food_prototypes import add_prototype_scores, load_food_prototypes

lock=RLock()
logger = logging.getLogger(__name__)
reference_warmup_lock = Lock()

def encoder_classes(encoder):
    from transformers import CLIPModel, CLIPProcessor, SiglipModel, SiglipProcessor

    if encoder == 'siglip':
        return SiglipModel, SiglipProcessor, settings.ai_siglip_model
    return CLIPModel, CLIPProcessor, settings.ai_model


def load_encoder_model(encoder, model_class, model_id, **options):
    if encoder == 'clip' and model_id == 'openai/clip-vit-base-patch32':
        from huggingface_hub import hf_hub_download

        # 공개 기본 설정과 변환된 가중치를 각각 캐시에서 찾습니다.
        # 가중치 리비전을 고정해 오프라인 분석에서 온라인 변환 조회가 발생하지 않게 합니다.
        config = model_class.config_class.from_pretrained(model_id, **options)
        weights = hf_hub_download(
            model_id, 'model.safetensors', revision='c237dc49a33fc61debc9276459120b7eac67e7ef', **options,
        )
        return model_class.from_pretrained(
            Path(weights).parent, config=config, use_safetensors=True, local_files_only=True,
        )
    return model_class.from_pretrained(model_id, use_safetensors=True, **options)


def load_processor(encoder, processor_class, model_id, **options):
    if encoder == 'siglip':
        from transformers import AutoImageProcessor, AutoTokenizer

        # Windows의 한글 캐시 경로에서도 SentencePiece를 복제하지 않고 구성합니다.
        return processor_class(
            image_processor=AutoImageProcessor.from_pretrained(model_id, use_fast=False, **options),
            tokenizer=AutoTokenizer.from_pretrained(model_id, use_fast=False, **options),
        )
    return processor_class.from_pretrained(model_id, **options)


@lru_cache(maxsize=2)
def model_pair(encoder):
    if not settings.ai_enabled: raise InputError(503,'MODEL_UNAVAILABLE','사진 분석 모델을 준비 중입니다.')
    try:
        import torch
        torch.set_num_threads(4)
        model_class, processor_class, model_id = encoder_classes(encoder)
        model = load_encoder_model(encoder, model_class, model_id, cache_dir=settings.ai_cache_dir,
                                   local_files_only=True).eval()
        processor = load_processor(encoder, processor_class, model_id, cache_dir=settings.ai_cache_dir,
                                   local_files_only=True)
        return model,processor
    except Exception as error:
        logger.warning('analysis_model_unavailable encoder=%s error=%s detail=%s',
                       encoder, type(error).__name__, error, exc_info=True)
        raise InputError(503,'MODEL_UNAVAILABLE','로컬 AI 모델을 준비 중입니다. 모델 다운로드 상태를 확인하세요.') from None

def normalized(tensor):
    if hasattr(tensor,'pooler_output'): tensor=tensor.pooler_output
    return (tensor/tensor.norm(dim=-1,keepdim=True).clamp_min(1e-12)).detach().cpu().numpy()

@lru_cache(maxsize=16)
def text_vectors(labels: tuple[str,...], encoder='clip'):
    import torch
    batches = []
    with lock,torch.inference_mode():
        model,processor=model_pair(encoder)
    for start in range(0, len(labels), 32):
        with lock,torch.inference_mode():
            values = processor(text=list(labels[start:start+32]), return_tensors='pt',
                               padding='max_length' if encoder=='siglip' else True, truncation=True,
                               max_length=model.config.text_config.max_position_embeddings)
            batches.append(normalized(model.get_text_features(**values)))
    return np.concatenate(batches)

def image_vector(raw: bytes, encoder='clip'):
    import torch
    with lock,torch.inference_mode():
        model,processor=model_pair(encoder)
        with Image.open(BytesIO(raw)) as image:
            return normalized(model.get_image_features(**processor(images=image.convert('RGB'),return_tensors='pt')))[0]


def prepare_food_photo(raw: bytes) -> Image.Image:
    """검색 입력의 방향과 어두운 노출을 보정하고 화면 비율을 유지합니다."""
    with Image.open(BytesIO(raw)) as source:
        photo = ImageOps.exif_transpose(source).convert('RGB')
    photo.thumbnail((768, 768), Image.Resampling.LANCZOS)
    luminance = np.asarray(photo.convert('L'))
    if np.percentile(luminance, 85) < 130:
        # 검은 영역은 유지하면서 어두운 중간 밝기를 완만하게 끌어올립니다.
        table = [round(255 * (value / 255) ** .72) for value in range(256)]
        photo = photo.point(table * 3)
    # 모델에 정사각형으로 들어갈 때 음식과 그릇이 가로세로로 늘어나는 것을 막습니다.
    side = max(photo.size)
    return ImageOps.pad(photo, (side, side), color=(109, 109, 109))


def food_vectors(raws, encoder, *, preprocess=True):
    if preprocess:
        photos = [prepare_food_photo(raw) for raw in raws]
    else:
        photos = []
        for raw in raws:
            with Image.open(BytesIO(raw)) as image:
                photos.append(image.convert('RGB'))
    return embed_food_images(photos, encoder)


def embed_food_images(photos, encoder):
    import torch
    with lock, torch.inference_mode():
        model, processor = model_pair(encoder)
        pixels = processor(images=photos, return_tensors='pt')
        return normalized(model.get_image_features(**pixels))


@lru_cache(maxsize=256)
def file_vector(path: str, encoder='clip'): return image_vector(Path(path).read_bytes(), encoder)


def photo_index_signature(entries, encoder, preprocess):
    model_id = settings.ai_siglip_model if encoder == 'siglip' else settings.ai_model
    return sha256(repr(('food-photo-v1', model_id, entries, preprocess)).encode('utf-8')).hexdigest()


def ready_photo_index(entries, encoder, preprocess):
    signature = photo_index_signature(entries, encoder, preprocess)
    return read_vector_index('food-photo-index.npz', signature, len(entries))


def read_vector_index(filename, signature, expected_count):
    cache = Path(settings.ai_cache_dir) / filename
    try:
        with np.load(cache, allow_pickle=False) as saved:
            vectors = saved['vectors']
            if saved['signature'].item() == signature and vectors.ndim == 2 and len(vectors) == expected_count:
                return vectors
    except (OSError, ValueError, KeyError, EOFError, BadZipFile):
        return None
    return None


@lru_cache(maxsize=2)
def food_photo_index(entries, encoder, preprocess):
    """음식별 대표 사진을 모델에 일괄 입력하고 이후 검색에서 재사용합니다."""
    cached = ready_photo_index(entries, encoder, preprocess)
    if cached is not None:
        return cached
    signature = photo_index_signature(entries, encoder, preprocess)
    batches = []
    for start in range(0, len(entries), 8):
        chunk = entries[start:start + 8]
        batches.append(food_vectors([Path(path).read_bytes() for _, path, _ in chunk], encoder, preprocess=preprocess))
    vectors = np.concatenate(batches)
    save_vector_index('food-photo-index.npz', signature, vectors)
    return vectors


def save_vector_index(filename, signature, vectors):
    cache = Path(settings.ai_cache_dir) / filename
    try:
        cache.parent.mkdir(parents=True, exist_ok=True)
        # 사진 목록이 바뀐 경우에도 같은 이름의 새 벡터를 부분 기록한 상태로 읽지 않습니다.
        with NamedTemporaryFile(dir=cache.parent, delete=False) as stream:
            temp = Path(stream.name)
            np.savez(stream, vectors=vectors, signature=signature)
        try:
            temp.replace(cache)
        finally:
            temp.unlink(missing_ok=True)
    except OSError:
        pass


def catalog_food_labels(foods):
    return tuple(f'A photo of Korean {food.name_en}. {food.description_en}' for food in foods)


def label_index_signature(labels, encoder):
    model_id = settings.ai_siglip_model if encoder == 'siglip' else settings.ai_model
    return sha256(repr(('food-label-v1', model_id, labels)).encode('utf-8')).hexdigest()


def ready_label_index(labels, encoder):
    return read_vector_index('food-label-index.npz', label_index_signature(labels, encoder), len(labels))


@lru_cache(maxsize=2)
def catalog_label_vectors(labels, encoder):
    cached = ready_label_index(labels, encoder)
    if cached is not None:
        return cached
    vectors = text_vectors(labels, encoder)
    save_vector_index('food-label-index.npz', label_index_signature(labels, encoder), vectors)
    return vectors


def warm_photo_index(entries, labels, encoder):
    """첫 검색 응답과 별도로 음식 설명과 대표 사진의 벡터를 생성합니다."""
    if not reference_warmup_lock.acquire(blocking=False):
        return

    def build():
        try:
            catalog_label_vectors(labels, encoder)
            food_photo_index(entries, encoder, True)
        except Exception as error:
            logger.warning('food_photo_index_unavailable type=%s', type(error).__name__)
        finally:
            reference_warmup_lock.release()

    try:
        Thread(target=build, name='food-photo-index', daemon=True).start()
    except RuntimeError as error:
        reference_warmup_lock.release()
        logger.warning('food_photo_index_thread_unavailable type=%s', type(error).__name__)


def food_photo_entries(foods, photos):
    paths = {}
    visible_ids = {food.food_id for food in foods}
    folder = Path(settings.storage_dir) / 'public'
    # 음식마다 한 장으로 시작해 사진이 많은 음식에 유리하게 가중되지 않도록 합니다.
    for photo in sorted(photos, key=lambda p: (p.split_type != 'display', p.image_id)):
        if photo.food_id not in visible_ids or photo.split_type not in ('reference', 'display') or photo.food_id in paths:
            continue
        path = folder / photo.storage_key
        if path.is_file():
            paths[photo.food_id] = (str(path), path.stat().st_mtime_ns)
    return tuple((food_id, *paths[food_id]) for food_id in sorted(paths))


def food_photo_scores(foods, entries, labels, vector, encoder, *, preprocess=True):
    scores = catalog_label_vectors(labels, encoder) @ vector
    if not entries:
        return scores
    with lock:
        similarities = food_photo_index(entries, encoder, preprocess) @ vector
    by_food = dict(zip((food_id for food_id, _, _ in entries), similarities))
    # 두 비교 방식은 유사도 범위가 달라 각 분포를 표준화한 뒤 결합합니다.
    text_z = (scores - scores.mean()) / max(float(scores.std()), 1e-6)
    photo_mean, photo_std = similarities.mean(), max(float(similarities.std()), 1e-6)
    photo_z = np.array([(by_food.get(f.food_id, photo_mean) - photo_mean) / photo_std for f in foods])
    combined = .35 * text_z + .65 * photo_z
    return np.tanh(combined / 3)


@lru_cache(maxsize=2)
def load_food_classifier(path: str):
    """학습에 사용한 SigLIP과 검증 체크포인트를 추론 서버에서 복원합니다."""
    import torch
    from transformers import SiglipModel

    try:
        saved = torch.load(path, map_location='cpu', weights_only=True)
        vision = SiglipModel.from_pretrained(
            saved['base_model'], cache_dir=settings.ai_cache_dir, local_files_only=True, use_safetensors=True,
        ).vision_model
        labels = tuple((item['food_id'], item['name_ko']) for item in saved['labels'])
        head = torch.nn.Linear(vision.config.hidden_size, len(labels))
        state = saved['state_dict']
        head.load_state_dict({name.removeprefix('head.'): tensor for name,tensor in state.items() if name.startswith('head.')})
        tuned = vision.load_state_dict({name.removeprefix('vision.'): tensor for name,tensor in state.items() if name.startswith('vision.')}, strict=False)
        if tuned.unexpected_keys:
            raise ValueError('체크포인트의 인코더 구조가 일치하지 않습니다.')
        return vision.eval(), head.eval(), labels
    except Exception as error:
        logger.error('food_classifier_unavailable type=%s', type(error).__name__)
        return None


def add_classifier_scores(foods, raw, scores, *, robust=None, restored=None):
    if not settings.food_classifier_path and robust is None:
        return scores
    import torch

    logits = np.arctanh(np.clip(scores, -.999, .999))
    with lock, torch.inference_mode():
        primary = load_food_classifier(settings.food_classifier_path) if settings.food_classifier_path else None
        if primary is None and robust is None:
            return scores
        with Image.open(BytesIO(raw)) as source:
            photo = ImageOps.exif_transpose(source).convert('RGB')
        def input_pixels(source):
            source.thumbnail((512, 512))
            padded = ImageOps.pad(source, (224, 224), method=Image.Resampling.BICUBIC, color=(109, 109, 109))
            return torch.from_numpy(np.array(padded)).permute(2, 0, 1).float().mul_(2 / 255).sub_(1)

        pixels = input_pixels(photo).unsqueeze(0)
        classifiers = (
            (primary, settings.food_classifier_primary_weight),
            (robust, settings.food_classifier_robust_weight),
        ) if robust is not None else ((primary, .85),)
        for classifier, weight in classifiers:
            if classifier is None or not weight:
                continue
            vision, head, labels = classifier
            mix = settings.food_classifier_exposure_mix if classifier is robust and restored is not None else 0
            batch = pixels
            if mix:
                corrected_pixels = input_pixels(restored).unsqueeze(0)
                batch = corrected_pixels if mix == 1 else torch.cat((pixels, corrected_pixels))
            probabilities = head(vision(pixel_values=batch).pooler_output).softmax(dim=1)
            evidence = probabilities.pow(settings.food_classifier_probability_power).numpy()
            blended = (1 - mix) * evidence[0] + mix * evidence[1] if 0 < mix < 1 else evidence[0]
            # 학습 대상에 없는 음식에는 분류기 가중치를 더하지 않습니다.
            by_label = dict(zip(labels, blended))
            logits += weight * np.array([by_label.get((f.food_id, f.name_ko), 0) for f in foods])
    return np.tanh(logits)


def validate_photo_input(raw, encoder, prepared_vector=None):
    """음식 후보 검색에 앞서 빈 식기나 포장만 담긴 장면을 검사합니다."""
    if prepared_vector is None:
        prepared_vector = food_vectors([raw], encoder)[0]
    input_vectors = text_vectors(INPUT_PROMPTS, encoder)
    prepared_scores = input_vectors @ prepared_vector
    if not requires_original_view(prepared_scores):
        return None

    original_vector = food_vectors([raw], encoder, preprocess=False)[0]
    reason = photo_rejection(prepared_scores, input_vectors @ original_vector)
    if reason:
        raise InputError(422, reason, PHOTO_REJECTION_MESSAGES[reason]['ko'])
    return original_vector


def score_foods(foods, photos, raw=None, description=''):
    if not foods: raise InputError(422,'NO_FOOD_DATA','음식 기준 데이터를 먼저 등록해 주세요.')
    labels = catalog_food_labels(foods)
    text_scores=None; image_scores=None
    if raw:
        encoder=settings.ai_photo_encoder
        vector=food_vectors([raw], encoder)[0]
        raw_vector = validate_photo_input(raw, encoder, vector)
        gate_vectors = text_vectors(FOOD_DETECTION_PROMPTS, encoder)
        gate = gate_vectors @ vector
        if gate[0] < gate[1]:
            # 음식 일부가 잘린 사진은 여백을 더했을 때 감지에 실패할 수 있습니다.
            if raw_vector is None:
                raw_vector = food_vectors([raw], encoder, preprocess=False)[0]
            gate = gate_vectors @ raw_vector
            if gate[0] < gate[1]:
                raise InputError(422, 'FOOD_NOT_DETECTED', '음식이 잘 보이는 사진으로 다시 시도해 주세요.')
            vector = raw_vector
        robust = None
        if encoder == 'siglip' and settings.food_classifier_path and settings.food_classifier_robust_path:
            if load_food_classifier(settings.food_classifier_path) is not None:
                robust = load_food_classifier(settings.food_classifier_robust_path)
        if robust is not None:
            # 순위 검증에서 도감 기준 벡터는 유지하고 촬영 원본과 두 분류기를 조합했습니다.
            vector = raw_vector if raw_vector is not None else food_vectors([raw], encoder, preprocess=False)[0]
        entries = food_photo_entries(foods, photos)
        restored = corrected_vector = prototype_index = None
        exposure_mix = settings.food_photo_exposure_mix
        prototype_mix = settings.food_prototype_exposure_mix
        prototype_weight = settings.food_prototype_weight
        if encoder == 'siglip' and settings.food_prototypes_path and prototype_weight:
            prototype_index = load_food_prototypes(settings.food_prototypes_path, settings.ai_siglip_model, len(vector))
        daylight_factor = settings.food_prototype_daylight_factor
        visible_labels = {(food.food_id, food.name_ko) for food in foods}
        use_prototypes_first = (
            not entries and prototype_index is not None and daylight_factor > 0
            and len(visible_labels.intersection(prototype_index.labels)) >= min(3, len(foods))
        )
        if use_prototypes_first:
            # 기준 사진 벡터가 없을 때 검증된 학습 벡터와 분류기로 후보를 바로 계산합니다.
            image_scores = np.zeros(len(foods), dtype=np.float64)
        else:
            image_scores = food_photo_scores(foods, entries, labels, vector, encoder)
        needs_restoration = (robust is not None and (exposure_mix or settings.food_classifier_exposure_mix)) or (
            prototype_index is not None and (prototype_mix or daylight_factor < 1)
        )
        if needs_restoration:
            with Image.open(BytesIO(raw)) as source:
                photo = ImageOps.exif_transpose(source).convert('RGB')
            corrected = restore_food_exposure(photo)
            if corrected is not photo:
                restored = corrected
                if (exposure_mix and not use_prototypes_first) or (prototype_index is not None and prototype_mix):
                    corrected_vector = embed_food_images([restored], encoder)[0]
                if robust is not None and exposure_mix and not use_prototypes_first:
                    corrected_scores = food_photo_scores(foods, entries, labels, corrected_vector, encoder)
                    baseline = np.arctanh(np.clip(image_scores, -.999, .999))
                    alternate = np.arctanh(np.clip(corrected_scores, -.999, .999))
                    image_scores = np.tanh(baseline + exposure_mix * (alternate - baseline))
        image_scores = add_classifier_scores(foods, raw, image_scores, robust=robust, restored=restored)
        reference_scale = daylight_factor if restored is None else 1
        if prototype_index is not None and reference_scale:
            image_scores = add_prototype_scores(
                foods, image_scores, prototype_index, vector, prototype_weight * reference_scale,
                corrected_vector if prototype_mix else None, prototype_mix,
                settings.food_prototype_margin_scale,
            )
    if description:
        text_scores = text_vectors(labels) @ text_vectors((description,))[0]
    def scaled(value): return float(np.clip((value+1)*50,0,100))
    candidates=[]
    for i,f in enumerate(foods):
        im=scaled(image_scores[i]) if image_scores is not None else None
        tx=scaled(text_scores[i]) if text_scores is not None else None
        score=.7*im+.3*tx if im is not None and tx is not None else im if im is not None else tx
        candidates.append((score, {'food_id':f.food_id,'name_ko':f.name_ko,'name_en':f.name_en,'category':f.category,'spicy':None if f.spice_level is None else f.spice_level>=2,'image_score':round(im,2) if im is not None else None,'text_score':round(tx,2) if tx is not None else None,'score':round(score,2)}))
    return candidates


def top_foods(scored_foods):
    return [item for _, item in sorted(scored_foods, key=lambda row: (-row[0], row[1]['food_id']))[:3]]


def rank_foods(foods, photos, raw=None, description='', *, description_matches=None):
    scored = score_foods(foods, photos, raw, description)
    if not description_matches:
        return top_foods(scored)

    strongest_evidence = max(evidence for _, evidence in description_matches.values())
    ranked = []
    for score, food in scored:
        exact_name, evidence = description_matches[food['food_id']]
        # 정확한 음식명은 재료와 모델 유사도보다 먼저 반영합니다.
        if exact_name:
            score = 90 + 0.1 * score
        elif strongest_evidence:
            score = 0.35 * score + 52 * evidence / strongest_evidence
        else:
            score *= 0.88
        ranked.append((score, {**food, 'score': round(score, 2)}))
    return top_foods(ranked)

def challenge_score(raw: bytes, reference: bytes):
    encoder = settings.ai_challenge_encoder
    embedding=float(image_vector(raw, encoder) @ image_vector(reference, encoder))
    a=Image.open(BytesIO(raw)).convert('RGB').resize((64,64))
    b=Image.open(BytesIO(reference)).convert('RGB').resize((64,64))
    aa=np.asarray(a,dtype=float)/255; bb=np.asarray(b,dtype=float)/255
    hist_a=np.concatenate([np.histogram(aa[:,:,i],bins=16,range=(0,1),density=False)[0] for i in range(3)]).astype(float); hist_a/=hist_a.sum()
    hist_b=np.concatenate([np.histogram(bb[:,:,i],bins=16,range=(0,1),density=False)[0] for i in range(3)]).astype(float); hist_b/=hist_b.sum()
    edge_a=np.asarray(a.convert('L').filter(ImageFilter.FIND_EDGES),dtype=float)
    edge_b=np.asarray(b.convert('L').filter(ImageFilter.FIND_EDGES),dtype=float)
    shape=1-np.abs(edge_a-edge_b).mean()/255
    composition=1-np.abs(np.asarray(a.resize((4,4)),dtype=float)-np.asarray(b.resize((4,4)),dtype=float)).mean()/255
    subs={'food':round(max(0,embedding)*100,1),'shape':round(shape*100,1),'color':round(np.minimum(hist_a,hist_b).sum()*100,1),'composition':round(composition*100,1),'plating':round((1-np.abs(aa[16:48,16:48]-bb[16:48,16:48]).mean())*100,1)}
    total=sum(subs[k]*weight for k,weight in {'food':.4,'shape':.2,'color':.15,'composition':.15,'plating':.1}.items())
    return subs,round(min(100,max(0,total)),1)
