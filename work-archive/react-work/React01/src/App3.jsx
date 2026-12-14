import "./MyStyle.css"

function App3(){

    const myStyle = {
        backgroundColor : "pink",
        color : "blue",
        width : "100px",
        height : "100px"
    };

    return(
        <>
            App3
            <div style={{backgroundColor : "black",
                color : "white",
                width : "100px",
                height : "100px"
            }}>새우알리오올리오</div>
            <div style={myStyle}>카츠동</div>
            <div className="myDiv">고기국수          
            </div>
        </>
    )

}

export default App3