"""실제 수집 데이터 없이 임시 이미지로 검수 도구의 오류 탐지를 확인합니다."""
from PIL import Image
from app.validate_dataset import validate_dataset

def entry(file='food.png',**changes):
    return {'file':file,'food_id':1,'split':'reference','source_group':'shoot-1','author':'직접 촬영자','license':'OWN',**changes}

def test_valid_and_duplicate_images(tmp_path):
    Image.new('RGB',(400,400),'orange').save(tmp_path/'food.png')
    assert validate_dataset([entry()],tmp_path,{1})['valid']
    result=validate_dataset([entry(),entry(split='test')],tmp_path,{1})
    assert not result['valid']
    assert any('동일한 이미지' in e for e in result['errors'])
    assert any('촬영 그룹' in e for e in result['errors'])

def test_invalid_paths_sources_and_labels(tmp_path):
    result=validate_dataset([entry(file='../outside.png',food_id=999,license='CC BY')],tmp_path,{1})
    assert not result['valid']
    assert len(result['errors'])==4
    (tmp_path/'food.png').write_bytes(b'not an image')
    assert not validate_dataset([entry()],tmp_path,{1})['valid']
    assert not validate_dataset([],tmp_path,{1})['valid']
