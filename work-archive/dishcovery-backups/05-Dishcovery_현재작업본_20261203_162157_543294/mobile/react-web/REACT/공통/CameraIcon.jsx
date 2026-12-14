export default function CameraIcon({ className = '', lensRadius = 5 }) {
  return (
    <svg
      className={'camera-icon ' + className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 6h4l1-2.5A2 2 0 0 1 10 2h4a2 2 0 0 1 2 1.5L17 6h4a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z" />
      <circle cx="12" cy="13" r={lensRadius} />
      <circle cx="19.5" cy="9" r=".8" fill="currentColor" stroke="none" />
    </svg>
  );
}
