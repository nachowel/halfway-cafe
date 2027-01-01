/** The stars one reviewer gave, out of five. */
export default function ReviewStars({
  rating,
  className = "",
}: {
  rating: number;
  className?: string;
}) {
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className={`block ${className}`}>
      {"★".repeat(rating)}
      <span className="opacity-30">{"★".repeat(5 - rating)}</span>
    </span>
  );
}
