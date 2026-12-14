import React, { Component } from 'react'

export class Ex03ClassComponet extends Component {

    // 1. 생성자 : 최초 컴포넌트를 생성할때 한번만 호출
    //  - 화면을 구성하기 위한 초기 데이터 관리 (일반 변수, state)
    constructor(props){
        super(props);
        console.log("1.생성자 호출")
        // state 변수 만들기(useState와 같은 개념)
        this.state = {
            num : 0
        }
        this.increment = this.increment.bind(this);

    }

    increment(){
        this.setState({
            num : this.state.num + 1
        });
    }

    // 2. render : 화면을 구성
    //  - 보여주고 싶은 화면을 구성한다.

    render() {
        return (
            <div>
                {console.log("2.렌더 호출")}
                Ex03ClassComponet
            <br />
            {this.state.num}
            <button onClick={this.increment}>올리기</button>
            </div>
        )
    }

    // 3. mount : 화면이 렌더링 된 직후 실행
    //  - API call, 무거운 데이터를 읽어오거나, 무거운 기능을 실행할 때
    componentDidMount(){
        console.log("3.mount 호출");
    }

    // 4. update : 수정이 일어난 직후 실행
    //  - state나, props의 값이 갱신되었을 때 실행
    componenDidUpdate(){
        console.log("4.update 호출");

    }

    // 5. ummount : 컴포넌트가 제거되기 직전 실행
    //  - 연결 제거, 이벤트 리스너 정리 등 필요없는 것을 제거
    componentWillUnmount(){
        console.log("5.unmount 호출");
    }
}

export default Ex03ClassComponet