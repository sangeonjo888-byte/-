export default function PhotoStackIcon({ className = '' }) {
  return (
    <svg
      className={'photo-stack-icon ' + className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="7" y="3.5" width="14" height="14" rx="1.8" />
      <circle cx="11.3" cy="7.8" r="1.1" />
      <path d="m8.5 15 3.1-3.5 2.2 2 2.7-3 3 4.5" />
      <path d="M4.5 7.5v11a2 2 0 0 0 2 2h11" />
    </svg>
  );
}
