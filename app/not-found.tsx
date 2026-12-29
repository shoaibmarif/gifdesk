import type { Metadata } from "next";
import { liveTools } from "#shared/seo";
import { ToolSearch } from "../components/site/ToolSearch";
import { site } from "../site.config";

export const metadata: Metadata = {
  title: "Page not found - GifDesk",
  description: "This page does not exist. Search the tools or go back to the collage maker.",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="tk-section tk-wrap">
      <h1>Page not found</h1>
      <p>That address does not exist here. Search for the tool you wanted, or pick one below.</p>
      <ToolSearch tools={liveTools(site).map(({ slug, name, description }) => ({ slug, name, description }))} />
    </div>
  );
}
