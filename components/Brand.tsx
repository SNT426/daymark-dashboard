export function Mark() {
  return (
    <svg
      viewBox="0 0 36 36"
      width="33"
      height="33"
      fill="none"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#c4eaa7" />
      <path
        d="M7 23 18 7l11 16H7Zm5-2h12l-6-9-6 9Z"
        fill="#17241c"
        fillRule="evenodd"
      />
      <path d="M7 27h22M15 23l5-8" stroke="#17241c" strokeWidth="2" />
    </svg>
  );
}
export function Brand() {
  return (
    <div className="brand">
      <Mark />
      <strong>Daymark</strong>
      <span className="brand-divider" />
      <span className="brand-sub">Personal dashboard</span>
    </div>
  );
}
export function Lock() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" />
    </svg>
  );
}
