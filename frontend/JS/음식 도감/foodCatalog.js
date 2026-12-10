import riceIcon from '../../assets/food-category/rice.png';
import noodleIcon from '../../assets/food-category/noodle.png';
import stewIcon from '../../assets/food-category/stew.png';
import meatIcon from '../../assets/food-category/meat.png';
import streetFoodIcon from '../../assets/food-category/street-food.png';
import kimchiIcon from '../../assets/food-category/kimchi.png';
import friedFoodIcon from '../../assets/food-category/fried-food.png';
import yakgwaIcon from '../../assets/food-category/yakgwa.png';
import drinkIcon from '../../assets/food-category/drink.png';

export const foodCategories = [
  { icon: riceIcon, name: '밥류', route: 'rice' },
  { icon: noodleIcon, name: '면류', route: 'noodles' },
  { icon: stewIcon, name: '국·찌개', route: 'soups' },
  { icon: meatIcon, name: '고기류', route: 'meat' },
  { icon: streetFoodIcon, name: '분식', route: 'snacks' },
  { icon: kimchiIcon, name: '반찬', route: 'sides' },
  { icon: friedFoodIcon, name: '전·튀김', route: 'jeon' },
  { icon: yakgwaIcon, name: '간식·디저트', route: 'desserts' },
  { icon: drinkIcon, name: '음료', route: 'drinks' }
];

export const encyclopediaCategories = foodCategories;

export const dishLists = Object.fromEntries(
  encyclopediaCategories.map(({ name, route }) => [route, { title: name, items: [] }])
);

export const categoryRoutes = Object.fromEntries(
  foodCategories.map(({ name, route }) => [name, route])
);

export function getFoodCategoryName(category) {
  if (category === 'other') return '기타';
  return foodCategories.find(({ name, route }) => name === category || route === category)?.name || category || '';
}
