const CardProjects = ({
  image,
  title,
  description,
  link,
  tags = [],
  onNavigate,
}) => {
  const isInternal = Boolean(link && link.startsWith("/"));
  const isExternal = Boolean(link && !isInternal && link !== "#");

  const handleInternalClick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    if (onNavigate) {
      e.preventDefault();
      onNavigate(link);
    }
  };

  const mediaFrame = (
    <div className="aspect-[16/10] w-full overflow-hidden rounded-lg border border-rule bg-paper-subtle dark:border-rule-dark dark:bg-charcoal-subtle group-hover:border-ink-muted/50 dark:group-hover:border-chalk-muted/50">
      {image}
    </div>
  );

  return (
    <article className="group flex flex-col gap-3">
      {isExternal ? (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${title} repository`}
          className="block"
        >
          {mediaFrame}
        </a>
      ) : isInternal ? (
        <a
          href={link}
          onClick={handleInternalClick}
          aria-label={`View ${title} details`}
          className="block"
        >
          {mediaFrame}
        </a>
      ) : (
        mediaFrame
      )}

      <div className="space-y-1">
        {isExternal ? (
          <h3 className="text-[15.5px] font-medium text-ink dark:text-chalk">
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="editorial-link inline-flex items-baseline gap-1"
            >
              <span>{title}</span>
              <span
                className="text-xs text-ink-muted dark:text-chalk-muted"
                aria-hidden="true"
              >
                ↗
              </span>
            </a>
          </h3>
        ) : isInternal ? (
          <h3 className="text-[15.5px] font-medium text-ink dark:text-chalk">
            <a
              href={link}
              onClick={handleInternalClick}
              className="editorial-link inline-flex items-baseline gap-1"
            >
              <span>{title}</span>
              <span
                className="text-xs text-ink-muted dark:text-chalk-muted"
                aria-hidden="true"
              >
                →
              </span>
            </a>
          </h3>
        ) : (
          <h3 className="text-[15.5px] font-medium text-ink dark:text-chalk">
            {title}
          </h3>
        )}

        <p className="text-sm leading-relaxed text-ink-muted dark:text-chalk-muted">
          {description}
        </p>

        {tags.length > 0 && (
          <p className="pt-0.5 font-mono text-xs text-ink-muted/80 dark:text-chalk-muted/75">
            {tags.join(" · ")}
          </p>
        )}
      </div>
    </article>
  );
};

export default CardProjects;
