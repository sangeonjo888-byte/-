
// .jsx는 JavaScript와 HTML을 동시에 쓸 수 있는 파일
// - 가독성이 좋고, 작성이 쉽다.
function App() {
  // JavaScript 작성 부분
  const name = "박병관";
  const age = 20;
  const num = prompt("숫자를 입력하세요")
  
  return (
    // 요소
    // <div>같은 태그로 감싸는 이유 프레임 워크 기본 
    // 문법이기 때문에
    // <></>=>react 프레그 먼트 
    
    <>
      {/* 
      HTML을 작성하는 부분 : 두 개이상 요소 사용시 반드시 부모 태크로 감싸줘야 한다. <> -> React Fragment 태그로 부모로 감싸는 효과는 주지만 아무 영향을 주지 않는다
      */}
      <h1>Hello World!</h1>  
      <h2>즐거운 리엑트 시간!</h2>
      <h3>{name}님 환영합니다!</h3>
      <h4>{name}님은 {age > 19? "성인입니다":"미성년자입니다"}</h4>
      {/* 숫자를 입력 받아 입력 받은 수가 홀수인지 짝수인지 알려주세요 */}
      <h5>입력한 숫자 {num}은 {num%2==0? "짝수" : "홀수"}입니다.</h5>
    </>
  );
      
}
// 외부에서 App을 사용할 수 있게 수출
// Node의 module.exports = App과 같음
export default App

// 내가 작성한 코드
  // let num = prompt("숫자를 입력:")

  // let result;
  // if(num%2==1){
  //       result("홀수");
  // }else{
  //       result("짝수");
  // }
  //       <h5>입력한 숫자 {num}은 {result}입니다.</h5>