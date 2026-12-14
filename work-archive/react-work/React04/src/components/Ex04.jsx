import React from 'react'
import { useState } from 'react';
import { useEffect } from 'react'
import axios from 'axios'

const Ex04 = () => {

  // key : c6ed73b49d1b122db66e8bcd0e70fa6c
  const [movie, setMovie] = useState([]);

  useEffect( () => {

    const axiosData = async () => {
        const url = "http://www.kobis.or.kr/kobisopenapi/webservice/rest/boxoffice/searchWeeklyBoxOfficeList.json";
        const params = {
            key : "4c78d70d13f09790ea95ce3793047c8c",
            targetDt : "20261012",
            weekGb : "0"
        }
        try{
            const res = await axios.get(url, {params});
            console.log(res.data);
            setMovie(res.data.boxOfficeResult.weeklyBoxOfficeList);
        }catch(err){
            console.log(err);
        }
    
    }

    axiosData();

    // const fetchData = async () => {
    //     const url = "http://www.kobis.or.kr/kobisopenapi/webservice/rest/boxoffice/searchWeeklyBoxOfficeList.json";
    //     const key = "4c78d70d13f09790ea95ce3793047c8c";
    //     const targetDt = "20261012";
    //     const weekGb = "0";

    //     const res = await fetch(`${url}?key=${key}&targetDt=${targetDt}&weekGb=${weekGb}`);
    //     const data = await res.json();

    //     console.log(data);
    //     setMovie(data.boxOfficeResult.weeklyBoxOfficeList);
    // }
    
    // fetchData();

    } , []);
 
  return (
    <div>
        <table border="1px solid black">
            <thead>
                <tr>
                    <th>순위</th>
                    <th>제목</th>
                    <th>개봉일</th>
                </tr>
            </thead>
            <tbody>
                { movie.map( (e, index) => 
                    <tr key={index}>
                      <td>{e.rank}</td>
                      <td>{e.movieNm}</td>
                      <td>{e.openDt}</td>  
                    </tr>
                ) }
            </tbody>
        </table>
    </div>
  )
}

export default Ex04