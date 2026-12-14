// 실제 서버 없이 통신 실패와 세션 갱신 경합을 재현합니다.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');
const source=fs.readFileSync(path.join(__dirname,'../src/api.ts'),'utf8');
function setup(fetch,os='web',storage={}){
  const exports={};
  const context={exports,require:name=>name==='react-native'?{Platform:{OS:os}}:storage,process,fetch,AbortController,FormData,setTimeout,clearTimeout};
  vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,context);
  return exports;
}
const reply=(code,data)=>({status:code,ok:code<400,json:async()=>data,headers:new Headers()});
const tokens={access_token:'access-old',refresh_token:'refresh-old'};
test('서버 연결 실패 시 저장된 토큰을 유지한다',async()=>{
  const api=setup(async()=>{throw new Error('offline');});
  await api.storeTokens('base',tokens);
  assert.equal(await api.restoreSession('base'),null);
  assert.equal(api.accessToken('base'),'access-old');
});
test('일시적 갱신 실패와 세션 만료를 구분한다',async()=>{
  for(const failure of [503,401]){
    const api=setup(async url=>url.endsWith('/refresh')?reply(failure,{error_code:failure===401?'SESSION_EXPIRED':'INTERNAL_ERROR'}):reply(401,{error_code:'SESSION_EXPIRED'}));
    await api.storeTokens('base',tokens);
    await assert.rejects(api.authRequest('base','/protected'));
    assert.equal(api.accessToken('base'),failure===503?'access-old':undefined);
  }
});
test('로그아웃 이후 도착한 갱신 응답은 계정을 복원하지 않는다',async()=>{
  let finish,started;
  const waiting=new Promise(resolve=>started=resolve);
  const api=setup(async url=>{if(url.endsWith('/refresh')){started();return new Promise(resolve=>finish=resolve);}return reply(401,{error_code:'SESSION_EXPIRED'});});
  await api.storeTokens('base',tokens);
  const request=api.authRequest('base','/protected');
  await waiting;await api.clearSession('base');finish(reply(200,{access_token:'new',refresh_token:'new-refresh'}));
  await assert.rejects(request);assert.equal(api.accessToken('base'),undefined);
});
test('손상된 저장 데이터는 예외 없이 제거한다',async()=>{
  let deleted=false;
  const api=setup(async()=>{throw new Error('should not fetch');},'android',{getItemAsync:async()=>'{invalid',deleteItemAsync:async()=>{deleted=true;}});
  assert.equal(await api.restoreSession('base'),null);assert.equal(deleted,true);
});
