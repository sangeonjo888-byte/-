function HanokRoofMark() {
  return (
    <svg viewBox="0 0 64 24" aria-hidden="true" focusable="false">
      <path key="roof-outline" d="M1 14.5c7-.2 13-3.4 19-9.8 1.3-1.4 3.2-.7 3.5 1.2 4.4 2.2 12.6 2.2 17 0 .3-1.9 2.2-2.6 3.5-1.2 6 6.4 12 9.6 19 9.8-7.6.8-14.2-1.2-20-5-5.9 3-18.1 3-24 0-5.8 3.8-12.4 5.8-20 5Z" />
      <path key="roof-detail" className="brand-title-roof-detail" d="M19.5 11.8 17.4 17m14.6-5.2v6m12.6-6 2.1 5.2" />
    </svg>
  );
}

export default function BrandTitle({ children = 'K-Food Lens' }) {
  return (
    <span className="brand-title-mark">
      <HanokRoofMark key="brand-roof-left" />
      <span key="brand-name" className="brand-title-text brand-lockup" lang="en" translate="no">{children}</span>
      <HanokRoofMark key="brand-roof-right" />
    </span>
  );
}
