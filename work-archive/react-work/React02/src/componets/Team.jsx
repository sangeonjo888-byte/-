import React from "react";

const Team = ()=>{

    return(
        <>
             <ul style={{ marginBottom: "25px" }}>
                <li>이름 : 조상언</li>
                <li>나이 : 31</li>
                <li>성별 : 남</li>
                <li>MBTI : INFP</li>
            </ul>
            <ul style={{ marginBottom: "25px" }}>
                <li>이름 : 조하은</li>
                <li>나이 : 21</li>
                <li>성별 : 여</li>
                <li>MBTI : INFP</li>
            </ul>

            <ul style={{ marginBottom: "25px" }}>
                <li>이름 : 고재형</li>
                <li>나이 : 28</li>
                <li>성별 : 남</li>
                <li>MBTI : ISTJ</li>
            </ul>
            <ul style={{ marginBottom: "25px" }}>
                <li>이름 : 박주민</li>
                <li>나이 : 27</li>
                <li>성별 : 남</li>
                <li>MBTI : ENFP</li>
            </ul>

            <ul style={{ marginBottom: "25px" }}>
                <li>이름 : 윤현우</li>
                <li>나이 : 28</li>
                <li>성별 : 남</li>
                <li>MBTI : INTP</li>
            </ul>

            <ul style={{ marginBottom: "25px" }}>
                <li>이름 : 최주호</li>
                <li>나이 : 30</li>
                <li>성별 : 남</li>
                <li>MBTI : ???</li>
            </ul>
                <ul style={{ marginBottom: "25px" }}>
                <li>이름 : {props.name}</li>
                <li>나이 : {props.age}</li>
                <li>성별 : {props.gender}</li>
                <li>MBTI : {props.mbti}</li>
            </ul>
            

        </>
    )
}

export default Team