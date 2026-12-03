// 여러 열을 가로지르는 OCR 영역이 번역 상자 크기를 키우는 회귀를 검사합니다.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');
const exportsObject={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src/menuOverlay.ts'),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText,{exports:exportsObject});

test('한 개의 큰 OCR 상자는 일반 메뉴 크기로 제한하고 옆 열을 침범하지 않는다',()=>{
  const input=[[.1,.1,.1,.04],[.4,.1,.11,.04],[.1,.2,.1,.04],[.4,.2,.1,.04],[.1,.3,.6,.09],[.4,.3,.1,.04]];
  const result=exportsObject.menuOverlay(input);
  const large=result.boxes[4];
  assert.ok(large[2]<=.141);
  assert.ok(large[3]<=.0481);
  assert.ok(large[0]+large[2]<result.boxes[5][0]);
  assert.equal(result.textHeight,.04);
  assert.equal(large[0],input[4][0]);
  assert.equal(input[4][2],.6);
});

test('가까운 이웃 메뉴와 겹치지 않고 위치가 없는 항목은 유지한다',()=>{
  const result=exportsObject.menuOverlay([[.1,.1,.2,.04],[.25,.1,.2,.04],null]);
  assert.ok(result.boxes[0][0]+result.boxes[0][2]<.25);
  assert.equal(result.boxes[2],null);
  assert.equal(exportsObject.menuOverlay([]).boxes.length,0);
});
