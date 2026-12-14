import React from 'react'
import { Link, useNavigate } from 'react-router-dom'

const Main = () => {
    
    const nav = useNavigate();

    const movePage = () => {
        nav("/login");
    }
    return (
        <div>
            <h1>메인페이지입니다.</h1>

            <Link to="/login">Login 페이지로 이동<br /></Link>
            <Link to="/join">Join 페이지로 이동M</Link>

            <button onClick={movePage}>Login 페이지로 이동</button>
        </div>
    )
}

export default Main