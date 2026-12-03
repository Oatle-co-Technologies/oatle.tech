"use client";

import Image from "next/image";
import { useState, type KeyboardEvent } from "react";
import type { portfolioProjects } from "@/lib/portfolio";
import styles from "./portfolio.module.css";

type Screen = (typeof portfolioProjects)[number]["screenshots"][number];

export default function ScreenshotSlideshow({
  screens,
  label,
  compact = false,
}: {
  screens: readonly Screen[];
  label: string;
  compact?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const screen = screens[index];
  if (!screen) return null;

  const portrait = screen.height > screen.width;

  function step(direction: number) {
    setIndex((current) => (current + direction + screens.length) % screens.length);
  }

  function handleKey(event: KeyboardEvent<HTMLElement>) {
    if (screens.length < 2 || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  }

  return (
    <section
      className={compact ? `${styles.slideshow} ${styles.compactSlideshow}` : styles.slideshow}
      aria-label={label}
      aria-roledescription="carousel"
      onKeyDown={handleKey}
    >
      <figure>
        <div className={styles.slideStage}>
          <div className={portrait ? styles.phoneFrame : styles.desktopFrame}>
            <Image
              src={screen.src}
              width={screen.width}
              height={screen.height}
              alt={screen.alt}
              sizes={portrait ? (compact ? "150px" : "210px") : (compact ? "(max-width: 672px) 75vw, 420px" : "(max-width: 900px) 83vw, 800px")}
            />
          </div>
        </div>
        <figcaption className={styles.slideCaption} aria-live="polite" aria-atomic="true">
          <strong>{screen.title}</strong>
          <span className={styles.slideCount}>{index + 1} of {screens.length}</span>
          {!compact && <p>{screen.description}</p>}
        </figcaption>
      </figure>
      {screens.length > 1 && (
        <div className={styles.slideControls}>
          <button type="button" onClick={() => step(-1)} aria-label="Previous screenshot">‹</button>
          <div className={styles.slideIndicators} role="group" aria-label="Choose a screenshot">
            {screens.map((item, position) => (
              <button
                type="button"
                key={item.src}
                aria-label={`Show ${item.title}`}
                aria-current={position === index ? "true" : undefined}
                onClick={() => setIndex(position)}
              />
            ))}
          </div>
          <button type="button" onClick={() => step(1)} aria-label="Next screenshot">›</button>
        </div>
      )}
    </section>
  );
}
