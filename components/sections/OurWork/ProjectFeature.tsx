import Link from "next/link";
import { caseStudyPath, type portfolioProjects } from "@/lib/portfolio";
import styles from "./portfolio.module.css";

type Project = (typeof portfolioProjects)[number];

export default function ProjectFeature({ project, detail = false }: { project: Project; detail?: boolean }) {
  return (
    <article className={styles.feature}>
      <div>
        <p className={styles.category}>{project.category}</p>
        {detail ? <h1 id="case-title">{project.name}</h1> : <h3>{project.name}</h3>}
        <p className={styles.headline}>{project.headline}</p>
        <p>{project.description}</p>
        <div className={styles.actions}>
          {!detail && <Link className={styles.button} href={caseStudyPath(project.slug)}>Read the case study</Link>}
          <a className={detail ? styles.button : styles.secondary} href={project.liveUrl}>View Live Application</a>
        </div>
      </div>
      <dl className={styles.facts}>
        {project.facts.map((fact) => (
          <div key={fact.label}>
            <dt>{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
