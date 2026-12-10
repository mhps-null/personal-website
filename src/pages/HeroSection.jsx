import profileImg from "../assets/Haris.png";
import {
  formatRelativeTime,
  useGithubTelemetry,
} from "../services/githubTelemetry";

const SOCIALS = [
  { name: "GitHub", href: "https://github.com/mhps-null" },
  { name: "LinkedIn", href: "https://linkedin.com/in/mharisputras" },
  {
    name: "Email",
    href: "https://mail.google.com/mail/?view=cm&to=mharisputras.work@gmail.com",
  },
];

const HeroSection = ({ onNavigate }) => {
  const { data, status } = useGithubTelemetry();
  const latestItem = data?.pulse?.[0];

  const handlePlaygroundClick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    if (onNavigate) {
      e.preventDefault();
      onNavigate("/playground");
    }
  };

  const renderTelemetrySummary = () => {
    if (data && latestItem) {
      const timeAgo = formatRelativeTime(latestItem.date);
      const total = data.summary?.totalContributions;
      return (
        <>
          <span className="text-ink dark:text-chalk">live</span>
          {" · "}
          <span>{latestItem.repoShort}</span>
          {timeAgo ? ` · ${timeAgo}` : ""}
          {typeof total === "number" ? ` · ${total} contributions/yr` : ""}
        </>
      );
    }
    if (status === "loading") {
      return <span>syncing github telemetry…</span>;
    }
    return <span>github telemetry · preview &amp; setup</span>;
  };
  return (
    <section
      id="about"
      className="scroll-mt-12 grid grid-cols-1 items-start gap-6 md:grid-cols-[190px_1fr] md:gap-10"
    >
      <div className="flex items-center gap-4 md:block">
        <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-rule bg-paper-subtle dark:border-rule-dark dark:bg-charcoal-subtle sm:h-28 sm:w-28 md:h-44 md:w-44">
          <img
            src={profileImg}
            alt="Portrait of Muhammad Haris Putra Sulastianto"
            width={176}
            height={176}
            loading="eager"
            fetchPriority="high"
            className="h-full w-full object-cover"
          />
        </div>
        <div className="md:hidden">
          <p className="text-lg font-medium tracking-[-0.015em] text-ink dark:text-chalk">
            Muhammad Haris Putra Sulastianto
          </p>
          <p className="text-sm text-ink-muted dark:text-chalk-muted">
            Computer Science, ITB
          </p>
        </div>
      </div>

      <div className="max-w-[65ch] space-y-5">
        <div className="hidden space-y-1 md:block">
          <h1 className="text-2xl font-medium tracking-[-0.02em] text-ink dark:text-chalk">
            Muhammad Haris Putra Sulastianto
          </h1>
          <p className="text-sm text-ink-muted dark:text-chalk-muted">
            Computer Science, Institut Teknologi Bandung
          </p>
        </div>

        <h1 className="sr-only md:hidden">
          Muhammad Haris Putra Sulastianto — Computer Science, Institut
          Teknologi Bandung
        </h1>

        <div className="space-y-4 text-[15.5px] leading-[1.72] text-ink/90 dark:text-chalk/90">
          <p>
            <em className="font-serif text-[17.5px] text-ink dark:text-chalk">
              Building software, games, and computer systems.
            </em>{" "}
            A Computer Science student at Institut Teknologi Bandung, pursuing
            what excites me and giving my best in every endeavor — from
            low-level x86 kernels and desktop solvers to full-stack web tools
            and custom PC hardware.
          </p>

          <p className="text-ink-muted dark:text-chalk-muted">
            You can browse selected work below,{" "}
            <a
              href="#schedule"
              className="editorial-link text-ink dark:text-chalk"
            >
              schedule a meeting
            </a>{" "}
            directly on my calendar, or find me on{" "}
            {SOCIALS.map((social, index) => (
              <span key={social.name}>
                <a
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="editorial-link text-ink dark:text-chalk"
                >
                  {social.name}
                </a>
                {index === 0 ? ", " : index === 1 ? ", and " : "."}
              </span>
            ))}
          </p>

          <div className="pt-1">
            <a
              href="/playground"
              onClick={handlePlaygroundClick}
              className="group inline-flex max-w-full items-center gap-2 rounded-md border border-rule bg-paper-subtle/50 px-2.5 py-1.5 font-mono text-[11.5px] text-ink-muted hover:border-ink-muted/60 hover:text-ink dark:border-rule-dark dark:bg-charcoal-subtle/50 dark:text-chalk-muted dark:hover:border-chalk-muted/60 dark:hover:text-chalk"
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  data
                    ? "bg-emerald-500"
                    : status === "loading"
                      ? "bg-ink-muted animate-pulse dark:bg-chalk-muted"
                      : "bg-amber-500"
                }`}
                aria-hidden="true"
              />
              <span className="truncate">{renderTelemetrySummary()}</span>
              <span
                className="shrink-0 text-ink dark:text-chalk"
                aria-hidden="true"
              >
                →
              </span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
