import Script from "next/script";
import ChatWidget from "@/components/chat/ChatWidget";

import Navbar from "@/components/layout/Navbar";

import Hero from "@/components/sections/Hero/Hero";
import DemoShowcase from "@/components/sections/DemoShowcase/DemoShowcase";
import WhyOatle from "@/components/sections/WhyOatle/WhyOatle";
import OurWork from "@/components/sections/OurWork/OurWork";
import FeaturedClient from "@/components/sections/FeaturedClient/FeaturedClient";
import GraphicDesign from "@/components/sections/GraphicDesign/GraphicDesign";
import Pricing from "@/components/sections/Pricing/Pricing";
import Process from "@/components/sections/Process/Process";
import FAQ from "@/components/sections/FAQ/FAQ";
import Contact from "@/components/sections/Contact/Contact";
import Footer from "@/components/sections/Footer/Footer";

export default function Home() {
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://oatle-technologies.co.za/#organization",
        name: "Oatle Technologies",
        url: "https://oatle-technologies.co.za/",
        description:
          "Oatle Technologies offers software development and design, from websites and custom applications to interfaces, invitations, cards, and promotional designs for businesses and special occasions in South Africa and beyond.",
        email: "oatle.technologies@gmail.com",
        sameAs: [
          "https://www.linkedin.com/in/ntombizodwa-moekwa-20b25a243",
        ],
      },
      {
        "@type": "WebSite",
        "@id": "https://oatle-technologies.co.za/#website",
        name: "Oatle Technologies",
        url: "https://oatle-technologies.co.za/",
        publisher: {
          "@id":
            "https://oatle-technologies.co.za/#organization",
        },
      },
    ],
  };

  return (
    <>
      <Script
        id="oatle-structured-data"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData),
        }}
      />

      <Navbar />

      <main>
        <Hero />
        <DemoShowcase />
        <OurWork />
        <FeaturedClient />
        <WhyOatle />
        <GraphicDesign />
        <Process />
        <Pricing />
        <FAQ />
        <Contact />
      </main>

      <Footer />
      <ChatWidget />
    </>
  );
}