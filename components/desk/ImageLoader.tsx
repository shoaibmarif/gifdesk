/** An empty picture that shimmers while a tool or its sample gets ready. */
export const ImageLoader = ({ label = "Loading" }: { label?: string }) => (
  <div className="gd-loading" role="status">
    <svg viewBox="0 0 24 24" width="72" height="72" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.5" y="4" width="19" height="16" rx="2" />
      <circle cx="8" cy="9.5" r="1.8" />
      <path d="m3 18 5.5-5 3.5 3 4-4.5 5.5 5.5" />
    </svg>
    <span className="tk-sr-only">{label}</span>
  </div>
);
