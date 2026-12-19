import { CAT } from '../data/meta';
import type { CatId } from '../types';

export function CatIcon({ cat, size = 20 }: { cat: CatId; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d={CAT[cat].icon} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const PATHS = {
  close: 'M6 6l12 12M18 6L6 18',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13zM15.5 15.5L21 21',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  copy: 'M8 8h11v11H8zM5 16V5h11',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  home: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  list: 'M4 6h16M4 12h16M4 18h16',
  clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 7v5l3.5 2',
  out: 'M14 5h5v5M19 5l-8 8M18 14v5H5V6h5',
  warn: 'M12 3L2.5 20h19zM12 10v4.5M12 17.2v.3',
  pin: 'M12 3l7 7-7 11-7-11z',
  eye: 'M2.5 12s3.6-6 9.5-6 9.5 6 9.5 6-3.6 6-9.5 6-9.5-6-9.5-6zM12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
  eyeoff: 'M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c5.9 0 9.5 6 9.5 6a16 16 0 0 1-2.6 3.2M6.3 7.6A16 16 0 0 0 2.5 12s3.6 6 9.5 6a9 9 0 0 0 4.1-1',
  chev: 'M9 6l6 6-6 6',
  grid: 'M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16',
  route: 'M6 15.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5zM18 3.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5zM8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M9 6v12M15 6v12',
  menu: 'M4 6h16M4 12h16M4 18h10',
  side: 'M4 4h16v16H4zM10 4v16',
  city: 'M3 21h18M5 21V10h5v11M10 21V4h6v17M16 21v-8h4v8M12.5 7.5h1M12.5 11h1M12.5 14.5h1M7 13h1M7 16.5h1'
} as const;

export function Ico({ name, size = 18 }: { name: keyof typeof PATHS; size?: number }) {
  const filled = name === 'star' || name === 'pin' || name === 'play';
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d={PATHS[name]} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
