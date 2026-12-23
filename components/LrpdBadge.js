export default function LrpdBadge({ size = 48 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="50" r="48" fill="#1e3a8a" stroke="#fbbf24" strokeWidth="3" />
      <circle cx="50" cy="50" r="40" fill="none" stroke="#fbbf24" strokeWidth="1.5" />
      <text x="50" y="32" textAnchor="middle" fill="#fbbf24" fontSize="8" fontWeight="bold" fontFamily="sans-serif">LITTLE ROCK</text>
      <text x="50" y="44" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="bold" fontFamily="sans-serif">POLICE</text>
      <text x="50" y="56" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="bold" fontFamily="sans-serif">DEPARTMENT</text>
      <text x="50" y="72" textAnchor="middle" fill="#fbbf24" fontSize="7" fontWeight="bold" fontFamily="sans-serif">ARKANSAS</text>
      <path d="M50 18 L53 24 L59 24 L54 28 L56 34 L50 30 L44 34 L46 28 L41 24 L47 24 Z" fill="#fbbf24" />
    </svg>
  );
}
