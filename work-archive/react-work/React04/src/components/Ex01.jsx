import React from 'react'
import Ex01Sub from './Ex01Sub'
import { useState } from 'react'



const Ex01 = () => {

    const [inputData, setInputData] = useState("");
    const [inputDataSub, setInputDataSub ] = useState("");

    const changeData = (e) => {
        console.log(e.target.value);
        setInputData(e.target.value);
    }

    const changeDataSub = (e) => {
        console.log(e.target.value);
        setInputDataSub(e.target.value);
    }

    return (
        <div>
            <h2>컴포넌트 간 양방향 데이터 전달 해보자</h2>
            <p>
                
                1. 상위(Ex01)에서 입력한 정보 : 
                <input type="text" onChange={changeData}/>
            </p>

            <Ex01Sub changeDataSub = {changeDataSub} inputData={inputData}/>

            <p>

                2. 하위(Ex01Sub)에서 입력한 정보 상위(Ex01)에서 출력하기 :
                {inputDataSub} 
            </p>
    </div>
  )
}

export default Ex01