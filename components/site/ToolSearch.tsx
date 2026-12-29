"use client";

import Link from "next/link";
import { useState } from "react";

export function ToolSearch({ tools }: { tools: { slug: string; name: string; description: string }[] }) {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = tools.filter((tool) => {
    const text = `${tool.name} ${tool.description}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  return (
    <>
      <label className="gd-search">
        <span>Search the tools</span>
        <input
          type="search"
          value={query}
          placeholder="gif, collage, screenshot"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <p role="status">{shown.length ? `${shown.length} tools` : "No tool matches. Try a shorter word such as gif."}</p>
      <ul className="gd-cards">
        {shown.map((tool) => (
          <li key={tool.slug}>
            <Link href={tool.slug ? `/${tool.slug}/` : "/"}>
              <strong>{tool.name}</strong>
              <span>{tool.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
