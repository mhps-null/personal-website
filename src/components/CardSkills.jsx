const CardSkills = ({ title, description, skills }) => {
  return (
    <div className="space-y-1.5">
      <h3 className="text-[15px] font-medium text-ink dark:text-chalk">
        {title}
      </h3>
      <p className="text-sm leading-relaxed text-ink-muted dark:text-chalk-muted">
        {description}
      </p>
      <p className="pt-1 font-mono text-xs leading-relaxed text-ink/75 dark:text-chalk/75">
        {skills.join(", ")}
      </p>
    </div>
  );
};

export default CardSkills;
