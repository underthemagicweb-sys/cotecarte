// État vide accueillant : une pochette vide, un message clair et une action.
export default function Empty({ title, children }) {
  return (
    <div className="empty">
      <svg className="emptyicon" viewBox="0 0 56 76" aria-hidden="true" focusable="false">
        <rect x="3" y="3" width="50" height="70" rx="6" fill="none" stroke="#cfc8b6" strokeWidth="2.5" strokeDasharray="6 5" />
        <path d="M28 26v24M16 38h24" stroke="#cfc8b6" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  );
}
