import Link from "next/link";
import type { ReactNode } from "react";
import { OWNER } from "#shared/core";
import { liveTools, localizedPath, relatedProjects, type SiteConfig } from "#shared/seo";
import { ComingSoon } from "./ComingSoon.tsx";
import { ConsentBanner, CookieSettingsButton } from "./ConsentBanner.tsx";
import { Icon } from "./icons.tsx";
import { FooterLocaleLinks, HeaderLocaleSwitcher } from "./LocaleSwitcher.tsx";
import { HeaderLink, NavToolbar } from "./NavToolbar.tsx";

const href = (slug: string, locale?: string) => localizedPath(slug, locale);

/** The gap before "Desk" is CSS, so the name is still read and copied as one word. */
const WORDMARK = (
  <span>
    G<span className="tk-brand-dot">i</span>f<span className="tk-brand-accent">Desk</span>
  </span>
);

/** Shared header, tool menu and footer for every project. */
export function SiteLayout({
  site,
  children,
  locale = "en",
  currentPath = "",
}: {
  site: SiteConfig;
  children: ReactNode;
  locale?: string;
  currentPath?: string;
}) {
  // Unfinished tools show in the menu while developing, never on the live site.
  const tools = process.env.NODE_ENV === "production" ? liveTools(site) : site.tools;
  // A live site with no finished tool shows only a coming-soon page.
  const comingSoon = process.env.NODE_ENV === "production" && liveTools(site).length === 0;
  const toolBySlug = new Map(tools.map((t) => [t.slug, t]));
  const sisterSites = relatedProjects(site, 4);
  const ext = site.extendedPages;
  const publishedLocales = site.i18n?.locales?.length ? ["en", ...site.i18n.locales.filter((l) => l !== "en")] : [];

  return (
    <>
      <a className="tk-skip" href="#main">
        Skip to content
      </a>

      <header className="tk-header">
        <div className="tk-wrap tk-header-row">
          <Link href={href("", locale)} className="tk-brand">
            {ext ? (
              <img src="/brand/logo.svg" alt="" width={34} height={34} className="tk-brand-logo" />
            ) : (
              <span className="tk-brand-mark" aria-hidden="true">
                {site.name.charAt(0)}
              </span>
            )}
            {WORDMARK}
          </Link>

          {site.navGroups?.length ? (
            <nav aria-label="Tools" className="tk-toolbar tk-header-nav">
              <NavToolbar
                groups={site.navGroups
                  .map((group) => ({
                    label: group.label,
                    items: group.slugs
                      .map((s) => toolBySlug.get(s))
                      .filter((t): t is (typeof tools)[number] => Boolean(t))
                      .map((t) => ({
                        slug: t.slug,
                        name: t.name,
                        description: t.description,
                        href: href(t.slug, locale),
                      })),
                  }))
                  .filter((g) => g.items.length > 0)}
              />
            </nav>
          ) : null}

          <div className="tk-header-actions">
            {ext?.blog && (
              <HeaderLink href={href("blog", locale)}>Blog</HeaderLink>
            )}
            {publishedLocales.length > 1 && (
              <HeaderLocaleSwitcher locales={publishedLocales} fallbackLocale={locale} fallbackPath={currentPath} />
            )}
            {site.hubUrl && (
              <a className="tk-btn tk-btn-sm" href={site.hubUrl}>
                <Icon name="grid" size={16} />
                All tools
              </a>
            )}
          </div>
        </div>
      </header>

      {!site.navGroups?.length && tools.length > 1 && (
        <nav aria-label="Tools" className="tk-toolbar">
          <div className="tk-wrap tk-toolbar-row">
            {tools.map((t) => (
              <Link key={t.slug} href={href(t.slug, locale)}>
                {t.name}
              </Link>
            ))}
          </div>
        </nav>
      )}

      <main id="main">{comingSoon ? <ComingSoon site={site} /> : children}</main>

      <footer className="tk-footer">
        <div className="tk-wrap">
          <div className="tk-footer-grid">
            <div>
              <Link href={href("", locale)} className="tk-brand">
                {ext ? (
                  <img src="/brand/logo.svg" alt="" width={34} height={34} className="tk-brand-logo" />
                ) : (
                  <span className="tk-brand-mark" aria-hidden="true">
                    {site.name.charAt(0)}
                  </span>
                )}
                {WORDMARK}
              </Link>
              <p>{site.tagline}</p>
            </div>
            <div>
              <p className="tk-footer-title">Tools</p>
              <ul>
                {tools.slice(0, 10).map((t) => (
                  <li key={t.slug}>
                    <Link href={href(t.slug, locale)}>{t.name}</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="tk-footer-title">More free tools</p>
              <ul>
                {sisterSites.map((s) => (
                  <li key={s.domain}>
                    <a href={s.url}>{s.name}</a>
                  </li>
                ))}
                {site.hubUrl && (
                  <li>
                    <a href={site.hubUrl}>Browse all tool sites</a>
                  </li>
                )}
              </ul>
            </div>
            {ext && (
              <div>
                <p className="tk-footer-title">{site.name}</p>
                <ul>
                  {ext.about && (
                    <li>
                      <Link href={href("about", locale)}>About</Link>
                    </li>
                  )}
                  {ext.contact && (
                    <li>
                      <Link href={href("contact", locale)}>Contact</Link>
                    </li>
                  )}
                  {ext.blog && (
                    <li>
                      <Link href={href("blog", locale)}>Blog</Link>
                    </li>
                  )}
                  {ext.sponsors && (
                    <li>
                      <Link href={href("sponsors", locale)}>Sponsors</Link>
                    </li>
                  )}
                </ul>
              </div>
            )}
            <div>
              <p className="tk-footer-title">Privacy</p>
              <p>Nothing is uploaded. Your files are processed inside your browser and never reach a server.</p>
              {ext?.legal && (
                <ul>
                  <li>
                    <Link href={href("privacy-policy", locale)}>Privacy Policy</Link>
                  </li>
                  <li>
                    <Link href={href("cookie-policy", locale)}>Cookie Policy</Link>
                  </li>
                  <li>
                    <CookieSettingsButton />
                  </li>
                  <li>
                    <Link href={href("terms", locale)}>Terms</Link>
                  </li>
                  {ext.disclaimer && (
                    <li>
                      <Link href={href("disclaimer", locale)}>Disclaimer</Link>
                    </li>
                  )}
                </ul>
              )}
            </div>
          </div>

          {publishedLocales.length > 1 && (
            <FooterLocaleLinks locales={publishedLocales} fallbackLocale={locale} fallbackPath={currentPath} />
          )}

          {ext && (
            <ul className="tk-footer-owner">
              <li>
                <a href={OWNER.links.repo} target="_blank" rel="me noopener" aria-label="GitHub" title="GitHub">
                  <Icon name="github" />
                </a>
              </li>
              <li>
                <a href={OWNER.links.linkedin} target="_blank" rel="me noopener" aria-label="LinkedIn" title="LinkedIn">
                  <Icon name="linkedin" />
                </a>
              </li>
              <li>
                <a href={OWNER.links.portfolio} target="_blank" rel="me noopener" aria-label="Portfolio" title="Portfolio">
                  <Icon name="briefcase" />
                </a>
              </li>
            </ul>
          )}

          <p className="tk-footer-bottom">
            © {new Date().getFullYear()} {site.name}
            {ext && (
              <>
                {" - Built by "}
                <a href={OWNER.links.portfolio} target="_blank" rel="me noopener">
                  {OWNER.name}
                </a>
              </>
            )}
          </p>
        </div>
      </footer>

      {ext && <ConsentBanner gtmId={site.analytics?.gtmId} cookiePolicyHref={href("cookie-policy", locale)} />}
    </>
  );
}
