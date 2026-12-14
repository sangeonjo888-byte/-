"""번역 누락·수량 변경·실패 재시도·캐시 복구를 확인합니다."""
import pytest
from sqlalchemy.orm import Session
from app import localization as loc
from app.entities import ContentTranslation
from app.images import InputError
from test_workflows import environment

@pytest.mark.parametrize('language',['ko','ja','zh-CN','zh-TW','vi','th','id'])
def test_reviewed_recipe_preserves_quantities(language):
    source='Mix tomato juice and honey water in a 4:1 ratio.'
    target=loc.direct_translation(source,language)
    assert target and loc.valid_translation(source,target,language)
    assert not loc.valid_translation(source,target.replace('4:1','1:4'),language)

def test_rejects_source_copy_number_and_warning_loss():
    assert not loc.valid_translation('Favorite','Favorite','ja')
    assert not loc.valid_translation('Heat for 30 seconds.','30秒から60秒加熱します。','ja')
    assert not loc.valid_translation('Do not heat the unopened package.','包装を加熱します。','ja')
    assert loc.valid_translation('Do not heat the unopened package.','未開封の包装を加熱しないでください。','ja')
    assert not loc.valid_translation('Simmer for 5 minutes.','5分沸騰させます。','ja')
    assert loc.valid_translation('Simmer for 5 minutes.','5分弱火で煮ます。','ja')
    assert loc.valid_translation('Do not add the sauce before draining the water.','瀝水後才加入醬汁。','zh-TW')
    assert loc.valid_translation('Do not add the sauce before draining the water.','물을 버리기 전에 소스를 추가하지 마세요.','ko')

def test_bad_model_output_is_retried(monkeypatch):
    calls=[]
    def model(texts,language,deadline,**kwargs):
        calls.append(kwargs.get('correction',False))
        return ['Cook for 15 minutes.' if len(calls)==1 else '15分煮ます。']
    monkeypatch.setattr(loc,'model_request',model)
    assert loc.translate_batch(['Cook for 15 minutes.'],'ja')==['15分煮ます。']
    assert calls==[False,True]

def test_long_paragraph_split_preserves_text():
    source=('Cook with water for 10 minutes. '*80)+'\n\nServe warm.'
    pieces=loc.split_text(source)
    assert ''.join(text+separator for text,separator in pieces)==source
    assert max(len(text) for text,_ in pieces)<=900

def test_cache_and_partial_failure_recover(environment,monkeypatch):
    client,engine,_=environment
    first,second='Cook for 15 minutes.','Serve with rice.'
    calls=[]
    def translate(texts,language,**kwargs):
        calls.extend(texts)
        if texts==[second]:raise InputError(503,'TRANSLATION_UNAVAILABLE','재시도')
        return ['15分煮ます。']
    monkeypatch.setattr(loc,'translate_batch',translate)
    payload={'language':'ja','texts':[first,second]}
    assert client.post('/api/localization',json=payload).status_code==503
    with Session(engine) as db:assert db.get(ContentTranslation,(loc.cache_key(first),'ja')).translated_text=='15分煮ます。'
    monkeypatch.setattr(loc,'translate_batch',lambda texts,language,**kwargs:['ご飯と一緒に出します。'])
    response=client.post('/api/localization',json=payload)
    assert response.status_code==200,response.text
    assert response.json()['translations']==['15分煮ます。','ご飯と一緒に出します。']
    assert response.json()['cache_hits']==1
    with Session(engine) as db:
        db.get(ContentTranslation,(loc.cache_key(first),'ja')).translated_text=first;db.commit()
    monkeypatch.setattr(loc,'translate_batch',lambda texts,language,**kwargs:['15分煮ます。'])
    assert client.post('/api/localization',json={'language':'ja','texts':[first]}).json()['translations']==['15分煮ます。']

def test_input_bounds_and_reviewed_no_model(environment,monkeypatch):
    client,_,_=environment
    monkeypatch.setattr(loc,'translate_batch',lambda *args,**kwargs:pytest.fail('검토 문구에서 모델을 호출함'))
    assert client.post('/api/localization',json={'language':'vi','texts':['Do not heat the unopened package.']}).status_code==200
    for texts in [[''],['x'*6001],['x'*1100]*24]:
        assert client.post('/api/localization',json={'language':'ja','texts':texts}).status_code==422
