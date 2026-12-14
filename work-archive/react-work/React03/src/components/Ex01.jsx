/*
  React Event
   : react에서 이벤트를 등록할 때는 'on이벤트명'을 사용
   
  1.onClick : camelCase로 작성 (onClick 소문자 사용 X)
  2.{}를 사용 (""를 사용하지 않는다)
  3.{}안에 함수 이름만 작성 (함수 실행을 윙한 소괄호 사용 X)
  4.{() => {}} 형태로 사용 가능(익명 함수)
  5. HTML 요소에만 이벤트 설정이 가능

  useState
   : component 내부에서 변경 가능한 데이터, 데이터 변경되면
    화면(UI)이 같이 변경된다.
  1. useState import하기
    import {useState} from "react";

  2. state 변수 선언하기
    const [state명, setState명] = useState(초기값)

  3. state 변수 값 변경
    setState명 함수를 사용


*/

// state 변수를 사용하기 위한 useState 임포트
import { useState } from "react";

function App() {

 
  
  return (
    <div>
      <p>{num}</p>
      <button onClick={increase}>올리기</button>
      <button onClick={decrease}>내리기</button>

      <hr />

      <input onChange={inputData} type="text"/>
      <p >
        {value}</p>

    </div>
  )
}

export default App
