import React from 'react'

const Goods = (props) => {
    const myStyle = {
        border : "1px solid black",
        backgroudColor :  "white"
    }

    if(props.money > 10000){
        alert("사려는 물품의 금액이 너무 비쌉니다...")
        myStyle.backgroundColor = props.money >= 10000 ? "red" : "white"
    }
    return (
        <div style={myStyle}>
            <h1>사려는 물품 : {props.goods}</h1>
            <p>금액 : {props.money}</p>
            <span>{props.money >= 10000 ?
            "사려는 물품의 금액이 너무 비쌉니다.":""}</span>
        </div>        
  )
}

export default Goods

// import React from 'react'
// const Goods = ({goods, money}) => {
//   const myStyle = {
//     border : "1px solid black",
//     backgroundColor : money >= 10000 ? "red" : "white"
//   }    
//   return (
//     <div style={myStyle}>
//         <h1>사려는 물품 : {goods}</h1>
//         <p>금액 : {money}</p>
//         <span>
//             {money >= 10000 ? 
//             "사려는 물품의 금액이 너무 비쌉니다...": ""}
//         </span>
//     </div>
//   )
// }
// // export default Goods