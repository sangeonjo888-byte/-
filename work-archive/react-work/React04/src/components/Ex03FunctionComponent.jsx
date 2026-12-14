import React from 'react'
import { useState } from 'react'
import { useEffect } from 'react'


const Ex03FunctionComponent = () => {

  const [num, setNum] = useState(0);

  /*
    
    함수형 컴포넌트에서는 생성자를 만들 수 없다 (생서자는 클래스에서만 사용)
    그대신 함수 바로 아래에 작성하는 것으로 생성자 안의 기능을 대체할 수 있다.

  */
  console.log("1.생성자 호출");

  // 3. mount
  useEffect(()=>{
    console.log("3. mount 호출");
  },[num]);

  // 4.update
  useEffect( () => {
    console.log("4.update 호출");
  },[num]);

  // 5. unmount();
  useEffect(()=> {
    return ()=>{
      console.log("5.unmount 호출");
    }
  },[num]);


  return (
    <div>
      { console.log("2.render 호출")}
      <br />
      {num}
      <button onClick={()=>{setNum(num +1);}}>올리기</button>
    </div>
  )
}

export default Ex03FunctionComponent