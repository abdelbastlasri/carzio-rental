/**
 * Pull the owner-managed content from Supabase before Vite builds.
 *
 * The admin writes to Supabase; this script turns those rows into the same
 * Markdown/JSON shapes the existing loaders already understand. That keeps the
 * public site fully prerendered (SEO, sitemap, hreflang) while the owner edits
 * content without touching code.
 *
 * If the Supabase service key is not present, the script exits cleanly and the
 * site builds from the static Markdown already in the repository.
 */
import { createClient } from '@supabase/supabase-js';
import { promises as fs } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BLOG_DIR = path.join(ROOT, 'src', 'content', 'blog', '_generated');
const NEWS_DIR = path.join(ROOT, 'src', 'content', 'news', '_generated');
const DATA_DIR = path.join(ROOT, 'src', 'data', '_generated');
const LANGS = ['fr', 'en', 'de', 'es', 'pl', 'nl'];

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

function clean(value) {
  return String(value ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/"/g, "'")
    .trim();
}

function frontmatter(row, slug, published) {
  const date = row.post_date || row.date || new Date().toISOString().slice(0, 10);
  const updated = row.updated_date || row.updated || '';
  return [
    '---',
    `slug: "${clean(slug)}"`,
    `lang: "${clean(row.lang)}"`,
    `category: "${clean(row.category)}"`,
    `title: "${clean(row.title)}"`,
    `description: "${clean(row.description)}"`,
    `date: "${clean(date)}"`,
    `updated: "${clean(updated)}"`,
    `image: "${clean(row.image)}"`,
    `imageAlt: "${clean(row.image_alt ?? row.imageAlt)}"`,
    `readingTime: ${Number(row.reading_time ?? row.readingTime) || 5}`,
    `featured: ${row.featured ? 'true' : 'false'}`,
    `published: ${published ? 'true' : 'false'}`,
    '---',
    '',
    String(row.body || ' ').trim() || ' ',
    '',
  ].join('\n');
}

async function ensureDir(directory) {
  await fs.mkdir(directory, { recursive: true });
}

async function main() {
  // Always start from a clean generated set. A fresh Vercel clone has none;
  // locally this prevents stale admin posts from surviving a deletion.
  await fs.rm(BLOG_DIR, { recursive: true, force: true });
  await fs.rm(NEWS_DIR, { recursive: true, force: true });
  await fs.rm(DATA_DIR, { recursive: true, force: true });

  if (!url || !key) {
    console.log('[content-sync] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set — building static content only.');
    return;
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const [postsResult, carsResult] = await Promise.all([
    supabase.from('content_posts').select('*'),
    supabase.from('cars').select('*'),
  ]);

  if (postsResult.error) {
    console.warn('[content-sync] content_posts not available — using static content.', postsResult.error.message);
  }
  if (carsResult.error) {
    console.warn('[content-sync] cars not available — using static fleet.', carsResult.error.message);
  }

  const posts = postsResult.error ? [] : postsResult.data || [];
  const cars = carsResult.error ? [] : carsResult.data || [];

  for (const root of [BLOG_DIR, NEWS_DIR]) {
    for (const lang of LANGS) await ensureDir(path.join(root, lang));
  }

  // key = kind:lang:slug. Published wins over a tombstone; newer updated_at
  // wins otherwise.
  const files = new Map();

  function addFile(row, slug, published, bodyOverride) {
    const kind = row.kind === 'news' ? 'news' : 'blog';
    const lang = LANGS.includes(row.lang) ? row.lang : 'en';
    const key = `${kind}:${lang}:${slug}`;
    const candidate = {
      row: { ...row, body: bodyOverride ?? row.body },
      slug,
      published,
      updatedAt: row.updated_at || '',
    };
    const previous = files.get(key);
    if (
      !previous ||
      (published && !previous.published) ||
      (published === previous.published && candidate.updatedAt >= previous.updatedAt)
    ) {
      files.set(key, candidate);
    }
  }

  for (const row of posts) {
    const source = /^static:(blog|news):([a-z]{2}):(.+)$/.exec(String(row.source_id || ''));
    const isStatic = Boolean(source);
    const originalSlug = row.original_slug || source?.[3] || row.slug;

    if (row.deleted) {
      // Hide the original static article. A deleted new article simply has no
      // generated file, so it disappears when the build cleans this folder.
      if (isStatic) addFile(row, originalSlug, false, ' ');
      continue;
    }

    if (isStatic && row.slug !== originalSlug) {
      addFile(row, originalSlug, false, ' ');
    }

    if (isStatic) {
      addFile(row, row.slug, Boolean(row.published));
    } else if (row.published) {
      addFile(row, row.slug, true);
    }
  }

  for (const candidate of files.values()) {
    const { row, slug, published } = candidate;
    const kind = row.kind === 'news' ? 'news' : 'blog';
    const lang = LANGS.includes(row.lang) ? row.lang : 'en';
    const root = kind === 'news' ? NEWS_DIR : BLOG_DIR;
    const safeSlug = String(slug).replace(/[^a-z0-9-]/gi, '-').replace(/^-+|-+$/g, '') || 'article';
    await fs.writeFile(
      path.join(root, lang, `${safeSlug}.md`),
      frontmatter(row, safeSlug, published),
      'utf8',
    );
  }

  await ensureDir(DATA_DIR);
  const generatedCars = cars.map((car) => ({
    id: car.id,
    name: car.name,
    type: car.type,
    pricePerDay: Number(car.price_per_day) || 0,
    image: car.image,
    seats: Number(car.seats) || 5,
    doors: Number(car.doors) || 5,
    suitcases: Number(car.suitcases) || 0,
    transmission: car.transmission === 'Automatic' ? 'Automatic' : 'Manual',
    ac: car.ac !== false,
    gps: car.gps === true,
    touchscreen: car.touchscreen === true,
    insuranceBand: car.insurance_band === 'high' ? 'high' : 'low',
    km: car.km || 'Unlimited',
    model: car.model || '',
    description: car.description || '',
    extras: Array.isArray(car.extras) ? car.extras : [],
    visible: car.visible !== false,
    showOnHome: car.show_on_home === true,
    deleted: car.deleted === true,
    sortOrder: Number(car.sort_order) || 0,
  }));
  await fs.writeFile(
    path.join(DATA_DIR, 'cars.json'),
    JSON.stringify({ cars: generatedCars }, null, 2),
    'utf8',
  );

  console.log(`[content-sync] ${files.size} generated article file(s), ${generatedCars.length} car override(s).`);
}

main().catch((error) => {
  // A content-sync failure must not prevent an urgent code deploy. The static
  // Markdown remains the safe fallback; the next build will try again.
  console.error('[content-sync] failed — building static content only:', error.message);
});
