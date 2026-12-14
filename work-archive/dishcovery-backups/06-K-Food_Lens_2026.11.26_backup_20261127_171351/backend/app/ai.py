"""CLIP과 SigLIP으로 로컬에서 이미지·텍스트 유사도를 계산합니다."""
from functools import lru_cache
from io import BytesIO
from pathlib import Path
from threading import RLock
import numpy as np
from PIL import Image, ImageFilter
from .config import settings
from .images import InputError

lock=RLock()

def encoder_classes(encoder):
    from transformers import CLIPModel, CLIPProcessor, SiglipModel, SiglipProcessor

    if encoder == 'siglip':
        return SiglipModel, SiglipProcessor, settings.ai_siglip_model
    return CLIPModel, CLIPProcessor, settings.ai_model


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
        model = model_class.from_pretrained(model_id, cache_dir=settings.ai_cache_dir, local_files_only=True,
                                           use_safetensors=True).eval()
        processor = load_processor(encoder, processor_class, model_id, cache_dir=settings.ai_cache_dir,
                                   local_files_only=True)
        return model,processor
    except Exception:
        raise InputError(503,'MODEL_UNAVAILABLE','로컬 AI 모델을 준비 중입니다. 모델 다운로드 상태를 확인하세요.') from None

def normalized(tensor):
    if hasattr(tensor,'pooler_output'): tensor=tensor.pooler_output
    return (tensor/tensor.norm(dim=-1,keepdim=True).clamp_min(1e-12)).detach().cpu().numpy()

@lru_cache(maxsize=16)
def text_vectors(labels: tuple[str,...], encoder='clip'):
    import torch
    with lock,torch.inference_mode():
        model,processor=model_pair(encoder)
        batches = []
        for start in range(0, len(labels), 32):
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

@lru_cache(maxsize=256)
def file_vector(path: str, encoder='clip'): return image_vector(Path(path).read_bytes(), encoder)

def rank_foods(foods, photos, raw=None, description=''):
    if not foods: raise InputError(422,'NO_FOOD_DATA','음식 기준 데이터를 먼저 등록해 주세요.')
    labels=tuple(f'A photo of Korean {f.name_en}. {f.description_en}' for f in foods)
    text_scores=None; image_scores=None
    if description: text_scores=text_vectors(labels) @ text_vectors((description,))[0]
    if raw:
        encoder=settings.ai_photo_encoder
        vector=image_vector(raw, encoder)
        gate=text_vectors(('A photograph of food on a plate or bowl.','A photograph of a person, animal, building or object, not food.'), encoder) @ vector
        if gate[0] < gate[1]: raise InputError(422,'FOOD_NOT_DETECTED','음식이 잘 보이는 사진으로 다시 시도해 주세요.')
        image_scores=text_vectors(labels, encoder) @ vector
        # 기준 사진이 있으면 텍스트 기반 점수와 결합합니다. 독립 시험 데이터로 검증하기 전에는 정확도를 보장하지 않습니다.
        for i,food in enumerate(foods):
            relevant=[p for p in photos if p.food_id==food.food_id and p.split_type=='reference']
            values=[float(file_vector(str(Path(settings.storage_dir)/'public'/p.storage_key), encoder) @ vector) for p in relevant if (Path(settings.storage_dir)/'public'/p.storage_key).is_file()]
            if values: image_scores[i]=.5*image_scores[i]+.5*max(values)
    def scaled(value): return float(np.clip((value+1)*50,0,100))
    candidates=[]
    for i,f in enumerate(foods):
        im=scaled(image_scores[i]) if image_scores is not None else None
        tx=scaled(text_scores[i]) if text_scores is not None else None
        score=.7*im+.3*tx if im is not None and tx is not None else im if im is not None else tx
        candidates.append({'food_id':f.food_id,'name_ko':f.name_ko,'name_en':f.name_en,'category':f.category,'spicy':None if f.spice_level is None else f.spice_level>=2,'image_score':round(im,2) if im is not None else None,'text_score':round(tx,2) if tx is not None else None,'score':round(score,2)})
    return sorted(candidates,key=lambda c:(-c['score'],c['food_id']))[:3]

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
