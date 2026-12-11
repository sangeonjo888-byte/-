import { registerRootComponent } from 'expo';

import App from './src/DishcoveryApp';

// 앱의 최상위 컴포넌트를 등록합니다.
// Expo Go와 네이티브 빌드 모두에서 실행 환경을 올바르게 초기화합니다.
registerRootComponent(App);
