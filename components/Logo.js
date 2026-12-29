export default function Logo({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4fd1c5" /><stop offset=".5" stopColor="#d67cf0" /><stop offset="1" stopColor="#ffd36b" /></linearGradient></defs>
      <rect x="3" y="6" width="15" height="21" rx="3" fill="#18255a" stroke="#f4b73f" strokeWidth="1.6" transform="rotate(-12 10 16)" />
      <rect x="13" y="5" width="15" height="21" rx="3" fill="url(#lg)" stroke="#fff" strokeWidth="1.6" transform="rotate(8 20 16)" />
      <path d="M20.5 11l1.4 3 3.2.4-2.4 2.2.7 3.2-2.9-1.7-2.9 1.7.7-3.2-2.4-2.2 3.2-.4z" fill="#101a3a" transform="rotate(8 20 16)" />
    </svg>
  );
}
