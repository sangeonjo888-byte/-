import {create} from 'zustand'


const useColorStore = create((set)=> ( {
    // 상태(state) 정의
    bgColor : "red",

    // 액션(action) 정의
    // - 상태(state)를 업데이트 하기 위한 함수 (set과 같음)
    colorChange : (color) => set((state)=> ({bgcolor:color}))

}));

export default useColorStore
