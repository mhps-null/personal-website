import CardSkills from "../components/CardSkills";

const SKILLS_DATA = [
  {
    title: "Software Engineering",
    description: "Designing and building scalable software solutions.",
    skills: [
      "Python",
      "C",
      "C++",
      "C#",
      "JavaScript",
      "Java",
      "React",
      "Tailwind CSS",
    ],
  },
  {
    title: "PC Builder & Systems",
    description:
      "Assembling, configuring, and troubleshooting computer systems.",
    skills: [
      "PC Assembly",
      "Hardware Setup",
      "Troubleshooting",
      "BIOS Configuration",
      "OS Installation",
    ],
  },
  {
    title: "Game Development",
    description:
      "Developing games with structured logic and scene-based systems.",
    skills: [
      "Godot Engine",
      "GDScript",
      "Game Logic",
      "Scene Management",
      "State Machine",
    ],
  },
  {
    title: "Image & Video Editing",
    description:
      "Editing visual content with attention to composition and clarity.",
    skills: [
      "DaVinci Resolve",
      "Capcut",
      "Kdenlive",
      "GIMP",
      "Krita",
      "PicsArt",
    ],
  },
];

const SkillsSection = () => {
  return (
    <section
      id="skills"
      className="scroll-mt-12 grid grid-cols-1 gap-6 border-t border-rule pt-12 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10"
    >
      <div className="space-y-1">
        <h2 className="text-sm font-medium text-ink dark:text-chalk">Skills</h2>
        <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
          Curiosity-driven soft skills and structured engineering fundamentals.
        </p>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2">
        {SKILLS_DATA.map((item) => (
          <CardSkills key={item.title} {...item} />
        ))}
      </div>
    </section>
  );
};

export default SkillsSection;
