// Page elements
const photoInput = document.querySelector('#photoInput');
const uploadZone = document.querySelector('#uploadZone');
const uploadLabel = document.querySelector('#uploadLabel');
const photoPreview = document.querySelector('#photoPreview');
const foodDescription = document.querySelector('#foodDescription');
const searchMessage = document.querySelector('#searchResult');
const toast = document.querySelector('#toast');
const introHeading = document.querySelector('.finder-page-heading');
const searchCard = document.querySelector('.finder-card');
const searchFootnote = document.querySelector('.finder-footnote');
const candidatePhoto = document.querySelector('#candidatePhoto');
const candidateDescription = document.querySelector('#candidateQuery');
const candidateList = document.querySelector('#matchList');
const candidateStage = document.querySelector('#matchesStage');
const questionStage = document.querySelector('#questionStage');
const resultStage = document.querySelector('#detailStage');
const resultPageOne = document.querySelector('#resultPageOne');
const resultPageTwo = document.querySelector('#resultPageTwo');
const loginPromptStage = document.querySelector('#loginPromptStage');
const searchButton = document.querySelector('#findFood');
const confirmButton = document.querySelector('#confirmFood');
const profileButton = document.querySelector('#profileButton');

const { foodGuide, similarFoodGuide } = window.kFoodFinderData;

let selectedFoodId = '';
let toastTimer;
let searchTimer;
let resultPageToRestore = 1;

function updateLocalTime() {
  const formatter = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  });
  const currentTime = formatter.format(new Date());
  document.querySelector('#localTime').textContent = currentTime.replace(/^0(?=\d:)/, '');
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function openPhotoPicker(useCamera = false) {
  if (useCamera) {
    photoInput.setAttribute('capture', 'environment');
  } else {
    photoInput.removeAttribute('capture');
  }
  photoInput.click();
}

function getCandidateIds(description) {
  const searchTerms = description.toLowerCase().match(/[가-힣a-z0-9]+/g) || [];

  return Object.entries(foodGuide)
    .map(([foodId, food]) => {
      const searchableText = [
        food.name,
        food.shortDescription,
        food.description,
        ...(food.tags || [])
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      const matchCount = searchTerms.filter(term => searchableText.includes(term)).length;

      return { foodId, matchCount };
    })
    .filter(food => food.matchCount > 0)
    .sort((first, second) => second.matchCount - first.matchCount)
    .slice(0, 3)
    .map(food => food.foodId);
}

function showCandidateStage() {
  const description = foodDescription.value.trim();
  const candidateIds = getCandidateIds(description);

  if (candidateIds.length === 0) {
    searchMessage.textContent = '등록된 음식 정보가 없습니다.';
    return;
  }

  renderCandidates(candidateIds);
  candidatePhoto.src = photoPreview.src;
  candidatePhoto.hidden = false;
  candidateDescription.textContent = `입력한 특징: ${description}`;

  introHeading.hidden = true;
  searchCard.hidden = true;
  searchFootnote.hidden = true;
  candidateStage.hidden = false;
  questionStage.hidden = true;
  resultStage.hidden = true;
  loginPromptStage.hidden = true;
  candidateStage.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function startFoodSearch() {
  const hasPhoto = photoInput.files.length > 0 || !photoPreview.hidden;
  const description = foodDescription.value.trim();

  if (!hasPhoto) {
    searchMessage.textContent = '먼저 음식 사진을 추가해 주세요.';
    uploadZone.focus();
    return;
  }
  if (!description) {
    searchMessage.textContent = '사진과 함께 음식의 특징도 적어주세요.';
    foodDescription.focus();
    return;
  }

  clearTimeout(searchTimer);
  searchButton.disabled = true;
  searchButton.innerHTML = '<span>⌕</span> 후보를 찾고 있어요…';
  searchMessage.classList.add('is-loading');
  searchMessage.textContent = '음식 정보를 살펴보고 있어요…';

  searchTimer = setTimeout(() => {
    searchButton.disabled = false;
    searchButton.innerHTML = '<span>⌕</span> 음식 찾아보기';
    searchMessage.classList.remove('is-loading');
    searchMessage.textContent = '';
    showCandidateStage();
  }, 700);
}

function renderCandidates(foodIds) {
  candidateList.replaceChildren();

  foodIds.forEach((foodId, index) => {
    const food = foodGuide[foodId];
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'match-card';
    card.dataset.food = foodId;

    const photo = document.createElement('img');
    photo.src = food.image;
    photo.alt = '';

    const copy = document.createElement('span');
    copy.className = 'match-copy';

    const candidateNumber = document.createElement('em');
    candidateNumber.textContent = `후보 ${index + 1}`;

    const name = document.createElement('strong');
    name.textContent = food.name;

    const summary = document.createElement('small');
    summary.textContent = food.shortDescription;

    const arrow = document.createElement('span');
    arrow.className = 'match-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '›';

    const selectLabel = document.createElement('span');
    selectLabel.className = 'match-select';
    selectLabel.textContent = '이 음식 선택하기';

    copy.append(candidateNumber, name, summary);
    card.append(photo, copy, arrow, selectLabel);
    card.addEventListener('click', () => showQuestionStage(foodId));
    candidateList.append(card);
  });
}

function showQuestionStage(foodId) {
  selectedFoodId = foodId;

  document.querySelectorAll('.question-card').forEach(question => {
    delete question.dataset.selected;
    question.querySelectorAll('[data-answer]').forEach(answer => {
      answer.classList.remove('selected');
      answer.setAttribute('aria-pressed', 'false');
    });
  });

  confirmButton.disabled = true;
  candidateStage.hidden = true;
  questionStage.hidden = false;
  questionStage.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function showFoodResult(foodId) {
  const food = foodGuide[foodId];
  if (!food) return;

  document.querySelector('#detailImage').src = food.image;
  document.querySelector('#detailImage').alt = food.name;
  document.querySelector('#detailName').textContent = food.name;
  document.querySelector('#detailNamePageTwo').textContent = food.name;
  document.querySelector('#detailDescription').textContent = food.description;
  renderRelatedFoods(similarFoodGuide[foodId], '#relatedFoods');
  showResultPage(1);

  // Guests can see the record actions, but must log in to save a record.
  document.querySelector('#recordSection').hidden = false;
  profileButton.hidden = false;

  candidateStage.hidden = true;
  questionStage.hidden = true;
  loginPromptStage.hidden = true;
  resultStage.hidden = false;
  resultStage.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderRelatedFoods(foods, targetSelector) {
  const list = document.querySelector(targetSelector);
  const cards = foods.map(food => {
    const card = document.createElement('article');
    card.className = 'related-food-card';

    const photo = document.createElement('img');
    photo.src = food.image;
    photo.alt = '';

    const copy = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = food.name;

    const summary = document.createElement('p');
    summary.textContent = food.description;

    copy.append(name, summary);
    card.append(photo, copy);
    return card;
  });

  list.replaceChildren(...cards);
}

function showResultPage(pageNumber) {
  const showFirstPage = pageNumber === 1;
  resultPageToRestore = pageNumber;
  resultPageOne.hidden = !showFirstPage;
  resultPageTwo.hidden = showFirstPage;
  resultStage.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function returnToSearch() {
  resultStage.hidden = true;
  questionStage.hidden = true;
  candidateStage.hidden = true;
  loginPromptStage.hidden = true;
  introHeading.hidden = false;
  searchCard.hidden = false;
  searchFootnote.hidden = false;
  searchCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function returnToCandidates() {
  questionStage.hidden = true;
  resultStage.hidden = true;
  candidateStage.hidden = false;
  candidateStage.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function returnToQuestions() {
  loginPromptStage.hidden = true;
  resultStage.hidden = true;
  questionStage.hidden = false;
  questionStage.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function goBackOneScreen() {
  if (!loginPromptStage.hidden) {
    loginPromptStage.hidden = true;
    resultStage.hidden = false;
    showResultPage(resultPageToRestore);
    resultStage.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  if (!resultStage.hidden) {
    if (!resultPageTwo.hidden) {
      showResultPage(1);
    } else {
      returnToQuestions();
    }
    return;
  }

  if (!questionStage.hidden) {
    returnToCandidates();
    return;
  }

  if (!candidateStage.hidden) {
    returnToSearch();
    return;
  }

  const previousPage = document.referrer ? new URL(document.referrer) : null;
  const canReturnWithinProject = previousPage
    && previousPage.origin === window.location.origin
    && previousPage.pathname.includes('/HTML/');

  if (canReturnWithinProject) {
    window.history.back();
    return;
  }

  window.location.href = '../로딩_시작_홈/index.html?return=home';
}

function openLoginPrompt() {
  sessionStorage.setItem('kfoodResumeResultPage', String(resultPageToRestore));
  const reviewText = document.querySelector('#foodReview').value.trim();
  if (reviewText) sessionStorage.setItem('kfoodResumeReviewDraft', reviewText);
  resultStage.hidden = true;
  loginPromptStage.hidden = false;
  loginPromptStage.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function saveFoodRecord(action) {
  const records = JSON.parse(localStorage.getItem('kfoodFoodRecords') || '[]');
  records.push({
    foodId: selectedFoodId,
    action,
    savedAt: new Date().toISOString()
  });
  localStorage.setItem('kfoodFoodRecords', JSON.stringify(records));
}

function restoreHomeDraft() {
  const savedDescription = sessionStorage.getItem('kfoodSearchDraft');
  if (savedDescription) {
    foodDescription.value = savedDescription;
    sessionStorage.removeItem('kfoodSearchDraft');
  }

  const savedPhoto = sessionStorage.getItem('kfoodPhotoDraft');
  if (savedPhoto) {
    photoPreview.src = savedPhoto;
    photoPreview.hidden = false;
    uploadZone.classList.add('has-image');
    uploadLabel.textContent = '홈 화면에서 선택한 사진';
    sessionStorage.removeItem('kfoodPhotoDraft');
  }
}

function restoreFoodResultAfterLogin() {
  const foodId = sessionStorage.getItem('kfoodResumeFoodId');
  const savedPhoto = sessionStorage.getItem('kfoodResumeSourcePhoto');
  if (!foodId || !foodGuide[foodId] || !savedPhoto) return;

  candidatePhoto.src = savedPhoto;
  candidatePhoto.hidden = false;
  photoPreview.src = savedPhoto;
  photoPreview.hidden = false;
  selectedFoodId = foodId;
  resultPageToRestore = Number(sessionStorage.getItem('kfoodResumeResultPage') || '1');
  sessionStorage.removeItem('kfoodResumeFoodId');
  sessionStorage.removeItem('kfoodResumeSourcePhoto');
  showFoodResult(foodId);
  showResultPage(resultPageToRestore);
  const reviewDraft = sessionStorage.getItem('kfoodResumeReviewDraft') || '';
  document.querySelector('#foodReview').value = reviewDraft;
  document.querySelector('#reviewLength').textContent = `${reviewDraft.length} / 500`;
  sessionStorage.removeItem('kfoodResumeResultPage');
  sessionStorage.removeItem('kfoodResumeReviewDraft');
}

function handlePhotoSelection() {
  const file = photoInput.files[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    showToast('이미지 파일을 선택해 주세요.');
    photoInput.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    photoPreview.src = reader.result;
    photoPreview.hidden = false;
    uploadZone.classList.add('has-image');
    uploadLabel.textContent = file.name;
    showToast('사진을 불러왔어요.');
  };
  reader.readAsDataURL(file);
}

// Start-up: show the device time and the right profile state.
updateLocalTime();
setInterval(updateLocalTime, 30000);
profileButton.hidden = false;
document.querySelector('#pageBack').addEventListener('click', goBackOneScreen);
restoreHomeDraft();
restoreFoodResultAfterLogin();

// Photo upload and camera buttons.
document.querySelector('#uploadButton').addEventListener('click', () => openPhotoPicker());
document.querySelector('#cameraButton').addEventListener('click', () => openPhotoPicker(true));
uploadZone.addEventListener('click', () => openPhotoPicker());
photoInput.addEventListener('change', handlePhotoSelection);

// Search input -> registered foods that match the description.
searchButton.addEventListener('click', startFoodSearch);

// Each answer is saved only on this screen until the user submits the questions.
document.querySelectorAll('.question-card [data-answer]').forEach(answerButton => {
  answerButton.setAttribute('aria-pressed', 'false');
  answerButton.addEventListener('click', () => {
    const question = answerButton.closest('.question-card');
    question.dataset.selected = answerButton.dataset.answer;

    question.querySelectorAll('[data-answer]').forEach(option => {
      const isSelected = option === answerButton;
      option.classList.toggle('selected', isSelected);
      option.setAttribute('aria-pressed', String(isSelected));
    });

    const unansweredQuestions = document.querySelectorAll('.question-card:not([data-selected])');
    confirmButton.disabled = unansweredQuestions.length > 0;
  });
});

confirmButton.addEventListener('click', () => {
  if (!selectedFoodId || confirmButton.disabled) return;
  showFoodResult(selectedFoodId);
});

// Back buttons let the user move through the steps without losing their input.
document.querySelector('[data-back-to-results]').addEventListener('click', returnToCandidates);
document.querySelector('[data-back-to-questions]').addEventListener('click', returnToQuestions);
document.querySelectorAll('[data-result-page]').forEach(button => {
  button.addEventListener('click', () => {
    showResultPage(Number(button.dataset.resultPage));
  });
});

const foodReviewInput = document.querySelector('#foodReview');
const reviewLength = document.querySelector('#reviewLength');
foodReviewInput.value = sessionStorage.getItem('kfoodReviewDraft') || '';
reviewLength.textContent = `${foodReviewInput.value.length} / 500`;
foodReviewInput.addEventListener('input', () => {
  sessionStorage.setItem('kfoodReviewDraft', foodReviewInput.value);
  reviewLength.textContent = `${foodReviewInput.value.length} / 500`;
});
document.querySelector('#foodReviewForm').addEventListener('submit', event => {
  event.preventDefault();
  const review = foodReviewInput.value.trim();
  if (!review) {
    showToast('리뷰 내용을 먼저 작성해 주세요.');
    foodReviewInput.focus();
    return;
  }

  if (sessionStorage.getItem('kfoodLoggedIn') !== 'true') {
    sessionStorage.setItem('kfoodResumeFoodId', selectedFoodId);
    sessionStorage.setItem('kfoodResumeSourcePhoto', candidatePhoto.src);
    openLoginPrompt();
    return;
  }

  try {
    const savedReviews = JSON.parse(localStorage.getItem('kfoodFoodReviews') || '[]');
    const reviews = Array.isArray(savedReviews) ? savedReviews : [];
    reviews.unshift({ foodId: selectedFoodId, review, createdAt: new Date().toISOString() });
    localStorage.setItem('kfoodFoodReviews', JSON.stringify(reviews));
    foodReviewInput.value = '';
    sessionStorage.removeItem('kfoodReviewDraft');
    reviewLength.textContent = '0 / 500';
    showToast('리뷰를 저장했어요.');
  } catch {
    showToast('리뷰를 저장하지 못했어요.');
  }
});
document.querySelectorAll('[data-back-to-search]').forEach(button => {
  button.addEventListener('click', returnToSearch);
});
document.querySelector('#backToFoodResult').addEventListener('click', () => {
  loginPromptStage.hidden = true;
  resultStage.hidden = false;
  resultStage.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// Guests can browse normally, but must log in before a food record is saved.
document.querySelectorAll('[data-record]').forEach(button => {
  button.addEventListener('click', () => {
    const isLoggedIn = sessionStorage.getItem('kfoodLoggedIn') === 'true';

    if (!isLoggedIn) {
      sessionStorage.setItem('kfoodResumeFoodId', selectedFoodId);
      sessionStorage.setItem('kfoodResumeSourcePhoto', candidatePhoto.src);
      openLoginPrompt();
      return;
    }

    try {
      saveFoodRecord(button.dataset.record);
      button.classList.add('recorded');
      showToast(`${button.dataset.record} 기록을 저장했어요.`);
    } catch {
      showToast('기록을 저장하지 못했어요.');
    }
  });
});

document.querySelector('#goToLogin').addEventListener('click', () => {
  sessionStorage.setItem('kfoodReturnToFinder', 'true');
  window.location.href = '../로딩_시작_홈/index.html?screen=login';
});

document.querySelectorAll('[data-nav-message]').forEach(button => {
  button.addEventListener('click', () => {
    showToast(`${button.dataset.navMessage} 메뉴는 준비 중이에요.`);
  });
});










