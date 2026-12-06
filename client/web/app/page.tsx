"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Button, Grain, Logo } from "@/components/ui";
import { themeLight } from "@/lib/theme";
import { VectorField } from "@/components/landing/VectorField";
import { Cascade } from "@/components/landing/Cascade";
import { FeatureVignette } from "@/components/landing/FeatureVignettes";
import { ReflowDemo } from "@/components/landing/ReflowDemo";
import { TeaserVideo } from "@/components/landing/TeaserVideo";
import { Copyright } from "@/components/landing/Copyright";
import { padTwo } from "@/utils/timeFormatting";
import { EXTRAS, FEATURES, SECTIONS, SHOTS } from "./_lib/landingCopy";
import {
  page,
  hero,
  heroScrim,
  heroNav,
  heroWordmark,
  navActions,
  heroSignIn,
  heroContent,
  heroHeadline,
  heroSubhead,
  heroCta,
  heroCtaNote,
  pillNav,
  pillNavVisible,
  pillNavSecondary,
  pillNavWordmark,
  leadSection,
  leadInner,
  leadText,
  leadEmphasis,
  leadVideoFigure,
  prose,
  proseSection,
  proseSectionDark,
  proseGrid,
  proseAside,
  proseNumber,
  proseRule,
  proseHeading,
  proseBody,
  proseLine,
  proseEmphasis,
  shotFigure,
  shotFrame,
  shotImg,
  shotCaption,
  featuresSection,
  featuresHeader,
  featuresKicker,
  featuresHeading,
  featuresList,
  featureRow,
  featureRowReverse,
  featureVisual,
  featureContent,
  featureIndex,
  featureName,
  featureBody,
  alsoSection,
  alsoInner,
  alsoGrid,
  alsoItem,
  alsoName,
  alsoDesc,
  closeSection,
  closeCard,
  closeScrim,
  closeInner,
  closeHeading,
  closeBody,
  closeActions,
  closeNote,
  footer,
  footerLinks,
  footerLink,
} from "./page.css";

const SECTION_TOTAL = padTwo(SECTIONS.length);

export default function Home() {
  const router = useRouter();
  const heroRef = useRef<HTMLElement>(null);
  const [pastHero, setPastHero] = useState(false);
  const goLogin = () => router.push("/auth/login");
  const goRegister = () => router.push("/auth/register");

  useEffect(() => {
    const node = heroRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => setPastHero(!entry.isIntersecting),
      { threshold: 0 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  return (
    <main className={`${themeLight} ${page} custom-scrollbar`}>
      <div className={pastHero ? `${pillNav} ${pillNavVisible}` : pillNav}>
        <Link href="/" className={pillNavWordmark}>
          <Logo size={19} />
        </Link>
        <Button
          variant="ghost"
          size="sm"
          className={pillNavSecondary}
          onClick={goLogin}
        >
          Sign in
        </Button>
        <Button variant="solid" size="sm" onClick={goRegister}>
          Start free
        </Button>
      </div>

      <section ref={heroRef} className={hero}>
        <VectorField />
        <div className={heroScrim} aria-hidden />
        <header className={heroNav}>
          <Link href="/" className={heroWordmark}>
            <Logo size={28} tone="#f2efea" />
          </Link>
          <div className={navActions}>
            <button type="button" className={heroSignIn} onClick={goLogin}>
              Sign in
            </button>
            <Button variant="solidLight" size="md" onClick={goRegister}>
              Start free
            </Button>
          </div>
        </header>
        <Cascade className={heroContent} onMount>
          <h1 className={heroHeadline}>
            Always know what to do <em>next</em>
          </h1>
          <p className={heroSubhead}>
            Plans break. Priorities shift. Circadium re-sorts your day.
          </p>
          <div className={heroCta}>
            <Button variant="solidLight" size="lg" onClick={goRegister}>
              Start free →
            </Button>
            <span className={heroCtaNote}>Free while in beta.</span>
          </div>
        </Cascade>
      </section>

      <section className={leadSection}>
        <Cascade className={leadInner}>
          <p className={leadText}>
            The real cost of a broken plan isn&apos;t the lost hour — it&apos;s
            the deciding that follows. A gap opens, three things could fill it,
            and you end up spending the free hour deciding what the free hour is
            for.
          </p>
          <p className={leadText}>
            Circadium computes a week around your goals, commitments, locations,
            and constraints — and when life shifts, it re-sorts, so the next
            right thing is already waiting.
          </p>
          <p className={leadEmphasis}>
            The result isn&apos;t a perfectly optimized calendar. It&apos;s a
            week you can actually live.
          </p>
          <figure className={leadVideoFigure}>
            <TeaserVideo />
            <figcaption className={shotCaption}>
              The whole idea in two minutes — a week built, a plan broken, and
              the re-sort that follows.
            </figcaption>
          </figure>
        </Cascade>
      </section>

      <div className={prose}>
        {SECTIONS.map((s, i) => (
          <section
            key={s.heading}
            className={s.dark ? proseSectionDark : proseSection}
          >
            {s.dark ? <Grain /> : null}
            <Cascade className={proseGrid}>
              <aside className={proseAside} data-cascade>
                <span className={proseNumber}>
                  {padTwo(i + 1)}
                  <span aria-hidden> / {SECTION_TOTAL}</span>
                </span>
                <span className={proseRule} aria-hidden />
                <span>{s.kicker}</span>
              </aside>
              <div>
                <h2 className={proseHeading} data-cascade>
                  {s.heading}
                </h2>
                <div className={proseBody}>
                  {s.body.map((line, j) => (
                    <p
                      key={j}
                      className={line.emphasis ? proseEmphasis : proseLine}
                      data-cascade
                    >
                      {line.text}
                    </p>
                  ))}
                </div>
                {s.demo ? <ReflowDemo /> : null}
                {s.shot ? (
                  <figure className={shotFigure} data-cascade>
                    <div className={shotFrame}>
                      <Image
                        src={SHOTS[s.shot].src}
                        alt={SHOTS[s.shot].alt}
                        width={2880}
                        height={1800}
                        className={shotImg}
                        sizes="(max-width: 767px) 92vw, (max-width: 1440px) 64vw, 1040px"
                      />
                    </div>
                    <figcaption className={shotCaption}>
                      {SHOTS[s.shot].caption}
                    </figcaption>
                  </figure>
                ) : null}
              </div>
            </Cascade>
          </section>
        ))}
      </div>

      <section className={featuresSection}>
        <Cascade>
          <header className={featuresHeader}>
            <p className={featuresKicker} data-cascade>
              What&apos;s in it
            </p>
            <h2 className={featuresHeading} data-cascade>
              Four moving parts.
            </h2>
          </header>
        </Cascade>
        <div className={featuresList}>
          {FEATURES.map((f, i) => {
            const reversed = i % 2 === 1;
            const visual = (
              <div className={featureVisual} data-cascade>
                <FeatureVignette kind={f.kind} />
              </div>
            );
            const content = (
              <div className={featureContent}>
                <span className={featureIndex} data-cascade>
                  {padTwo(i + 1)}
                </span>
                <h3 className={featureName} data-cascade>
                  {f.name}
                </h3>
                <p className={featureBody} data-cascade>
                  {f.body}
                </p>
              </div>
            );
            return (
              <Cascade key={f.name}>
                <article className={reversed ? featureRowReverse : featureRow}>
                  {reversed ? (
                    <>
                      {content}
                      {visual}
                    </>
                  ) : (
                    <>
                      {visual}
                      {content}
                    </>
                  )}
                </article>
              </Cascade>
            );
          })}
        </div>
      </section>

      <section className={alsoSection}>
        <Cascade className={alsoInner}>
          <p className={featuresKicker} data-cascade>
            Also in the box
          </p>
          <div className={alsoGrid}>
            {EXTRAS.map((e) => (
              <div key={e.name} className={alsoItem} data-cascade>
                <span className={alsoName}>{e.name}</span>
                <p className={alsoDesc}>{e.body}</p>
              </div>
            ))}
          </div>
        </Cascade>
      </section>

      <section className={closeSection}>
        <div className={closeCard}>
          <VectorField
            settings={{
              density: 1.0,
              speed: 0.55,
              strength: 1.15,
              mforce: 0.8,
            }}
          />
          <div className={closeScrim} aria-hidden />
          <Grain />
          <Cascade className={closeInner}>
            <h2 className={closeHeading}>Go live your week.</h2>
            <p className={closeBody}>
              Circadium handles the planning, so the hours go where your life
              actually points.
            </p>
            <div className={closeActions}>
              <Button variant="solidLight" size="lg" onClick={goRegister}>
                Build your first week →
              </Button>
            </div>
            <p className={closeNote}>
              Free while in beta. Your data stays yours.
            </p>
          </Cascade>
        </div>
      </section>

      <footer className={footer}>
        <Copyright />
        <div className={footerLinks}>
          <Link href="#" className={footerLink}>
            Terms
          </Link>
          <Link href="/privacy" className={footerLink}>
            Privacy
          </Link>
          <Link href="#" className={footerLink}>
            Contact
          </Link>
        </div>
      </footer>
    </main>
  );
}
