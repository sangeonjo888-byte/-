import FoodImage from './FoodImage.jsx';

export default function RelatedFoodCard({ food, onClick, keepKoreanName = false, descriptionContent }) {
  const contents = (
    <>
      <FoodImage food={food} alt="" loading="lazy" />
      <div>
        <strong translate={keepKoreanName ? 'no' : undefined}>{food.name}</strong>
        {descriptionContent || <p>{food.description}</p>}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button className="related-food-card" type="button" onClick={onClick}>
        {contents}
      </button>
    );
  }

  return <article className="related-food-card">{contents}</article>;
}
