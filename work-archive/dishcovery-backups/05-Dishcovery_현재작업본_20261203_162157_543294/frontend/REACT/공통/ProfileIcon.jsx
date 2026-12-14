import { useEffect, useState } from 'react';

export const PROFILE_ICON_KEY = 'kfoodProfileIcon';

export const PROFILE_ICON_COLORS = [
  { id: 'wood', label: '나무색' },
  { id: 'terracotta', label: '적갈색' },
  { id: 'pine', label: '솔잎색' },
];

export const PROFILE_ICON_OPTIONS = PROFILE_ICON_COLORS.flatMap(color =>
  [1, 2, 3].map(variant => ({
    id: `${color.id}-${variant}`,
    color: color.id,
    variant,
  })),
);

function readProfileIcon() {
  try {
    const saved = localStorage.getItem(PROFILE_ICON_KEY);
    return PROFILE_ICON_OPTIONS.some(option => option.id === saved) ? saved : 'wood-1';
  } catch {
    return 'wood-1';
  }
}

export function saveProfileIcon(icon) {
  const nextIcon = PROFILE_ICON_OPTIONS.some(option => option.id === icon) ? icon : 'wood-1';
  try { localStorage.setItem(PROFILE_ICON_KEY, nextIcon); } catch { /* Keep the current in-memory selection. */ }
  window.dispatchEvent(new CustomEvent('kfood-profile-icon-updated', { detail: { icon: nextIcon } }));
}

export function useProfileIcon() {
  const [icon, setIcon] = useState(readProfileIcon);

  useEffect(() => {
    const syncIcon = event => {
      const nextIcon = event?.detail?.icon || readProfileIcon();
      setIcon(PROFILE_ICON_OPTIONS.some(option => option.id === nextIcon) ? nextIcon : 'wood-1');
    };
    window.addEventListener('kfood-profile-icon-updated', syncIcon);
    window.addEventListener('storage', syncIcon);
    return () => {
      window.removeEventListener('kfood-profile-icon-updated', syncIcon);
      window.removeEventListener('storage', syncIcon);
    };
  }, []);

  return icon;
}

function getOption(icon) {
  return PROFILE_ICON_OPTIONS.find(option => option.id === icon) || PROFILE_ICON_OPTIONS[0];
}

export function ProfileIconGlyph({ icon = 'wood-1' }) {
  const { variant } = getOption(icon);
  const art = variant === 2
    ? <><path d="M15 27c0-12 7-20 17-20s17 8 17 20v5H15z" fill="currentColor" stroke="none" /><circle cx="32" cy="29" r="13" /><path d="M8 59c2-13 10-20 24-20s22 7 24 20" /></>
    : variant === 3
      ? <><path d="M19 24c1-10 6-17 13-17s12 7 13 17v9H19z" fill="currentColor" stroke="none" /><circle cx="32" cy="29" r="12" /><path d="M8 59c2-13 10-20 24-20s22 7 24 20" /><rect x="19" y="25" width="10" height="7" rx="3" /><rect x="35" y="25" width="10" height="7" rx="3" /><path d="M29 28h6" /></>
      : <><circle cx="32" cy="25" r="13" /><path d="M8 59c2-14 10-21 24-21s22 7 24 21" /></>;

  return <svg className="profile-icon-glyph" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{art}</svg>;
}

export function ProfileAvatar({ className = '', icon: iconOverride }) {
  const savedIcon = useProfileIcon();
  const icon = iconOverride || savedIcon;
  const { color } = getOption(icon);
  return <span className={`profile-avatar has-profile-icon profile-avatar--${color} ${className}`.trim()} aria-hidden="true"><ProfileIconGlyph icon={icon} /></span>;
}
