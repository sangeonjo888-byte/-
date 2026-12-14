import React from 'react'
import 'bootstrap/dist/css/bootstrap.min.css';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import data from '../json/singer.json'


const Ex05 = () => {

    // const sports =['축구', '농구', '야구', '배구', '테니스'];

    // const callBackFunc = (e, index) =>{
    //     return <h1 key={index}>{e}</h1>
    // }
    console.log(data);

    return (
        <div>
            <h1>목록</h1>

            {/* map함수를 사용해서 아래 div를 json의 개수만큼 나오게 하시오. */}
            <div style={{display: "flex"}}>
            {data.result.map((e, index)=>
                <Card style={{ width: '18rem' }}>
                    
                    <Card.Img variant="top" src={e.imgSrc} width='300px' height='300px'/>
                    <Card.Body>
                        <Card.Title>{e.title}</Card.Title>
                        <Card.Text>
                            {e.content}
                        </Card.Text>
                        <a href={e.SNS} target="_blank">
                        <Button variant="primary">인스타그램</Button>
                        </a>
                    </Card.Body>
                </Card>

            )}
            </div>

            <hr />
            <h1>1994년생보다 나이가 많거나 같은 연예인</h1>
            <div style={{display : "flex"}}>
                {data.result.filter(e=>e.birthYear < 1995).map((e, index)=>
                <Card style={{ width: '18rem' }}>
                    
                    <Card.Img variant="top" src={e.imgSrc} width='300px' height='300px'/>
                    <Card.Body>
                        <Card.Title>{e.title}</Card.Title>
                        <Card.Text>
                            {e.content}
                        </Card.Text>
                        <a href={e.SNS} target="_blank">
                        <Button variant="primary">인스타그램</Button>
                        </a>
                    </Card.Body>
                </Card>
                
                )}

            {/* { sports.map((e, index) => { return <h1 key={index}>{e}</h1>})} */}
            {/* { sports.map(callBackFunc)} */}
            </div>


        </div>
    )
}

export default Ex05