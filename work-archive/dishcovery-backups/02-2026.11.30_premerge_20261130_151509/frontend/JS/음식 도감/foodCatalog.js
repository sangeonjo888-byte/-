export const foodCategories = [
  { icon: '🍚', name: '밥류', route: 'rice' },
  { icon: '🍜', name: '면류', route: 'noodles' },
  { icon: '🍲', name: '국·찌개', route: 'soups' },
  { icon: '🥩', name: '고기류', route: 'meat' },
  { icon: '🍢', name: '분식', route: 'snacks' },
  { icon: '🥬', name: '반찬', route: 'sides' },
  { icon: '🥞', name: '전·튀김', route: 'jeon' },
  { icon: '🍡', name: '간식·디저트', route: 'desserts' },
  { icon: '🍵', name: '음료', route: 'drinks' }
];

export const dishLists = Object.fromEntries(
  foodCategories.map(({ name, route }) => [route, { title: name, items: [] }])
);

export const categoryRoutes = Object.fromEntries(
  foodCategories.map(({ name, route }) => [name, route])
);

export function getFoodCategoryName(category) {
  if (category === 'other') return '기타';
  return foodCategories.find(({ name, route }) => name === category || route === category)?.name || category || '';
}
