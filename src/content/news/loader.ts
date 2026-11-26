import type { NewsLang, NewsPost } from './types';
import { newsPostMedia } from '../media';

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
    throw new Error('News article is missing frontmatter.');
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

function toPost(path: string, raw: string): NewsPost {
  const { data, body } = parseFrontmatter(raw);
  const pathLang = (path.match(/\/([a-z]{2})\//)?.[1] || 'fr') as NewsLang;
  const lang = (data.lang as NewsLang) || pathLang;
  // Photography lives in one place (src/content/media.ts). The frontmatter is
  // kept as a fallback so an unpublished draft never loses its image.
  const media = newsPostMedia[data.slug];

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
    readingTime: Number(data.readingTime) || 4,
    featured: data.featured === 'true',
    published: data.published === 'true',
    body,
  };
}

// Repository-only articles, before Supabase overrides. The admin lists these
// so the owner can edit an original even though it has no database row yet.
export const staticNewsPosts: NewsPost[] = Object.entries(files)
  .filter(([path]) => !path.includes('/_generated/'))
  .map(([path, raw]) => toPost(path, raw))
  .filter((post) => Boolean(post.slug && post.title));

// Generated admin content wins over the static Markdown for the same
// language + slug. A generated unpublished entry is a tombstone and hides the
// static original instead of merging with it.
const newsMap = new Map<string, NewsPost>();
for (const [path, raw] of Object.entries(files)) {
  const post = toPost(path, raw);
  const key = `${post.lang}:${post.slug}`;
  if (!newsMap.has(key) || path.includes('/_generated/')) {
    newsMap.set(key, post);
  }
}

export const allNews: NewsPost[] = [...newsMap.values()]
  .filter((post) => Boolean(post.slug && post.title && post.body));

export function getNews(lang: NewsLang): NewsPost[] {
  return allNews
    .filter((post) => post.published && post.lang === lang)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getNewsByCategory(category: string, lang: NewsLang): NewsPost[] {
  return getNews(lang).filter((post) => post.category === category);
}

export function findNews(slug: string, lang: NewsLang): NewsPost | undefined {
  const localized = allNews.find(
    (post) => post.published && post.slug === slug && post.lang === lang,
  );
  if (localized) return localized;
  return (
    allNews.find((post) => post.published && post.slug === slug && post.lang === 'en') ||
    allNews.find((post) => post.published && post.slug === slug && post.lang === 'fr')
  );
}

export function getRelatedNews(post: NewsPost, lang: NewsLang, limit = 2): NewsPost[] {
  const posts = getNews(lang).filter((entry) => entry.slug !== post.slug);
  const sameCategory = posts.filter((entry) => entry.category === post.category);
  const others = posts.filter((entry) => entry.category !== post.category);
  return [...sameCategory, ...others].slice(0, limit);
}

export function getAvailableNewsLanguages(slug: string): NewsLang[] {
  return (['fr', 'en', 'de', 'es', 'pl', 'nl'] as NewsLang[]).filter((lang) =>
    allNews.some((post) => post.slug === slug && post.lang === lang && post.published),
  );
}

export function countNewsByCategory(lang: NewsLang): Record<string, number> {
  return getNews(lang).reduce<Record<string, number>>((counts, post) => {
    counts[post.category] = (counts[post.category] || 0) + 1;
    return counts;
  }, {});
}
