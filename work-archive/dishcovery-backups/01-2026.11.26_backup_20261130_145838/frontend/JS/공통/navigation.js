export function clearUnfinishedWorkDrafts() {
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
