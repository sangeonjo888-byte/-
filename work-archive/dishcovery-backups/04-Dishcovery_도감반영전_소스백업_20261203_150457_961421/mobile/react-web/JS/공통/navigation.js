export function clearNavigationDrafts() {
  const unfinishedWorkKeys = [
    'kfoodPhotoDraft',
    'kfoodSearchDraft',
    'kfoodReviewDraft',
    'kfoodFoodFinderSnapshot',
    'kfoodEncyclopediaSelectedFood',
    'kfoodResumeFoodId',
    'kfoodResumeSourcePhoto',
    'kfoodResumeResultPage',
    'kfoodResumeReviewDraft',
    'kfoodBackScreen',
    'kfoodReturnToFinder',
    'kfoodReturnToProfile'
  ];

  unfinishedWorkKeys.forEach(key => sessionStorage.removeItem(key));
}

export function navigateOrRefresh(target) {
  clearNavigationDrafts();
  window.location.assign(target);
}
