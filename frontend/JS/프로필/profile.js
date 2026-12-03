// Food names and image paths match the food finder prototype data.
const foodDetails = {
  tteokbokki: { name: '떡볶이', image: '../../assets/tteokbokki.jpg' },
  noodles: { name: '잔치국수', image: '../../assets/noodles.jpg' },
  bibimbap: { name: '비빔밥', image: '../../assets/bibimbap.jpg' },
  bulgogi: { name: '불고기', image: '../../assets/bulgogi.jpg' },
  sundae: { name: '순대', image: '../../assets/sundae.jpg' }
};

const recordList = document.querySelector('#recordList');
const recordEmpty = document.querySelector('#recordEmpty');
const filterButton = document.querySelector('#recordFilter');
const filterOptions = document.querySelector('#recordFilterOptions');
const toast = document.querySelector('#toast');
const profileBack = document.querySelector('#profileBack');
const requestedFilter = new URLSearchParams(window.location.search).get('filter');
let activeFilter = ['먹고 싶어요', '먹어봤어요', '찜하기'].includes(requestedFilter)
  ? (requestedFilter === '찜하기' ? '먹고 싶어요' : requestedFilter)
  : 'all';

profileBack.addEventListener('click', () => {
  let previousPage = null;

  try {
    previousPage = document.referrer ? new URL(document.referrer) : null;
  } catch {
    previousPage = null;
  }

  const isProjectPage = previousPage
    && previousPage.origin === window.location.origin
    && previousPage.pathname.includes('/HTML/');

  if (isProjectPage) {
    window.history.back();
    return;
  }

  window.location.href = '../로딩_시작_홈/index.html?return=home';
});

if (activeFilter !== 'all') {
  filterButton.innerHTML = `${activeFilter} <span aria-hidden="true">⌄</span>`;
  filterOptions.querySelectorAll('[data-filter]').forEach(option => {
    option.classList.toggle('selected', option.dataset.filter === activeFilter);
  });
}

// A profile is only available after a user has logged in during this session.
if (sessionStorage.getItem('kfoodLoggedIn') !== 'true') {
  sessionStorage.setItem('kfoodReturnToProfile', 'true');
  window.location.replace('../로딩_시작_홈/index.html?screen=login');
} else {
  renderProfile();
}

function getSavedRecords() {
  try {
    const savedRecords = JSON.parse(localStorage.getItem('kfoodFoodRecords') || '[]');
    return Array.isArray(savedRecords) ? savedRecords : [];
  } catch {
    return [];
  }
}

function renderProfile() {
  const records = getSavedRecords();
  document.querySelector('#recordCount').textContent = records.length;
  document.querySelector('#wantCount').textContent = records.filter(record => record.action === '먹고 싶어요').length;
  document.querySelector('#triedCount').textContent = records.filter(record => record.action === '먹어봤어요').length;

  const visibleRecords = activeFilter === 'all'
    ? records
    : records.filter(record => record.action === activeFilter);

  recordList.replaceChildren(...visibleRecords.slice().reverse().map(createRecordCard));
  const hasRecords = visibleRecords.length > 0;
  recordEmpty.hidden = visibleRecords.length > 0;
  recordList.hidden = !hasRecords;

  if (records.length > 0 && !hasRecords) {
    document.querySelector('#emptyHeading').textContent = '이 분류에는 기록이 없어요';
    document.querySelector('#emptyMessage').textContent = '다른 기록 분류를 선택해 보세요.';
  } else {
    document.querySelector('#emptyHeading').textContent = '아직 저장한 음식이 없어요';
    document.querySelector('#emptyMessage').textContent = '음식 찾기에서 마음에 드는 음식을 기록해 보세요.';
  }
}

function createRecordCard(record) {
  const food = foodDetails[record.foodId];
  const card = document.createElement('article');
  card.className = 'food-record-card';

  if (food) {
    const image = document.createElement('img');
    image.src = food.image;
    image.alt = '';
    card.append(image);
  }

  const copy = document.createElement('div');
  copy.className = 'food-record-copy';
  const name = document.createElement('strong');
  name.textContent = food ? food.name : '음식 정보';
  const date = document.createElement('time');
  date.dateTime = record.savedAt || '';
  date.textContent = formatDate(record.savedAt);
  copy.append(name, date);

  const action = document.createElement('span');
  action.className = 'food-record-action';
  action.textContent = record.action || '기록';
  card.append(copy, action);
  return card;
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '저장한 날짜 정보 없음';

  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }).format(date);
}

filterButton.addEventListener('click', () => {
  const isOpen = filterButton.getAttribute('aria-expanded') === 'true';
  filterButton.setAttribute('aria-expanded', String(!isOpen));
  filterOptions.hidden = isOpen;
});

filterOptions.querySelectorAll('[data-filter]').forEach(option => {
  option.addEventListener('click', () => {
    activeFilter = option.dataset.filter;
    filterButton.innerHTML = `${option.textContent} <span aria-hidden="true">⌄</span>`;
    filterButton.setAttribute('aria-expanded', 'false');
    filterOptions.hidden = true;
    filterOptions.querySelectorAll('[data-filter]').forEach(item => {
      item.classList.toggle('selected', item === option);
    });
    renderProfile();
  });
});

document.querySelectorAll('[data-nav-message]').forEach(button => {
  button.addEventListener('click', () => {
    toast.textContent = `${button.dataset.navMessage} 화면은 다음 단계에서 연결할게요.`;
    toast.classList.add('show');
    window.setTimeout(() => toast.classList.remove('show'), 2200);
  });
});

function updateLocalTime() {
  const time = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(new Date());
  document.querySelector('#localTime').textContent = time.replace(/^0(?=\d:)/, '');
}

updateLocalTime();



