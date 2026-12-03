// 기존 HTML 주소로 들어와도 같은 React 시작·홈 화면을 엽니다.
if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
  window.location.replace('/' + window.location.search + window.location.hash);
}
