import Image from "next/image";
import Link from "next/link";
import { caseStudyPath, type portfolioProjects } from "@/lib/portfolio";
import styles from "./portfolio.module.css";

type Project = (typeof portfolioProjects)[number];

export default function ProjectFeature({ project, detail = false }: { project: Project; detail?: boolean }) {
  const preview = detail ? undefined : project.screenshots[0];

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
      {preview ? (
        <div className={styles.desktopFrame}>
          <Image
            src={preview.src}
            width={preview.width}
            height={preview.height}
            alt={preview.alt}
            sizes="(max-width: 672px) 82vw, 420px"
          />
        </div>
      ) : (
        <dl className={styles.facts}>
          {project.facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}
