import ThemeToggle from "../components/ThemeToggle";

const NAV_LINKS = [
  { name: "Projects", href: "/#projects" },
  { name: "Playground", href: "/playground" },
  { name: "Skills", href: "/#skills" },
  { name: "Schedule", href: "/#schedule" },
  { name: "Contact", href: "/#contact" },
];

const Header = ({ onNavigate, currentPath = "/" }) => {
  const handleLinkClick = (e, href) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    if (onNavigate) {
      e.preventDefault();
      onNavigate(href);
    }
  };

  return (
    <header className="flex flex-wrap items-center justify-between gap-4 pt-10 pb-2 sm:pt-14">
      <a
        href="/"
        onClick={(e) =>
          handleLinkClick(e, currentPath === "/" ? "/#about" : "/")
        }
        className="inline-flex items-center gap-2 font-mono text-sm font-medium tracking-tight text-ink dark:text-chalk"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 256 256"
          width="20"
          height="20"
          aria-hidden="true"
          className="h-5 w-5 shrink-0"
        >
          <rect
            width="256"
            height="256"
            rx="56"
            className="fill-ink dark:fill-chalk"
          />
          <path
            d="M46 74h18l34 50 34-50h18v108h-18v-75l-34 49-34-49v75H46V74Zm146 0h18v108h-18v-45h-42v-18h42V74Z"
            className="fill-paper dark:fill-charcoal"
          />
        </svg>
        <span>mharisputras</span>
      </a>

      <div className="flex items-center gap-3 sm:gap-5">
        <nav
          aria-label="Primary navigation"
          className="flex flex-wrap items-center gap-x-3.5 gap-y-1 sm:gap-5"
        >
          {NAV_LINKS.map((link) => {
            const isActive =
              link.href === "/playground"
                ? currentPath.startsWith("/playground")
                : link.href.startsWith("/") &&
                  !link.href.includes("#") &&
                  currentPath === link.href;
            return (
              <a
                key={link.name}
                href={link.href}
                onClick={(e) => handleLinkClick(e, link.href)}
                aria-current={isActive ? "page" : undefined}
                className={`text-sm ${
                  isActive
                    ? "font-medium text-ink dark:text-chalk"
                    : "text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
                }`}
              >
                {link.name}
              </a>
            );
          })}
        </nav>

        <ThemeToggle />
      </div>
    </header>
  );
};

export default Header;
