import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { blogOgImageUrl, FaqJsonLd, staticPageMetadata } from "#shared/seo";
import { BlogPostView } from "#shared/ui";
import { BLOG_POSTS } from "../../../content/blog-meta";
import { POST_BODIES } from "../../../content/posts";
import { site } from "../../../site.config";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => BLOG_POSTS.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = BLOG_POSTS.find((item) => item.slug === slug);
  if (!post) return {};
  return staticPageMetadata(site, `blog/${slug}`, {
    title: post.title,
    description: post.description,
    keywords: post.keywords,
    ogImage: blogOgImageUrl(site, slug),
    type: "article",
    publishedTime: post.datePublished,
    modifiedTime: post.dateModified,
  });
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const post = BLOG_POSTS.find((item) => item.slug === slug);
  const content = POST_BODIES[slug];
  if (!post || !content) notFound();
  const { Body, faqs } = content;
  return (
    <BlogPostView site={site} post={post} allPosts={BLOG_POSTS}>
      <FaqJsonLd faqs={faqs} />
      <Body />
      <h2>Frequently asked questions</h2>
      {faqs.map(({ q, a }) => (
        <section key={q}>
          <h3>{q}</h3>
          <p>{a}</p>
        </section>
      ))}
    </BlogPostView>
  );
}
