import type { Metadata } from "next";
import Link from "next/link";
import { whatsappEnquiry } from "@/lib/whatsapp";
import InvitationGallery from "./invitation-gallery";
import styles from "./invitations.module.css";

export const metadata: Metadata = {
  title: "Birthday invitation templates",
  description: "Browse personalised birthday invitation designs from Oatle Technologies or request a custom invitation.",
  alternates: { canonical: "/design/birthday-invitations" },
};

const designs = [
  { id: "midnight", name: "Midnight Toast", description: "Black, champagne gold and an oval portrait." },
  { id: "gilded", name: "Golden Hour", description: "Gold stars, a metallic milestone number and a framed portrait." },
  { id: "party", name: "Pop Party", description: "Bubblegum pink, cobalt balloons and party bunting." },
  { id: "royal", name: "Royal Portrait", description: "Navy and gold with a portrait and a full event schedule." },
  { id: "confetti", name: "Pink Confetti", description: "An asymmetric layout with oversized confetti." },
  { id: "blush", name: "Pretty in Pink", description: "Bright pink, a centred portrait and flowing script." },
  { id: "floral", name: "Flower Pop", description: "Colour-blocked flowers and graphic shapes." },
  { id: "disco", name: "Studio Disco", description: "Cherry-red lettering and a silver mirror ball on deep plum." },
  { id: "citrus", name: "Citrus Garden", description: "Painted oranges and blossoms on ivory with olive-green lettering." },
] as const;

export default function BirthdayInvitations() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/#graphic-design" className={styles.brand}>Oatle Technologies</Link>
        <Link href="/#graphic-design" className={styles.back}>Back to design</Link>
      </header>
      <section className={styles.intro} aria-labelledby="invitation-heading">
        <h1 id="invitation-heading">Birthday invitations</h1>
        <p>Choose a design and we’ll personalise it with your name, age, event details and photo where shown. These previews use sample details.</p>
      </section>
      <InvitationGallery designs={designs} />
      <section className={styles.custom} aria-labelledby="custom-heading">
        <div>
          <h2 id="custom-heading">Want a design from scratch?</h2>
          <p>Tell us your theme and what you have in mind. We’ll send a separate quote for a custom invitation.</p>
        </div>
        <a className={styles.choose} href={whatsappEnquiry("Hi Oatle, I’d like a quote for a custom birthday invitation designed from scratch.")}
          target="_blank" rel="noopener noreferrer">Request a custom quote</a>
      </section>
    </main>
  );
}
