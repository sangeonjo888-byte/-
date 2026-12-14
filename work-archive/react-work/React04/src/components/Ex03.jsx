import React from 'react'
import { useState } from 'react'
import Ex03FunctionComponent from './Ex03FunctionComponent';

const Ex03 = () => {

    const [isShow, setIsShow] = useState(true);

    return (
        <div>


            {/* <h1>React 생명주기 (클래스형 컴포넌트)</h1>
            <button onClick={() => setIsShow(!isShow)}>클래스 컴포넌트</button>
            {isShow && <Ex03ClassComponet />} */}

            <hr />

            <h1>React 생명주기 (함수형 컴포넌트)</h1>
            <button onClick={() => setIsShow(!isShow)}>클래스 컴포넌트</button>
            {isShow && <Ex03FunctionComponent />}

        </div>
    )
}

export default Ex03