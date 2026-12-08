import type { SVGProps } from 'react';

type IconName = 'arrow-right' | 'arrow-up-right' | 'reset' | 'check' | 'plus' | 'minus' | 'close' | 'expand' | 'desk' | 'chair' | 'accessories' | 'bag' | 'sun' | 'copy' | 'download' | 'chevron-left' | 'chevron-right' | 'info' | 'location' | 'orbit' | 'walk' | 'decor' | 'storage' | 'lounge' | 'coffee';

const paths: Record<IconName, React.ReactNode> = {
  'arrow-right': <><path d="M4 12h15"/><path d="m13 6 6 6-6 6"/></>,
  'arrow-up-right': <><path d="M7 17 17 7"/><path d="M7 7h10v10"/></>,
  reset: <><path d="M3 11a9 9 0 1 1 2.5 6.5"/><path d="M3 4v7h7"/></>,
  check: <path d="m5 12 4 4 10-10"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  minus: <path d="M5 12h14"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  expand: <path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>,
  desk: <path d="M3 8h18v3H3zm2 3v9m14-9v9M7 5h10"/>,
  chair: <><rect x="7" y="3" width="10" height="10" rx="2"/><path d="M5 13h14v3H5zM12 16v5m-5 0h10"/></>,
  accessories: <><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4m-5 0h10"/></>,
  bag: <><rect x="5" y="7" width="14" height="14" rx="2"/><path d="M9 7V5a3 3 0 0 1 6 0v2"/></>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>,
  download: <><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></>,
  'chevron-left': <path d="m15 5-7 7 7 7"/>,
  'chevron-right': <path d="m9 5 7 7-7 7"/>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
  orbit: <><ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-30 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(60 12 12)"/><circle cx="12" cy="12" r="1.6"/></>,
  walk: <><circle cx="13" cy="4" r="2"/><path d="m10 22 2-7 4 3 1 4M12 15l1-6 3 3 4 1M13 9l-4 3-3 1M12 15l-5 6"/></>,
  decor: <><path d="M7 21h10M12 21V9m0 4C4 13 4 5 4 5s8 0 8 8Zm0 2c8 0 8-8 8-8s-8 0-8 8Z"/></>,
  storage: <><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 10h16M4 16h16M10 6h4m-4 7h4m-4 6h4"/></>,
  lounge: <><path d="M5 13V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5M4 13H2v6h20v-6h-2m-14 0h12M5 19v2m14-2v2"/></>,
  coffee: <><path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Zm13 1h3a2 2 0 0 1 0 4h-3M3 21h17M8 3v2m4-2v2"/></>,
  location: <><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
};

export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" {...props}>{paths[name]}</svg>;
}
