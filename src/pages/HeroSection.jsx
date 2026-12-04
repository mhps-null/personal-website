import profileImg from "../assets/Haris.png";

const SOCIALS = [
  { name: "GitHub", href: "https://github.com/mhps-null" },
  { name: "LinkedIn", href: "https://linkedin.com/in/mharisputras" },
  {
    name: "Email",
    href: "https://mail.google.com/mail/?view=cm&to=mharisputras.work@gmail.com",
  },
];

const HeroSection = () => {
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
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
