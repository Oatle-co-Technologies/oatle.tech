"use client";

import Image from "next/image";
import { useState } from "react";
import { whatsappEnquiry } from "@/lib/whatsapp";
import GoldenHourAnimation from "./golden-hour-animation";
import MidnightAnimation from "./midnight-animation";
import TemplateAnimation from "./template-animation";
import styles from "./invitations.module.css";

type Design = { id: string; name: string; description: string };
type Format = "Static" | "Animated";

export default function InvitationGallery({ designs }: { designs: readonly Design[] }) {
  const [format, setFormat] = useState<Format>("Static");
  const [playback, setPlayback] = useState({ id: "", count: 0 });
  const animated = format === "Animated";

  return (
    <>
      <div className={styles.formats} role="group" aria-label="Invitation format">
        {(["Static", "Animated"] as const).map((option) => (
          <button key={option} type="button" aria-pressed={format === option}
            aria-controls="invitation-templates" onClick={() => { setFormat(option); setPlayback({ id: "", count: 0 }); }}>
            {option}
          </button>
        ))}
      </div>
      <section id="invitation-templates" className={styles.gallery} aria-label={format + " invitation templates"}>
        {designs.map((design) => {
          const playing = playback.id === design.id;
          const Animation = design.id === "midnight" ? MidnightAnimation
            : design.id === "gilded" ? GoldenHourAnimation : null;
          const path = `/design/birthday/${design.id}.webp`;
          const artwork = (
            <Image src={path} alt={design.name + " birthday invitation"}
              fill sizes="(max-width: 608px) 100vw, (max-width: 992px) 50vw, 390px" />
          );

          return (
            <article key={design.id} className={styles.card}>
              {animated ? (
                <button type="button" className={`${styles.artwork} ${styles.motionPreview}`}
                  aria-label={`${playing ? "Replay" : "Play"} animation for ${design.name}`}
                  onClick={() => setPlayback(({ count }) => ({ id: design.id, count: count + 1 }))}>
                  {!playing ? artwork : Animation
                    ? <Animation key={playback.count} />
                    : <TemplateAnimation key={playback.count} designId={design.id} />}
                  <span className={styles.playLabel}>
                    <span aria-hidden="true">▶</span> {playing ? "Replay" : "Play animation"}
                  </span>
                </button>
              ) : (
                <a className={styles.artwork} href={path} target="_blank"
                  rel="noopener noreferrer" aria-label={`Enlarge the ${design.name} invitation`}>
                  {artwork}
                </a>
              )}
              <div className={styles.cardInfo}>
                <h2>{design.name}</h2>
                <p>{design.description}</p>
                <a className={styles.choose}
                  href={whatsappEnquiry(`Hi Oatle, I’d like a quote for the ${format.toLowerCase()} version of the ${design.name} birthday invitation template.`)}
                  target="_blank" rel="noopener noreferrer" aria-label={`Choose ${design.name} in ${format.toLowerCase()} format and request a quote`}>
                  Choose this template
                </a>
              </div>
            </article>
          );
        })}
      </section>
    </>
  );
}
