import React from 'react'
import { useParams, useSearchParams } from 'react-router-dom';

const Product = () => {

    const { num } = useParams();
    console.log(num);

    const [query, setQuery] = useSearchParams();
    console.log(query.get("id"));

    const products = [
        { num: 1, name: "최고급 한우", qua: "1개", price: "1250000" },
        { num: 2, name: "안퍽퍽한 닭가슴살", qua: "13개", price: "7000" },
        { num: 3, name: "도토리먹은 돼지", qua: "5개", price: "32500" },
        { num: 4, name: "유황먹은 오리", qua: "31개", price: "22000" },
        { num: 5, name: "기분좋은 준규", qua: "1개", price: "32500" },
    ];
    return (
        <div>
            <h1>상세상품페이지</h1>
            <table border="1px solid black">
                <thead>
                    <tr>
                        <td>번호</td>
                        <td>상품명</td>
                        <td>수량</td>
                        <td>가격</td>
                    </tr>
                </thead>
                <tbody>
                    {products.filter(e => e.num == num).map((e, index) =>
                        <tr key={index}>
                            <td>{e.num}</td>
                            <td>{e.name}</td>
                            <td>{e.qua}</td>
                            <td>{e.price}</td>
                        </tr>
                    )}
                </tbody>
            </table>

        </div>
    )
}

export default Product