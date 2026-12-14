import React from 'react'

const Reactangle = (props) => {
    console.log(props);
    const myStyle = {
        widht : props.width,
        height : props.height,
        backgroundColor : props.backgroundColor
    };
    ruturn(
        <div style={props}></div>
    )
}
    // return (
    //     <>
    //         <div style={{
    //             width: "42px",
    //             height: "42px",
    //             backgroundColor: "red",
    //             position: "absolute",
    //             top: "0px",
    //             left: "0px"
    //         }}></div>

    //         <div style={{
    //             width: "84px",
    //             height: "84px",
    //             backgroundColor: "blue",
    //             position: "absolute",
    //             top: "42px",
    //             left: "0px"
    //         }}></div>

    //         <div style={{
    //             width: "126px",
    //             height: "126px",
    //             backgroundColor: "green",
    //             position: "absolute",
    //             top: "126px",
    //             left: "0px"
    //         }}></div>
    //     </>
    // );


export default Reactangle
