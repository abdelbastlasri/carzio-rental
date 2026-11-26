import type { BlogLang, BlogPost } from './types';
import { blogPostMedia } from '../media';

const files = import.meta.glob(
  [
    './fr/*.md',
    './en/*.md',
    './de/*.md',
    './es/*.md',
    './pl/*.md',
    './nl/*.md',
    // Written by scripts/sync-content.mjs at build time from Supabase. The
    // folder is optional: a fresh clone without admin content has no files.
    './_generated/*/*.md',
  ],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
) as Record<string, string>;

function parseFrontmatter(raw: string): { data: Record<string, string>; body: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    throw new Error('Blog article is missing frontmatter.');
  }

  const data: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const separator = line.indexOf(':');
    if (separator === -1) continue;

    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    data[key] = value;
  }

  return { data, body: match[2].trim() };
}

function toPost(path: string, raw: string): BlogPost {
  const { data, body } = parseFrontmatter(raw);
  const pathLang = (path.match(/\/([a-z]{2})\//)?.[1] || 'fr') as BlogLang;
  const lang = (data.lang as BlogLang) || pathLang;
  // Photography lives in one place (src/content/media.ts). The frontmatter is
  // kept as a fallback so an unpublished draft never loses its image.
  const media = blogPostMedia[data.slug];

  return {
    slug: data.slug,
    lang,
    category: data.category,
    title: data.title,
    description: data.description,
    date: data.date,
    updated: data.updated || undefined,
    // An admin override stores the chosen image in the frontmatter, so it must
    // win over the editorial default. Static posts have no image field and keep
    // using the centrally curated photograph.
    image: data.image || (media ? `/images/journal/${media.file}` : ''),
    imageAlt:
      data.imageAlt ||
      (media ? (media.alt as Record<string, string>)[lang] || media.alt.en : ''),
    readingTime: Number(data.readingTime) || 6,
    featured: data.featured === 'true',
    published: data.published === 'true',
    body,
  };
}

// Repository-only articles, before Supabase overrides. The admin lists these
// so the owner can edit an original even though it has no database row yet.
export const staticBlogPosts: BlogPost[] = Object.entries(files)
  .filter(([path]) => !path.includes('/_generated/'))
  .map(([path, raw]) => toPost(path, raw))
  .filter((post) => Boolean(post.slug && post.title));

// Generated admin content wins over the static Markdown for the same
// language + slug. A generated unpublished entry is a tombstone and hides the
// static original instead of merging with it.
const postMap = new Map<string, BlogPost>();
for (const [path, raw] of Object.entries(files)) {
  const post = toPost(path, raw);
  const key = `${post.lang}:${post.slug}`;
  if (!postMap.has(key) || path.includes('/_generated/')) {
    postMap.set(key, post);
  }
}

export const allPosts: BlogPost[] = [...postMap.values()]
  .filter((post) => Boolean(post.slug && post.title && post.body));

export function getPosts(lang: BlogLang): BlogPost[] {
  return allPosts
    .filter((post) => post.published && post.lang === lang)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getPostsByCategory(category: string, lang: BlogLang): BlogPost[] {
  return getPosts(lang).filter((post) => post.category === category);
}

export function findPost(slug: string, lang: BlogLang): BlogPost | undefined {
  const localized = allPosts.find(
    (post) => post.published && post.slug === slug && post.lang === lang,
  );
  if (localized) return localized;
  return (
    allPosts.find((post) => post.published && post.slug === slug && post.lang === 'en') ||
    allPosts.find((post) => post.published && post.slug === slug && post.lang === 'fr')
  );
}

export function getRelatedPosts(post: BlogPost, lang: BlogLang, limit = 2): BlogPost[] {
  const posts = getPosts(lang).filter((entry) => entry.slug !== post.slug);
  const sameCategory = posts.filter((entry) => entry.category === post.category);
  const others = posts.filter((entry) => entry.category !== post.category);
  return [...sameCategory, ...others].slice(0, limit);
}

export function getAvailableLanguages(slug: string): BlogLang[] {
  return (['fr', 'en', 'de', 'es', 'pl', 'nl'] as BlogLang[]).filter((lang) =>
    allPosts.some((post) => post.slug === slug && post.lang === lang && post.published),
  );
}
