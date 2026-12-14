(function () {
const profileButton = document.querySelector('#profileButton');

if (profileButton) {
  const backdrop = document.createElement('div');
  backdrop.className = 'account-drawer-backdrop';
  backdrop.id = 'accountDrawerBackdrop';
  backdrop.hidden = true;
  backdrop.setAttribute('aria-hidden', 'true');

  const drawer = document.createElement('aside');
  drawer.className = 'account-drawer';
  drawer.id = 'accountDrawer';
  drawer.hidden = true;
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-label', '프로필 및 화면 모드');
  drawer.innerHTML = `
    <div class="account-drawer-heading">
      <button class="account-drawer-close" id="accountDrawerClose" type="button" aria-label="사이드바 닫기">×</button>
    </div>
    <div class="account-drawer-user">
      <span class="profile-avatar" aria-hidden="true"></span>
      <div>
        <strong>회원님, 반가워요</strong>
        <small>원하는 메뉴를 선택해 주세요.</small>
      </div>
    </div>
    <nav class="account-drawer-menu" aria-label="프로필 메뉴">
      <a href="../프로필/profile.html">
        <span class="account-drawer-icon" aria-hidden="true">♙</span>
        <span>개인 정보 및 수정</span>
      </a>
      <button type="button" data-drawer-message="채팅 기록">
        <span class="account-drawer-icon" aria-hidden="true">▤</span>
        <span>채팅 기록</span>
      </button>
      <a href="../프로필/profile.html?filter=먹고%20싶어요">
        <span class="account-drawer-icon" aria-hidden="true">♡</span>
        <span>먹고 싶어요</span>
      </a>
      <button type="button" data-drawer-message="지도 기록">
        <span class="account-drawer-icon" aria-hidden="true">⌖</span>
        <span>지도 기록</span>
      </button>
    </nav>
    <section class="account-drawer-login" id="accountDrawerLogin" hidden>
      <span class="account-drawer-icon" aria-hidden="true">♙</span>
      <h2>로그인이 필요해요</h2>
      <p>로그인을 하셔야 기록이 저장됩니다</p>
      <button class="button button-red" type="button" data-drawer-login>로그인하기</button>
      <button class="account-drawer-continue" type="button" data-drawer-close>계속 둘러보기</button>
    </section>
  `;

  document.body.append(backdrop, drawer);

  const closeButton = drawer.querySelector('#accountDrawerClose');
  const menu = drawer.querySelector('.account-drawer-menu');
  const loginGuide = drawer.querySelector('#accountDrawerLogin');
  const welcomeTitle = drawer.querySelector('.account-drawer-user strong');
  const welcomeMessage = drawer.querySelector('.account-drawer-user small');

  function closeDrawer() {
    drawer.classList.remove('is-open');
    backdrop.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('drawer-open');
    window.setTimeout(() => {
      drawer.hidden = true;
      backdrop.hidden = true;
    }, 240);
    profileButton.focus();
  }

  function openDrawer() {
    let hasAuthenticatedSession = false;
    try {
      hasAuthenticatedSession = Boolean(JSON.parse(sessionStorage.getItem('kfoodApiSession'))?.access_token);
    } catch { /* Invalid or missing session means guest access. */ }
    const isLoggedIn = sessionStorage.getItem('kfoodLoggedIn') === 'true' && hasAuthenticatedSession;
    menu.hidden = !isLoggedIn;
    loginGuide.hidden = isLoggedIn;
    welcomeTitle.textContent = isLoggedIn ? '회원님, 반가워요' : '비회원으로 이용 중이에요';
    welcomeMessage.textContent = isLoggedIn
      ? '원하는 메뉴를 선택해 주세요.'
      : '로그인하면 프로필과 기록을 저장할 수 있어요.';

    drawer.hidden = false;
    backdrop.hidden = false;
    drawer.setAttribute('aria-hidden', 'false');
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.classList.add('drawer-open');
    window.requestAnimationFrame(() => {
      drawer.classList.add('is-open');
      backdrop.classList.add('is-open');
      closeButton.focus();
    });
  }

  profileButton.addEventListener('click', openDrawer);
  closeButton.addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !drawer.hidden) closeDrawer();
  });

  drawer.querySelectorAll('[data-drawer-message]').forEach(button => {
    button.addEventListener('click', () => {
      const toast = document.querySelector('#toast');
      if (toast) {
        toast.textContent = `${button.dataset.drawerMessage} 메뉴는 다음 단계에서 만들게요.`;
        toast.classList.add('show');
        window.setTimeout(() => toast.classList.remove('show'), 2200);
      }
      closeDrawer();
    });
  });

  drawer.querySelector('[data-drawer-login]').addEventListener('click', () => {
    sessionStorage.setItem('kfoodReturnToProfile', 'true');
    window.location.href = '../로딩_시작_홈/index.html?screen=login';
  });

  drawer.querySelector('[data-drawer-close]').addEventListener('click', closeDrawer);
}

})();


