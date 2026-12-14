/*
    리액트 컴포넌트 - 리액트로 만들어진 앱을 이루는 최소 단위

    1. .jsx파일 생성 후 컴포넌트 함수 선언하기
     - 함수명은 파일명과 동일하게 유지 (권장)
     - 함수명, 파일명은 항상 대문자로 시작

    2. return문을 가지고 있어야 하며 반드시 HTML 요소를 돌려줘야 한다.
     - 없으면 빈 태그라도 돌려줘야 함

    3. export default를 통해서 해당 컴포넌트를 외부로 수출한다


    정리.
     - 컴포넌트란 React로 만들어진 앱을 이루는 최소단위
     - 반복되는 태그를 하나로 묶어서 컴포넌트로 만든다

    프로퍼티 (props, proerty)
     - 상위 컴포넌트에서 하위 컴포넌트에 값을 전달할 때 사용
     - 상위 컴포넌트
     <하위컴포넌트 이름 속성 = "값" />
     값이 단순 문자열인 경우 = "값"
     값이 다른 자료형인 경우 = {값}

     - 하위 컴포넌트
      함수의 매개변수 Object(객체) 형태로 값을 전달 받는다
      const 컴포넌트 이름  = (props) => {
        props.속성명 -> 사용
    }
*/
import React from "react";
import Team from "./Team";

const Drink = (props) =>{

    console.log(props);

    return(
        <>
            <div style={{border : "1px solid black",
                padding : "2",
                margin : "2%"
            }}>
                <h1>{Team.props}</h1>

            
            </div>
        </>
    );
}

export default Drink