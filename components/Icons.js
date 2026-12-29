const P = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false' };
export const Icon = {
  search: () => <svg {...P}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>,
  album: () => <svg {...P}><rect x="4" y="3.5" width="16" height="17" rx="2.5" /><path d="M8 3.5v17M12 8.5h4M12 12h4" /></svg>,
  market: () => <svg {...P}><path d="M4 9.5l1.5-5h13L20 9.5M4 9.5V20h16V9.5M4 9.5h16" /><path d="M9.5 20v-5h5v5" /></svg>,
  swap: () => <svg {...P}><path d="M5 8h13M15 4.5L18.5 8 15 11.5M19 16H6M9 12.5L5.5 16 9 19.5" /></svg>,
  user: () => <svg {...P}><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20c.8-3.6 3.7-5.5 7.5-5.5s6.7 1.9 7.5 5.5" /></svg>,
  check: () => <svg {...P} strokeWidth="2.4"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
};
