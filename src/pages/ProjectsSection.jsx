import CardProjects from "../components/CardProjects";
import queensImg from "../assets/QueensSolver.png";
import pcImg from "../assets/PC1.jpg";
import osImg from "../assets/OS.png";
import rplImg from "../assets/RPL.png";
import algeo1Img from "../assets/ALGEO1.png";
import algeo2Img from "../assets/ALGEO2.png";

const PROJECTS_DATA = [
  {
    title: "Minimal x86 OS",
    description:
      "Basic operating system in C with a custom kernel and low-level system handling.",
    tags: ["C", "x86", "OSDev", "QEMU"],
    link: "https://github.com/mhps-null/Operating-System",
    image: osImg,
  },
  {
    title: "Digital Library System",
    description:
      "Semantic book retrieval system using LSA and PCA for search and recommendation.",
    tags: ["Next.js", "FastAPI", "Docker", "Python"],
    link: "https://github.com/mhps-null/Semantic-Digital-Library",
    image: algeo2Img,
  },
  {
    title: "Queens LinkedIn Solver",
    description: "Desktop game solver implementing a brute-force algorithm.",
    tags: ["C++", "Qt", "CMake", "Ninja"],
    link: "https://github.com/mhps-null/Tucil1_13524053",
    image: queensImg,
  },
  {
    title: "Marketplace & Donation App",
    description:
      "Marketplace and donation platform built with MVC architecture and relational modeling.",
    tags: ["Flet", "PostgreSQL", "MVC"],
    link: "https://github.com/mhps-null/Software-Engineering-ITB",
    image: rplImg,
  },
  {
    title: "Matrix Computation System",
    description:
      "Linear algebra computation tool implementing core numerical methods.",
    tags: ["Java", "JavaFX", "Maven", "Scene Builder"],
    link: "https://github.com/mhps-null/Matrix-Computation-System",
    image: algeo1Img,
  },
  {
    title: "Built & Configured Custom PC",
    description:
      "Personally assembled and tuned AM5 desktop workstation — full parts list & build log.",
    tags: ["RTX 5070", "R7 9700X", "B650M-E WiFi"],
    link: "/custom-pc",
    image: pcImg,
  },
];

const ProjectsSection = ({ onNavigate }) => {
  return (
    <section
      id="projects"
      className="scroll-mt-12 grid grid-cols-1 gap-6 border-t border-rule pt-12 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10"
    >
      <div className="space-y-1">
        <h2 className="text-sm font-medium text-ink dark:text-chalk">
          Projects
        </h2>
        <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
          Selected software, systems, and hardware builds.
        </p>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-x-7 gap-y-10 sm:grid-cols-2">
        {PROJECTS_DATA.map((project) => (
          <CardProjects
            key={project.title}
            title={project.title}
            description={project.description}
            link={project.link}
            tags={project.tags}
            onNavigate={onNavigate}
            image={
              <img
                src={project.image}
                alt={project.title}
                width={640}
                height={400}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            }
          />
        ))}
      </div>
    </section>
  );
};

export default ProjectsSection;
