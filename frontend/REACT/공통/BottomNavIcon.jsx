const iconShapes = {
  journal: <><rect x="6" y="3" width="13" height="18" rx="2" /><path d="M4 7h4M4 12h4M4 17h4M12 8h4m-4 4h4" /></>,
  food: <><circle cx="10.8" cy="10.8" r="6.2" /><path d="m15.4 15.4 4.5 4.5" /></>,
  book: <><path d="M4 5.5c4.2-.9 7-.3 8 1.3v13c-1.2-1.5-3.8-2.1-8-1.3v-13Z" /><path d="M20 5.5c-4.2-.9-7-.3-8 1.3v13c1.2-1.5 3.8-2.1 8-1.3v-13Z" /></>,
  challenge: <><path d="M7 3h10v3h-2v3h3v3h-2v6h2v3H6v-3h2v-6H6V9h3V6H7z" /><path d="M5 21h14" /></>,
  home: <><path d="m3.5 10.5 8.5-7 8.5 7" /><path d="M5.5 9.5v11h13v-11M9 20.5v-7h6v7" /></>,
  store: <><path d="M4 8.5h16v12H4z" /><path d="M3 8.5 5 4h14l2 4.5M8 8.5v12m8-12v12" /></>,
  map: <><path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2z" /><path d="M9 3v16m6-14v16" /></>
};

export default function BottomNavIcon({ name }) {
  return (
    <svg
      className="bottom-nav-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {iconShapes[name]}
    </svg>
  );
}
