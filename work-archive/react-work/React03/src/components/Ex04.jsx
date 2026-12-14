/*
 map 함수 : 기존 배열을 이용해서 새로운 배열을 만드는 배열 함수
  - 기존 배열.map(콜백 함수)

  콜백 함수 형태
  const 콜백 함수명 = () => {
    ※ index와 array 생략 가능
    return 새로운 배열 규칙
    
}

*/

import React from 'react'

const Ex04 = () => {

    const list = [1,2,3,4,5];

    const callBackFunc = num => {
        return num*2
    }; 
    // const resList = list.map( (num) => {return num *2});
    // const resList = list.map( num => num *2);
    const resList = list.map( callBackFunc);

    console.log(resList);

    const foods = ['낙지탕탕이', '카이센동', '짬뽕', '스테이크'];

    const member = [
        {name : "아이유", mbti : "ESFP"},
        {name : "김도영", mbti : "ENTJ"},
        {name : "손흥민", mbti : "ISTJ"},

    ];

    const myFoods = [
        { type : "중식", menu : "짬뽕"},
        { type : "양식", menu : "스테이크"},
        { type : "일식", menu : "카이센동"},
    ];

  return (
    <div>

        { myFoods.filter((e) => e.type == "일식").map(e=> e.menu)}
        <ol>
            {foods.map((e, index)=> {return <li key={index}>{e}</li>})}
        </ol>
        <div>
            {member.map((e, index) =>
                <React.Fragment key={index}>
                    <h3>{e.name}</h3>
                    <p>{e.mbti}</p> 
                </React.Fragment>
            )}
        </div>
    </div>
  )
}

export default Ex04