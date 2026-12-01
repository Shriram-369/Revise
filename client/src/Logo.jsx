export default function Logo({ size = 32 }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} role="img" aria-label="Revise logo">
      <defs>
        <linearGradient id="revise-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f97316" /><stop offset="1" stopColor="#f59e0b" /></linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#revise-g)" />
      <path d="M32 16.5A15.5 15.5 0 1 1 18.58 24.25" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M22.6 17.3L24.2 27.5L13 21Z" fill="#fff" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M25.5 32.5L30.5 37.5L39 27" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
