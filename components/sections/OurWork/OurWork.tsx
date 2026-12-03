import { portfolioProjects } from "@/lib/portfolio";
import ProjectFeature from "./ProjectFeature";
import styles from "./portfolio.module.css";

export default function OurWork() {
  return (
    <section id="work" aria-labelledby="work-heading" className={styles.section}>
      <div className={styles.container}>
        <p className={styles.eyebrow}>We Build Apps</p>
        <h2 id="work-heading">Our Work</h2>
        <p>See how we turn a product idea into software people can use.</p>
        <div className={styles.projects}>
          {portfolioProjects.map((project) => <ProjectFeature key={project.slug} project={project} />)}
        </div>
      </div>
    </section>
  );
}
