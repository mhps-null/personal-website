const Footer = () => {
  return (
    <footer className="flex items-center justify-between border-t border-rule py-8 text-xs text-ink-muted dark:border-rule-dark dark:text-chalk-muted">
      <span>Muhammad Haris Putra Sulastianto</span>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="hover:text-ink dark:hover:text-chalk"
        >
          Top ↑
        </button>
        <span className="font-mono">{new Date().getFullYear()}</span>
      </div>
    </footer>
  );
};

export default Footer;
