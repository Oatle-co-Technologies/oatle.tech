import Image from "next/image";
import Link from "next/link";
import { caseStudyPath, type portfolioProjects } from "@/lib/portfolio";
import ScreenshotSlideshow from "./ScreenshotSlideshow";
import styles from "./portfolio.module.css";

type Project = (typeof portfolioProjects)[number];

export default function ProjectFeature({ project, detail = false }: { project: Project; detail?: boolean }) {
  const title = project.logo ? (
    <Image
      className={styles.wordmark}
      src={project.logo.src}
      width={project.logo.width}
      height={project.logo.height}
      alt={project.name}
      sizes="(max-width: 672px) 70vw, 260px"
    />
  ) : project.name;

  return (
    <article className={styles.feature} data-project={project.slug}>
      <div>
        <p className={styles.category}>{project.category}</p>
        {detail ? <h1 id="case-title">{title}</h1> : <h3>{title}</h3>}
        <p className={styles.headline}>{project.headline}</p>
        <p>{project.description}</p>
        <div className={styles.actions}>
          {!detail && <Link className={styles.button} href={caseStudyPath(project.slug)}>Read the case study</Link>}
          <a className={detail ? styles.button : styles.secondary} href={project.liveUrl}>View Live Application</a>
        </div>
      </div>
      {!detail && project.screenshots.length ? (
        <ScreenshotSlideshow screens={project.screenshots} label={`${project.name} activity screenshots`} compact />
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
