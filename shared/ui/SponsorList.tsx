import Link from "next/link";
import { SPONSOR_SLOTS, SPONSORS } from "#shared/core";
import { SponsorOutboundLink } from "./SponsorLink.tsx";

/** Sidebar / below-tool sponsor list: the current sponsors, plus one open slot while any is free. */
export function SponsorList({
  heading = "Sponsors",
  placeholderText = "Your brand here",
  sponsorsHref = "/sponsors/",
}: {
  heading?: string;
  placeholderText?: string;
  sponsorsHref?: string;
}) {
  const sponsors = SPONSORS.slice(0, SPONSOR_SLOTS);

  return (
    <aside className="tk-sponsors" aria-labelledby="tk-sponsors-heading">
      <div className="tk-sponsors-head">
        <h2 id="tk-sponsors-heading">{heading}</h2>
        <Link href={sponsorsHref} className="tk-sponsors-cta">
          Sponsor
        </Link>
      </div>
      <ul className="tk-sponsor-items">
        {sponsors.map((s) => (
          <li key={s.name} className="tk-sponsor-item is-active">
            <SponsorOutboundLink href={s.url} sponsorName={s.name}>
              {s.logo && (
                <img src={s.logo} alt={`${s.name} logo`} width={s.width ?? 28} height={s.height ?? 28} loading="lazy" />
              )}
              <span className="tk-sponsor-copy">
                <strong>{s.name}</strong>
                {s.tagline && <small>{s.tagline}</small>}
              </span>
            </SponsorOutboundLink>
          </li>
        ))}
        {sponsors.length < SPONSOR_SLOTS && (
          <li className="tk-sponsor-item is-open">
            <Link href={sponsorsHref}>
              <span className="tk-sponsor-copy">
                <strong>{placeholderText}</strong>
              </span>
            </Link>
          </li>
        )}
      </ul>
    </aside>
  );
}
