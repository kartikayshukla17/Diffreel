import { useEffect } from "react";
// The kit first, as a layer, so it is bundled ahead of every component's CSS and any rule of ours beats it
import "../landing/kit.css";
// Then the parts every section shares, so a component's own CSS can add to them
import "../landing/parts.css";
import { useButtonLight } from "../landing/button-light";
import { EditorDemo } from "../landing/editor-demo";
import { Features } from "../landing/features";
import { Hero } from "../landing/hero";
import { PageTimeline } from "../landing/page-timeline";
import { SiteFooter } from "../landing/site-footer";
import { SiteHeader } from "../landing/site-header";
import { Statement } from "../landing/statement";
import { Steps } from "../landing/steps";
import { Waitlist } from "../landing/waitlist";
import type { Route } from "./+types/home";

const TITLE = "Diffreel: video editor for AI coding sessions";
const DESCRIPTION =
  "Diffreel turns an AI coding session into an edited video, with code, terminal, browser, voice and captions on one timeline.";

// Our own sheets, after the components' CSS. The kit is not here: it is a layer under all of them (landing/kit.css).
// sizes.css holds every scale, so a resize is made there once.
const STYLES = [
  "/assets/product/sizes.css",
  "/assets/product/theme.css",
  "/assets/product/product.css",
  "/assets/product/buttons.css",
  "/assets/product/landing.css",
];

const SCRIPTS = [
  "/assets/system.js",
  "/assets/motion/motion.js",
  "/assets/layout/layout.js",
  "/assets/product/player.js",
];

// Runs before first paint so the hero entrance starts hidden. The timeouts show everything even if a script fails.
const ENTER = `(c=>{c.add('m-enter','mo-js');setTimeout(()=>c.add('m-enter-done'),700);setTimeout(()=>c.add('mo-safe'),2500)})(document.documentElement.classList)`;

// A refresh always opens on the hero. Without this the browser, and then React Router, go back to where the
// page was, or down to the section still named in the address. A link to a section still goes there.
const OPEN = `(()=>{if(performance.getEntriesByType('navigation')[0]?.type!=='reload')return;history.scrollRestoration='manual';try{sessionStorage.removeItem('react-router-scroll-positions')}catch{}if(location.hash)history.replaceState(history.state,'',location.pathname+location.search)})()`;

export const links: Route.LinksFunction = () => STYLES.map((href) => ({ rel: "stylesheet", href }));

/** Where the site lives. Share cards need whole addresses */
const SITE = "https://diffreel.vercel.app";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: TITLE },
    { name: "description", content: DESCRIPTION },
    { property: "og:type", content: "website" },
    { property: "og:title", content: TITLE },
    {
      property: "og:description",
      content: "Turn an AI coding session into an edited video.",
    },
    { property: "og:url", content: SITE },
    // Whole addresses: LinkedIn and others do not read a path. Change `v` with the picture, or they keep the old one
    { property: "og:image", content: `${SITE}/share.jpg?v=2` },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    {
      property: "og:image:alt",
      content: "The Diffreel hero: a session cut into a short video in the editor",
    },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: `${SITE}/share.jpg?v=2` },
    { name: "theme-color", content: "#0b0c0e" },
    { name: "site-kind", content: "software" },
    { name: "page-type", content: "software" },
  ];
}

/**
 * The landing page's scripts edit the DOM directly, so they start only after React has hydrated.
 * They start once per page load: link to and from this page with `reloadDocument`.
 */
function useLandingScripts() {
  useEffect(() => {
    for (const src of SCRIPTS) {
      if (document.querySelector(`script[src="${src}"]`)) continue;
      const script = document.createElement("script");
      script.type = "module";
      script.src = src;
      script.async = false; // keep the order above
      document.body.append(script);
    }
  }, []);
}

export default function Home() {
  useLandingScripts();
  useButtonLight();

  return (
    <>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a constant from this file */}
      <script dangerouslySetInnerHTML={{ __html: `${OPEN};${ENTER}` }} />
      <script src="/assets/backgrounds/backgrounds.js" />
      <SiteHeader />
      <PageTimeline />
      <main id="top">
        <Hero />
        <Features />
        <EditorDemo />
        <Statement />
        <Steps />
        <Waitlist />
      </main>
      <SiteFooter />
    </>
  );
}
