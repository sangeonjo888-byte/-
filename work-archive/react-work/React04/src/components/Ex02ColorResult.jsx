import React from 'react'
import useColorStore from '../store/useColorStore';

const Ex02ColorResult = () => {

  const { bgcolor, colorChange } = useColorStore();

  return (
    <div>
      <h1>선택한 색상</h1>
      <div style={{
        width: "100px",
        height: "100px",
        backgroundColor: bgcolor
      }}></div>
    </div>
  )
}

export default Ex02ColorResult