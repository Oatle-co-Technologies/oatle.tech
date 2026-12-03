import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/sections/Footer/Footer";
import ProjectFeature from "@/components/sections/OurWork/ProjectFeature";
import ScreenshotSlideshow from "@/components/sections/OurWork/ScreenshotSlideshow";
import styles from "@/components/sections/OurWork/portfolio.module.css";
import { caseStudyPath, portfolioProjects } from "@/lib/portfolio";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return portfolioProjects.map(({ slug }) => ({ slug }));
}

async function getProject(params: Props["params"]) {
  const { slug } = await params;
  const project = portfolioProjects.find((entry) => entry.slug === slug);
  if (!project) notFound();
  return project;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = await getProject(params);
  const title = `${project.name} Case Study`;
  const url = caseStudyPath(project.slug);
  return {
    title,
    description: project.description,
    alternates: { canonical: url },
    openGraph: { title, description: project.description, url },
    twitter: { title, description: project.description },
  };
}

export default async function CaseStudy({ params }: Props) {
  const project = await getProject(params);
  return (
    <>
      <Navbar />
      <main>
        <section aria-labelledby="case-title" className={styles.section}>
          <div className={styles.container}>
            <Link className={styles.back} href="/#work">Back to Our Work</Link>
            <ProjectFeature project={project} detail />
          </div>
        </section>
        {project.screenshots.length > 0 && (
          <section aria-labelledby="activity-heading" className={styles.gallery}>
            <div className={styles.container}>
              <h2 id="activity-heading">Inside {project.name}</h2>
              <ScreenshotSlideshow screens={project.screenshots} label={`${project.name} activity screenshots`} />
            </div>
          </section>
        )}
        <section aria-labelledby="scope-heading" className={styles.scope}>
          <div className={styles.container}>
            <h2 id="scope-heading">What we built</h2>
            <div className={styles.scopeGrid}>
              {project.scope.map((item) => (
                <article key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </article>
              ))}
            </div>
            <Link className="primary-button" href="/#contact">Start Your Project</Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
