import React from 'react'

const Member = ({name, kg, height}) => {

    const mHight = height / 100; 
    const bmi = kg / (mHight * mHight);
    const result = bmi >= 25 ? "비만" : "정상";

    const myStyle = {
        border : "1px solid lightblue",
        padding : "10px",
        textAlign  :"center",
        width : "500px",
        margin : "10px auto",
        color : result == "비만" ? "red" : "black"
    }


    
  return (
    <div style={myStyle}>
        {/* 문제.
            props로 전달된 이름, 신장, 몸무게를 웹 페이지에 나오게 하고
            BMI 수치를 계산해서 결과에 비만 또는 정상을 나오게 하시오
            체중(kg) / 신장(m)^2*
            25미만 정상/ 25이상 비만
            그리고 비만인 경우에는 모든 글씨색을 빨간색으로 해주세요*/}
        <p>이름 : {name}</p>
        <p>신장 : {height}</p>
        <p>몸무게 : {kg}</p>
        <p>결과 : {result}</p>
        
        
        
        
    </div>
  )
}

export default Member

//  let myStyle = {
//         border : "1px solid lightblue",
//         padding : "10px",
//         textAlign  :"center",
//         width : "500px",
//         margin : "10px auto",
//         color : "black"
//     }

//     //  BMI 계산
//     let height = props.height / 100;
//     let BMI = props.kg / height **2;

//     let result = "";

//     if(BMI < 25){
//         result = "정상";
        
//     }else{
//         result = "비만";
//         myStyle.color = "red"; 
//     }

    
//   return (
//     <div style={myStyle}>
//         {/* 문제.
//             props로 전달된 이름, 신장, 몸무게를 웹 페이지에 나오게 하고
//             BMI 수치를 계산해서 결과에 비만 또는 정상을 나오게 하시오
//             체중(kg) / 신장(m)^2*
//             25미만 정상/ 25이상 비만
//             그리고 비만인 경우에는 모든 글씨색을 빨간색으로 해주세요*/}
//         <p>이름 : {props.name}</p>
//         <p>신장 : {props.height}</p>
//         <p>몸무게 : {props.kg}</p>
//         <p>BMI : {BMI.toFixed(2)}</p>
//         <p>결과 : {result}</p>
        
        
        
        
//     </div>
//   )