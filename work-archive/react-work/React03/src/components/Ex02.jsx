import React, {useState} from 'react'
// import img from '../imgs/images.jpg'

const Ex02 = (props) => {
    // 좋아요 개수
    const [like, setLike] = useState(false);

    // 하트 색상
    const [heart, setHeart] = useState("🤍");

    const myLike = () => {
        if(like == 0){ // 좋아요가 0일 때 
            setLike(1);
            setHeart("❤️");
        }else{
            setLike(0);
            setHeart("🤍");
        }
    }

  return (
    <div style={{display : "flex", padding : "2%",
        margin : "10px", textAlign : "center",
        border : "1px solid lightgray", width : "500px"
    }}>
        {/* img height="300px" src={img}/> */}
        <div style={{display : "flex"}}>
            <img src={props.img} height="300px" width="300px"
            />
          
            <div>
        
                <h3>{props.name}선수</h3>
                <span onClick={myLike} style={{cursor : "pointer"}}>{heart}</span>
                <span>좋아요 {like}개</span>

            </div>
        </div>
      
         
   </div>
  )
}

export default Ex02


// import React, {useState} from 'react'
// // import img from '../imgs/images.jpg'

// const Ex02 = () => {

//     const [like, setLike] = useState(false);

//     const likeClick = () => {
//         setLike(!like);
//     }

//   return (
//     <div style={{display : "flex", padding : "2%",
//         margin : "10px", textAlign : "center",
//         border : "1px solid lightgray", width : "500px"
//     }}>
//         {/* img height="300px" src={img}/> */}
//         <div style={{display : "flex"}}>
//             <img src="/imgs/images.jpg" height="300px" width="300px"
//             alt="김도영 선수"/>
//             <div>
        
//                 <h3>김도영 선수</h3>
//                 <span 
//                 style={{cursor : "pointer"}}
//                 onClick={likeClick}
//                 >
//                     {like ? "❤️":"🤍"}
//                 </span>
                
//                 <span>좋아요 {like ? 1 : 0}개</span>

//             </div>
//         </div>
         
//    </div>
//   )