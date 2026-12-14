import React, { useState } from 'react'
import 'bootstrap/dist/css/bootstrap.min.css';
import { Button } from 'react-bootstrap';
import { Prev } from 'react-bootstrap/esm/PageItem';


const Ex03 = () => {

  const divStyle = {
    border : "1px solid #eee",
    textAlign : "center",
    display : "inline-block",
    margin : "50px",
    width : "300px",
    padding : "20px"
  }

  /* 
    주사위 게임!
    1. 굴리기 버튼을 누르면 유저 주사위와 컴퓨터 주사위를 랜덤으로 이미지 하나 적용
    2. 더 높은 숫자의 주사위를 가진 사람의 승을 1 올리기
  
  */ 

 // 굴리기 버튼 클릭
  const handleBtn = () =>{

    // 1~6 랜덤 숫자 생성
    let userRandom = Math.floor(Math.random() *6)+1;
    let comRandom = Math.floor(Math.random() * 6)+1;

    console.log("User:", userRandom);
    console.log("Computer", comRandom);

    // 주사위 이미지 변경
    setUserNum(userRandom);
    setComNum(comRandom);

    // 승리 판별
    if (userRandom > comRandom){
      setUserWin(prev => prev +1);
    }else if(userRandom < comRandom){
      setComWin(prev => prev +1);
    }
    // // 랜덤숫자 뽑기
    // console.log(Math.floor(Math.random() * 6));
  }

  // 주사위 숫자
  const [userNum, setUserNum] = useState(1);
  const [comNum, setComNum] = useState(2);

  // 승리 횟수
  const [userWin, setUserWin] = useState(0);
  const [comWin, setComWin] = useState(0);
 

  return (
    <div style={{ textAlign : "center", maringTop : "10px"}}>
        <h1>주사위 게임!!</h1>
        
        {/* 나의 주사위 */}
        <div style={divStyle}>
          <img src={`/dice/d${userNum}.png`} 
          width="100px" 
          alt="유저 주사위"/>
          <h3>User</h3>
          <h1>{userWin}</h1>
        </div>

          
        {/* 컴퓨터의 주사위 */}
        <div style={divStyle}>
          <img src={`/dice/d${comNum}.png`} 
          width="100px"
          alt="컴퓨터 주사위" />
          <h3>Computer</h3>
          <h1>{comWin}</h1>
        </div>
      <br/>

      <div>



      </div>

      <Button onClick={handleBtn}><h2>굴리기!</h2></Button>

      

    </div>

    
  )
}

export default Ex03