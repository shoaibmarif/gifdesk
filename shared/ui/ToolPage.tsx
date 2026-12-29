import Link from "next/link";
import type { ReactNode } from "react";
import {
  BreadcrumbJsonLd,
  FaqJsonLd,
  HowToJsonLd,
  localizedPath,
  pageUrl,
  relatedProjects,
  relatedToolsFor,
  SiteJsonLd,
  ToolJsonLd,
  type BlogPostMeta,
  type Faq,
  type SiteConfig,
} from "#shared/seo";
import { SponsorList } from "./SponsorList.tsx";

export type Step = { title: string; text: string };

const href = (slug: string, locale?: string) => localizedPath(slug, locale);

/**
 * Page for one tool: hero, the tool card "how to" steps and guide
 * (+ SponsorList and related blog posts beside them), FAQ with related tools beside it.
 */
export function ToolPage({
  site,
  slug = "",
  steps,
  faqs,
  about,
  belowTool,
  relatedPosts,
  locale = "en",
  titleOverride,
  introOverride,
  children,
}: {
  site: SiteConfig;
  slug?: string;
  steps?: Step[];
  faqs?: Faq[];
  about?: ReactNode;
  belowTool?: ReactNode;
  relatedPosts?: BlogPostMeta[];
  locale?: string;
  titleOverride?: string;
  introOverride?: string;
  children: ReactNode;
}) {
  const tool = site.tools.find((t) => t.slug === slug) ?? site.tools[0];
  const heading = titleOverride ?? tool.h1 ?? tool.name;
  const lastWordAt = heading.lastIndexOf(" ") + 1;
  const intro = introOverride ?? tool.intro ?? tool.description;
  const onlyReady = process.env.NODE_ENV === "production";
  const sameSiteRelated = relatedToolsFor(site, slug, 4, onlyReady);
  const sisterSites = relatedProjects(site, 3);
  const showGuides = Boolean(relatedPosts?.length);
  const showSponsors = Boolean(site.extendedPages?.sponsors || site.layout === "studio");

  if (process.env.NODE_ENV !== "production" && tool.ready) {
    const missing: string[] = [];
    if (!steps?.length) missing.push("steps");
    if (!faqs?.length) missing.push("faqs");
    if (!about) missing.push("about");
    if (missing.length) {
      console.warn(
        `[ToolPage] "${site.name}" (${slug || "/"}) is marked ready: true but is missing: ${missing.join(", ")}`,
      );
    }
  }

  return (
    <article>
      <ToolJsonLd site={site} slug={slug} locale={locale} />
      <BreadcrumbJsonLd site={site} slug={slug} locale={locale} />
      {slug === "" && <SiteJsonLd site={site} locale={locale} />}
      {steps && steps.length > 0 && (
        <HowToJsonLd name={tool.name} description={tool.description} steps={steps} url={pageUrl(site, slug, locale)} locale={locale} />
      )}
      {faqs && faqs.length > 0 && <FaqJsonLd faqs={faqs} locale={locale} />}

      <section className="tk-hero">
        <div className="tk-wrap tk-hero-inner">
          {slug && (
            <nav aria-label="Breadcrumb" className="tk-crumbs">
              <ol>
                {site.hubUrl && (
                  <li>
                    <a href={site.hubUrl}>All tools</a>
                  </li>
                )}
                <li>
                  <Link href={href("", locale)}>{site.name}</Link>
                </li>
                <li aria-current="page">{tool.name}</li>
              </ol>
            </nav>
          )}
          <h1 className="tk-hero-title tk-hero-title-lined">
            {heading.slice(0, lastWordAt)}
            <span className="tk-hero-underlined">
              {heading.slice(lastWordAt)}
              <svg viewBox="0 0 200 18" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                <path d="M3 9Q100 -3 197 7" />
                <path d="M22 16Q110 5 180 14" />
              </svg>
            </span>
          </h1>
          <p className="tk-hero-intro">{intro}</p>
          <svg className="tk-hero-art" viewBox="0 0 260 240" aria-hidden="true" focusable="false">
            <g transform="rotate(-9 80 90)">
              <rect x="22" y="30" width="112" height="132" rx="8" />
              <path className="is-photo" d="M32 40h92v88H32z" />
              <path className="is-hill" d="M32 128V108l26-28 24 26 14-14 28 26v10z" />
              <circle className="is-sun" cx="104" cy="60" r="9" />
            </g>
            <g transform="rotate(8 180 80)">
              <rect x="138" y="22" width="100" height="100" rx="8" />
              <path className="is-photo is-brand" d="M148 32h80v80h-80z" />
              <path className="is-play" d="M178 54l28 18-28 18z" />
            </g>
            <g transform="rotate(4 170 175)">
              <rect x="108" y="126" width="126" height="92" rx="8" />
              <path className="is-photo" d="M118 136h106v72H118z" />
              <path className="is-hill" d="M118 208v-18q28-26 54-8t52-12v38z" />
              <circle className="is-sun" cx="144" cy="156" r="8" />
            </g>
          </svg>
        </div>
      </section>

      <div className="tk-wrap">
        <section className="tk-tool" aria-label={tool.name}>
          {children}
        </section>
      </div>

      <div className="tk-wrap tk-below">
        <div>
          {steps && steps.length > 0 && (
            <section className="tk-section" aria-labelledby="tk-steps">
              <header className="tk-section-head">
                <h2 id="tk-steps">How to use it</h2>
              </header>
              <ol className="tk-steps">
                {steps.map((s, i) => (
                  <li key={s.title}>
                    <span className="tk-step-num">{i + 1}</span>
                    <h3>{s.title}</h3>
                    <p>{s.text}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {about && <section className="tk-section tk-prose">{about}</section>}
        </div>
        {(showSponsors || showGuides) && (
          <div className="tk-section tk-side">
            {showSponsors && <SponsorList sponsorsHref={href("sponsors", locale)} />}
            {showGuides && (
              <section className="tk-guides" aria-labelledby="tk-guides">
                <h2 id="tk-guides">Guides</h2>
                <ul>
                  {relatedPosts?.map((post) => (
                    <li key={post.slug}>
                      <Link href={href(`blog/${post.slug}`, locale)}>
                        <strong>{post.title}</strong>
                        <span>{post.description}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>

      {belowTool}

      <div className="tk-wrap tk-below">
        {faqs && faqs.length > 0 && (
          <section className="tk-section" aria-labelledby="tk-faq">
            <header className="tk-section-head">
              <h2 id="tk-faq">FAQ</h2>
            </header>
            <div className="tk-faq">
              {faqs.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        )}
        {(sameSiteRelated.length > 0 || sisterSites.length > 0) && (
          <section className="tk-section tk-guides" aria-labelledby="tk-related">
            <h2 id="tk-related">Related tools</h2>
            <ul>
              {sameSiteRelated.map((t) => (
                <li key={t.slug}>
                  <Link href={href(t.slug, locale)}>
                    <strong>{t.name}</strong>
                    <span>{t.description}</span>
                  </Link>
                </li>
              ))}
              {sisterSites.map((s) => (
                <li key={s.domain}>
                  <a href={s.url}>
                    <strong>{s.name}</strong>
                    <span>{s.domain}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}
