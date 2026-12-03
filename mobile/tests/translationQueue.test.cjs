// 일시 오류·영구 오류·중복 요청·화면 종료를 서버 없이 재현합니다.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const exportsForTest={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src/translationQueue.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:exportsForTest,setTimeout,Map,Set,Promise,Error});
const {TranslationQueue}=exportsForTest;
const task={base:'http://test',locale:'ja',text:'Cook for 15 minutes.'};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('일시 오류를 재시도하고 같은 문구의 중복 호출을 막는다',async()=>{
 let calls=0;const values=[];
 const q=new TranslationQueue(async()=>{if(++calls<3)throw {code:'TRANSLATION_BUSY'};return '15分煮ます。';},(k,t)=>values.push(t),()=>{},async()=>{});
 q.enqueue('a',task);q.enqueue('a',task);await tick();q.enqueue('a',task);await tick();
 assert.equal(calls,3);assert.deepEqual(values,['15分煮ます。']);
});
test('실패한 문구가 뒤의 번역을 막지 않고 수동 재시도된다',async()=>{
 let recovered=false;const values=[];
 const q=new TranslationQueue(async item=>{if(item.text==='bad'&&!recovered)throw {code:'VALIDATION_ERROR'};return '번역';},key=>values.push(key),()=>{},async()=>{});
 q.enqueue('bad',{...task,text:'bad'});q.enqueue('good',task);await tick();assert.deepEqual(values,['good']);
 recovered=true;q.retry();await tick();assert.deepEqual(values,['good','bad']);
});
test('폐기 이후 응답으로 화면 상태를 갱신하지 않는다',async()=>{
 let finish;const values=[];
 const q=new TranslationQueue(()=>new Promise(resolve=>finish=resolve),(k,t)=>values.push(t),()=>{});
 q.enqueue('a',task);q.dispose();finish('번역');await tick();assert.deepEqual(values,[]);
});
test('언어 전환 시 이전 언어의 대기 문구를 버리고 새 언어를 처리한다',async()=>{
 let finish;const calls=[];
 const q=new TranslationQueue(item=>{calls.push(item.text);return item.text==='active'?new Promise(resolve=>finish=resolve):Promise.resolve('번역');},()=>{},()=>{},async()=>{});
 q.focus(task.base,'ja');q.enqueue('active',{...task,text:'active'});q.enqueue('old',{...task,text:'old'});
 q.focus(task.base,'vi');q.enqueue('new',{...task,locale:'vi',text:'new'});finish('번역');await tick();
 assert.deepEqual(calls,['active','new']);
});
