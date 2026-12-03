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

export const dishLists = Object.fromEntries(
  foodCategories.map(({ name, route }) => [route, { title: name, items: [] }])
);

const foodCategoryLabels = {
  en: { rice: 'Rice', noodles: 'Noodles', soups: 'Soups & stews', meat: 'Meat', snacks: 'Street food', sides: 'Sides', jeon: 'Jeon & fried food', desserts: 'Snacks & sweets', drinks: 'Drinks' },
  ja: { rice: 'ご飯もの', noodles: '麺類', soups: '汁物・チゲ', meat: '肉料理', snacks: '屋台料理', sides: 'おかず', jeon: 'チヂミ・揚げ物', desserts: 'おやつ・甘味', drinks: '飲み物' },
  'zh-CN': { rice: '米饭类', noodles: '面食', soups: '汤·炖菜', meat: '肉类', snacks: '街头小吃', sides: '配菜', jeon: '韩式煎炸', desserts: '零食·甜点', drinks: '饮品' },
  'zh-TW': { rice: '米飯類', noodles: '麵食', soups: '湯·燉菜', meat: '肉類', snacks: '街頭小吃', sides: '配菜', jeon: '韓式煎炸', desserts: '零食·甜點', drinks: '飲品' },
  vi: { rice: 'Món cơm', noodles: 'Món mì', soups: 'Canh & hầm', meat: 'Món thịt', snacks: 'Đồ ăn phố', sides: 'Món kèm', jeon: 'Bánh xèo / đồ chiên', desserts: 'Ăn vặt & đồ ngọt', drinks: 'Đồ uống' },
  th: { rice: 'เมนูข้าว', noodles: 'เมนูเส้น', soups: 'ซุป / สตูว์', meat: 'เมนูเนื้อ', snacks: 'อาหารริมทาง', sides: 'เครื่องเคียง', jeon: 'จอน / ของทอด', desserts: 'ของว่าง / ขนม', drinks: 'เครื่องดื่ม' },
  id: { rice: 'Nasi', noodles: 'Mi', soups: 'Sup & semur', meat: 'Daging', snacks: 'Jajanan jalanan', sides: 'Lauk', jeon: 'Jeon & gorengan', desserts: 'Camilan / manisan', drinks: 'Minuman' },
};

export function getFoodCategoryLabel(route, language) {
  return foodCategoryLabels[language]?.[route] ?? dishLists[route]?.title;
}

export const categoryRoutes = Object.fromEntries(
  foodCategories.map(({ name, route }) => [name, route])
);

export function getFoodCategoryName(category) {
  if (category === 'other') return '기타';
  return foodCategories.find(({ name, route }) => name === category || route === category)?.name || category || '';
}
