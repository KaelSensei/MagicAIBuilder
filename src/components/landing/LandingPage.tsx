import { Capabilities } from "./Capabilities";
import { FinalCta } from "./FinalCta";
import { Hero } from "./Hero";
import { LandingFooter } from "./LandingFooter";
import { LandingNavbar } from "./LandingNavbar";

/**
 * The public home page. Rendered on the server: only the bar, the hand and the
 * call to action run in the browser.
 *
 * @returns the full landing document
 */
export function LandingPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
      <LandingNavbar />
      <main id="main-content">
        <Hero />
        <Capabilities />
        <FinalCta />
      </main>
      <LandingFooter />
    </div>
  );
}
