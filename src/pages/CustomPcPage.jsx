import pcInteriorImg from "../assets/PC1.jpg";
import pcPartsImg from "../assets/PC2.jpg";

const CORE_SPECS = [
  {
    label: "CPU",
    value: "AMD Ryzen 7 9700X",
    note: "AM5",
  },
  {
    label: "GPU",
    value: "Palit GeForce RTX 5070 GamingPro",
  },
  {
    label: "Motherboard",
    value: "ASUS TUF Gaming B650M-E WiFi",
    note: "mATX",
  },
  {
    label: "Memory",
    value: "Team T-Force Delta RGB DDR5",
    note: "32 GB (2×16 GB) · 6000 MHz",
  },
  {
    label: "Storage",
    value: "MSI SPATIUM M480 PRO",
    note: "2 TB · PCIe 4.0 NVMe",
  },
  {
    label: "CPU Cooler",
    value: "DeepCool AG400 PLUS",
    note: "Dual-fan air cooler",
  },
  {
    label: "Power Supply",
    value: "ADATA XPG Core Reactor II 750W",
    note: "80+ Gold · Modular",
  },
  {
    label: "Case",
    value: "Ocypus Gamma C70 White",
  },
];

const PERIPHERALS = [
  {
    label: "Monitor",
    value: "Skyworth H24G30Q",
  },
  {
    label: "Keyboard",
    value: "VortexSeries Mono 100 White",
  },
  {
    label: "Mouse",
    value: "VortexSeries Oni R1",
  },
  {
    label: "Chair",
    value: "Oxihom FM7217",
    note: "Ergonomic mesh",
  },
];

function SpecSection({ title, subtitle, items }) {
  return (
    <section className="grid grid-cols-1 gap-6 border-t border-rule pt-10 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10">
      <div className="space-y-1">
        <h2 className="text-sm font-medium text-ink dark:text-chalk">
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
            {subtitle}
          </p>
        )}
      </div>

      <dl className="min-w-0 divide-y divide-rule border-b border-rule dark:divide-rule-dark dark:border-rule-dark">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex flex-col gap-0.5 py-3 first:pt-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
          >
            <dt className="w-32 shrink-0 text-sm text-ink-muted dark:text-chalk-muted">
              {item.label}
            </dt>
            <dd className="flex flex-1 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm text-ink dark:text-chalk">
              <span className="font-medium">{item.value}</span>
              {item.note && (
                <span className="font-mono text-xs text-ink-muted dark:text-chalk-muted">
                  {item.note}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const CustomPcPage = ({ onNavigate }) => {
  const handleBack = (e, target) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigate(target);
  };

  return (
    <article className="space-y-14">
      <header className="grid grid-cols-1 gap-6 md:grid-cols-[190px_1fr] md:gap-10">
        <div>
          <a
            href="/"
            onClick={(e) => handleBack(e, "/")}
            className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
          >
            <span aria-hidden="true">←</span>
            <span>Back</span>
          </a>
        </div>

        <div className="max-w-[65ch] space-y-4">
          <div className="space-y-1.5">
            <h1 className="text-xl font-medium tracking-[-0.02em] text-ink dark:text-chalk">
              Built &amp; Configured Custom PC
            </h1>
            <p className="font-mono text-xs text-ink-muted dark:text-chalk-muted">
              July 2025 · AM5 Workstation
            </p>
          </div>

          <p className="text-[15.5px] leading-[1.72] text-ink/90 dark:text-chalk/90">
            <em className="font-serif text-[17.5px] text-ink dark:text-chalk">
              Assembled and tuned from the ground up.
            </em>{" "}
            Selected every component for sustained compilation, systems work,
            video editing, and gaming — balancing thermal headroom, quiet air
            cooling, and clean airflow inside a compact white chassis.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[190px_1fr] md:gap-10">
        <div className="hidden md:block" aria-hidden="true" />
        <figure className="space-y-2.5">
          <div className="overflow-hidden rounded-lg border border-rule bg-paper-subtle dark:border-rule-dark dark:bg-charcoal-subtle">
            <img
              src={pcInteriorImg}
              alt="Completed custom PC interior showing DeepCool AG400 PLUS air cooler, Team T-Force DDR5 memory, and Palit GeForce RTX 5070 GamingPro"
              width={1200}
              height={900}
              loading="eager"
              fetchPriority="high"
              className="h-auto w-full object-cover"
            />
          </div>
          <figcaption className="text-xs text-ink-muted dark:text-chalk-muted">
            Completed interior build — DeepCool AG400 PLUS, Team T-Force Delta
            DDR5, and Palit RTX 5070 GamingPro inside the Ocypus Gamma C70
            White.
          </figcaption>
        </figure>
      </div>

      <SpecSection
        title="Core Hardware"
        subtitle="Primary workstation internals."
        items={CORE_SPECS}
      />

      <SpecSection
        title="Peripherals & Desk"
        subtitle="Display, input, and ergonomics."
        items={PERIPHERALS}
      />

      <section className="grid grid-cols-1 gap-6 border-t border-rule pt-10 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10">
        <div className="space-y-1">
          <h2 className="text-sm font-medium text-ink dark:text-chalk">
            Build Day
          </h2>
          <p className="font-mono text-xs text-ink-muted dark:text-chalk-muted">
            July 12, 2025
          </p>
        </div>

        <div className="space-y-8">
          <figure className="space-y-2.5">
            <div className="overflow-hidden rounded-lg border border-rule bg-paper-subtle dark:border-rule-dark dark:bg-charcoal-subtle">
              <img
                src={pcPartsImg}
                alt="Component boxes laid out before assembly including Palit RTX 5070, ASUS TUF B650M-E WiFi, XPG Core Reactor II 750W, MSI SPATIUM M480 PRO, Team T-Force DDR5, and DeepCool AG400 PLUS"
                width={1200}
                height={1600}
                loading="lazy"
                decoding="async"
                className="h-auto w-full"
              />
            </div>
            <figcaption className="text-xs text-ink-muted dark:text-chalk-muted">
              Component boxes checked before assembly.
            </figcaption>
          </figure>

          <a
            href="/#projects"
            onClick={(e) => handleBack(e, "/#projects")}
            className="editorial-link inline-block text-sm text-ink dark:text-chalk"
          >
            ← Back to all projects
          </a>
        </div>
      </section>
    </article>
  );
};

export default CustomPcPage;
