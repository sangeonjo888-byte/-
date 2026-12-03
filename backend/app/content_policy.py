"""서비스 게시 자료와 내부 참고 자료의 제공 범위를 구분합니다."""
from pathlib import PurePosixPath

def reviewed_rights(metadata):
    metadata=metadata or {}
    return metadata.get('publication_rights')=='confirmed' or metadata.get('publication_rights_confirmed') is True

def publishable_asset(metadata):
    # 참고용 표시는 이용 허락이나 해당 조합의 완성 사진 검수로 간주하지 않습니다.
    return (isinstance(metadata,dict) and reviewed_rights(metadata) and metadata.get('reuse_status') not in {'unconfirmed','blocked'}
            and all(str(metadata.get(key) or '').strip() for key in ['source_url','author','license','license_url']))

def safe_media_name(name):
    return isinstance(name,str) and '\\' not in name and len(PurePosixPath(name).parts)==1 and name not in {'','.','..'}

def ingredient_information(text,english,metadata):
    metadata=metadata or {};status=metadata.get('ingredients_status') or 'unconfirmed'
    reviewed=status in {'barcode_retailer_disclosure','manufacturer_disclosure','retailer_disclosure','manufacturer_product_match'}
    missing=not str(text or '').strip() or status=='missing'
    ko='원재료 정보는 실제 제품 포장 표시를 확인해 주세요.'
    en='Check the actual product package for ingredients and allergens.'
    # 자료가 없을 때 빈 화면이나 알레르기 없음으로 오해되지 않도록 안내합니다.
    return {'ingredients':ko if missing else text if reviewed else text+' '+ko,
            'ingredients_en':en if missing or not str(english or '').strip() else english if reviewed else english+' '+en,
            'ingredients_status':'missing' if missing else status,'ingredient_information_type':'package_reference' if reviewed else 'reference',
            'ingredients_notice':ko,'ingredients_notice_en':en,'allergen_assessment':'not_determined'}

def combination_information(data):
    data=data or {};review=data.get('content_review') or {}
    tested=review.get('cooking_tested') is True
    return {'content_type':'tested_recipe' if tested else 'preparation_idea','cooking_tested':tested,
            'content_notice':'' if tested else '제품 표시 조리법을 우선 확인하는 조합 아이디어입니다. 실제 조리 조건은 제품과 기기에 따라 달라집니다.',
            'content_notice_en':'' if tested else 'A preparation idea. Follow each product package; cooking conditions vary by product and appliance.'}
