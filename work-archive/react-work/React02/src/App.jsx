
// 화면에 컴포넌트가 뜨지 않는 이유 import 누락
import Drink from "./componets/Drink"
import Goods from "./componets/Goods"
import Member from "./componets/Member"
import Reactangle from "./componets/Reactangle"
import Team from "./componets/Team"

function App() {

  return (
    <>

      <Member name="박병관" kg={80} height={176.5}  />
      <Member name="배준규" kg={82} height={175.3} />
      <Member name="김현우" kg={70} height={177.1} />
      <Member name="김도훈" kg={65} height={178.2} />
      <Member name="임영주" kg={45} height={162.1} />

    {/* <Goods goods="양파" money={5000}/>
    <Goods goods="마늘" money={1000}/>
    <Goods goods="치킨" money={20000}/>
    <Goods goods="자전거" money={150000}/> */}

    </>

    //   <Reactangle width="100px" height="100px" backgroundColor="red"/>
    //   <Reactangle width="200px" height="200px" backgroundColor="blue"/>
    //   <Reactangle width="300px" height="300px" backgroundColor="green"/>

    

  
      /* props를 사용해서 우리 팀원의 수만큼 팀원의 정보가 나오게 해주세요.*/
      /* <Team name = "조상언" age={31} gender="남자" mbti="infp"/> */
      

    // 
    //   <Drink drink = "아메라카노" price = {4700}/>
    //   <Drink drink = "카페라떼" price = {5200}/>
    //   <Drink drink = "핫초코" price = {12000}/>
    // 
  )
}

export default App
