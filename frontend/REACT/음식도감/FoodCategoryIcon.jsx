export default function FoodCategoryIcon({ icon, className = '' }) {
  if (!icon) return null;

  return <img className={`food-category-icon-image ${className}`.trim()} src={icon} alt="" aria-hidden="true" />;
}
