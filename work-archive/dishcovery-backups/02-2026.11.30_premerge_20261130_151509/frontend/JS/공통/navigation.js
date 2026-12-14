export function navigateOrRefresh(target) {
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
  window.location.assign(target);
}
