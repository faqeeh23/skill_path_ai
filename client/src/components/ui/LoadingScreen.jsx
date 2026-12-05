export default function LoadingScreen({ fullPage = false, message = "Loading page…" }) {
  return (
    <div className={fullPage ? "site-loading site-loading--full" : "site-loading"} role="status">
      <div className="site-loading-content">
        {fullPage && <span className="site-loading-brand" aria-hidden="true">SkillPath AI</span>}
        <span>{message}</span>
        <span className="site-loading-track" aria-hidden="true" />
      </div>
    </div>
  );
}
