import { useEffect, useMemo, useRef, useState } from 'react';
import { staticBlogPosts } from '../../content/blog/loader';
import { staticNewsPosts } from '../../content/news/loader';
import {
  blogCategoryMedia,
  blogPostMedia,
  faqCategoryMedia,
  newsCategoryMedia,
  newsPostMedia,
} from '../../content/media';
import {
  ADMIN_LANGS,
  LANG_LABELS,
  adminFetch,
  publishingMessage,
  publicArticleUrl,
  slugify,
  uploadImage,
  type AdminLang,
  type DeployResult,
} from './adminApi';

type Kind = 'blog' | 'news';
type StatusTab = 'active' | 'published' | 'drafts' | 'trash';

interface PostRow {
  id: string;
  source_id: string | null;
  original_slug: string | null;
  kind: Kind;
  lang: AdminLang;
  slug: string;
  category: string;
  title: string;
  description: string;
  post_date: string;
  updated_date: string | null;
  image: string | null;
  image_alt: string;
  reading_time: number;
  featured: boolean;
  published: boolean;
  deleted: boolean;
  body: string;
  created_at?: string;
  updated_at?: string;
}

interface PostView {
  key: string;
  id?: string;
  sourceId?: string;
  originalSlug?: string;
  kind: Kind;
  lang: AdminLang;
  slug: string;
  category: string;
  title: string;
  description: string;
  date: string;
  updatedDate: string;
  image: string;
  imageAlt: string;
  readingTime: number;
  featured: boolean;
  published: boolean;
  deleted: boolean;
  body: string;
  source: 'static' | 'override' | 'new';
  updatedAt?: string;
}

interface PostForm {
  id?: string;
  sourceId?: string;
  originalSlug?: string;
  kind: Kind;
  lang: AdminLang;
  slug: string;
  category: string;
  title: string;
  description: string;
  date: string;
  updatedDate: string;
  image: string;
  imageAlt: string;
  readingTime: string;
  featured: boolean;
  published: boolean;
  body: string;
}

interface EditorState {
  mode: 'create' | 'edit';
  originalKey?: string;
  initialSlug?: string;
  form: PostForm;
}

interface ApprovedImage {
  url: string;
  label: string;
  source: string;
  alt: Partial<Record<AdminLang, string>>;
}

const fieldClass =
  'w-full bg-black text-white border border-zinc-700 rounded-lg px-3 py-2 text-sm focus:border-gold focus:outline-none';
const labelClass = 'block text-xs text-gray-400 mb-1';
const sectionClass = 'bg-zinc-900/80 backdrop-blur rounded-xl p-5 border border-white/5';
const primaryButton =
  'px-4 py-2 rounded-lg text-sm font-semibold bg-gold hover:bg-gold-light text-black transition disabled:opacity-50 disabled:cursor-not-allowed';
const secondaryButton =
  'px-4 py-2 rounded-lg text-sm font-medium bg-zinc-800 hover:bg-zinc-700 text-gray-200 transition disabled:opacity-50';

const KIND_LABEL: Record<Kind, string> = { blog: 'Blog', news: 'News' };

/**
 * Photos already approved for editorial use. The admin can pick one of these
 * or upload an owner-supplied file; it cannot pull an arbitrary web image.
 */
const approvedImages: ApprovedImage[] = (() => {
  const map = new Map<string, ApprovedImage>();
  const groups: [Record<string, { file: string; alt: Partial<Record<string, string>>; source: string }>, string][] = [
    [blogCategoryMedia, 'blog category'],
    [blogPostMedia, 'blog article'],
    [newsCategoryMedia, 'news category'],
    [newsPostMedia, 'news article'],
    [faqCategoryMedia, 'FAQ'],
  ];
  for (const [group, groupLabel] of groups) {
    for (const [key, entry] of Object.entries(group)) {
      if (!entry?.file || map.has(entry.file)) continue;
      map.set(entry.file, {
        url: `/images/journal/${entry.file}`,
        label: `${groupLabel}: ${key.replace(/-/g, ' ')}`,
        source: entry.source,
        alt: entry.alt as Partial<Record<AdminLang, string>>,
      });
    }
  }
  return [...map.values()];
})();

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function emptyForm(kind: Kind): PostForm {
  return {
    kind,
    lang: 'en',
    slug: '',
    category: '',
    title: '',
    description: '',
    date: today(),
    updatedDate: '',
    image: '',
    imageAlt: '',
    readingTime: '',
    featured: false,
    published: false,
    body: '',
  };
}

function formFromView(view: PostView): PostForm {
  return {
    id: view.id,
    sourceId: view.sourceId,
    originalSlug: view.originalSlug,
    kind: view.kind,
    lang: view.lang,
    slug: view.slug,
    category: view.category,
    title: view.title,
    description: view.description,
    date: view.date || today(),
    updatedDate: view.updatedDate || '',
    image: view.image,
    imageAlt: view.imageAlt,
    readingTime: view.readingTime ? String(view.readingTime) : '',
    featured: view.featured,
    published: view.published,
    body: view.body,
  };
}

function staticViews(kind: Kind): PostView[] {
  const posts = kind === 'blog' ? staticBlogPosts : staticNewsPosts;
  return posts.map((post) => {
    const key = `static:${kind}:${post.lang}:${post.slug}`;
    return {
      key,
      sourceId: key,
      originalSlug: post.slug,
      kind,
      lang: post.lang as AdminLang,
      slug: post.slug,
      category: post.category,
      title: post.title,
      description: post.description,
      date: post.date,
      updatedDate: post.updated || '',
      image: post.image,
      imageAlt: post.imageAlt,
      readingTime: post.readingTime,
      featured: post.featured,
      published: post.published,
      deleted: false,
      body: post.body,
      source: 'static',
    };
  });
}

function mergeViews(kind: Kind, rows: PostRow[]): PostView[] {
  const map = new Map(staticViews(kind).map((view) => [view.key, view]));

  for (const row of rows) {
    if (row.kind !== kind) continue;
    const key = row.source_id || `db:${row.id}`;
    map.set(key, {
      key,
      id: row.id,
      sourceId: row.source_id || undefined,
      originalSlug: row.original_slug || undefined,
      kind: row.kind,
      lang: row.lang,
      slug: row.slug,
      category: row.category,
      title: row.title,
      description: row.description,
      date: row.post_date,
      updatedDate: row.updated_date || '',
      image: row.image || '',
      imageAlt: row.image_alt || '',
      readingTime: Number(row.reading_time) || 1,
      featured: row.featured === true,
      published: row.published === true,
      deleted: row.deleted === true,
      body: row.body,
      source: row.source_id ? 'override' : 'new',
      updatedAt: row.updated_at,
    });
  }

  return [...map.values()].sort(
    (a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title),
  );
}

function wordCount(value: string): number {
  return value.trim() ? value.trim().split(/\s+/).length : 0;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

interface AdminContentProps {
  kind: Kind;
}

export default function AdminContent({ kind }: AdminContentProps) {
  const [rows, setRows] = useState<PostRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [status, setStatus] = useState<StatusTab>('active');
  const [langFilter, setLangFilter] = useState<'all' | AdminLang>('all');
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [copyLang, setCopyLang] = useState<AdminLang | ''>('');
  const [copying, setCopying] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const uploadRef = useRef<HTMLInputElement | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);

  const load = async () => {
    setLoadError(null);
    try {
      const data = await adminFetch<PostRow[]>(`/api/admin/posts?kind=${kind}`);
      setRows(Array.isArray(data) ? data : []);
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setRows([]);
    setLoading(true);
    setEditor(null);
    setStatus('active');
    setLangFilter('all');
    setQuery('');
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const views = useMemo(() => mergeViews(kind, rows), [kind, rows]);

  const counts = useMemo(
    () => ({
      active: views.filter((view) => !view.deleted).length,
      published: views.filter((view) => !view.deleted && view.published).length,
      drafts: views.filter((view) => !view.deleted && !view.published).length,
      trash: views.filter((view) => view.deleted).length,
    }),
    [views],
  );

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return views.filter((view) => {
      if (status === 'active' && view.deleted) return false;
      if (status === 'published' && (view.deleted || !view.published)) return false;
      if (status === 'drafts' && (view.deleted || view.published)) return false;
      if (status === 'trash' && !view.deleted) return false;
      if (langFilter !== 'all' && view.lang !== langFilter) return false;
      if (!search) return true;
      return `${view.title} ${view.slug} ${view.category}`.toLowerCase().includes(search);
    });
  }, [views, status, langFilter, query]);

  const categoryChoices = useMemo(() => {
    const set = new Set<string>();
    views.forEach((view) => {
      if (view.category) set.add(view.category);
    });
    if (editor?.form.category) set.add(editor.form.category);
    return [...set].sort();
  }, [views, editor?.form.category]);

  const updateForm = (patch: Partial<PostForm>) => {
    setEditor((previous) =>
      previous ? { ...previous, form: { ...previous.form, ...patch } } : previous,
    );
  };

  const openCreate = () => {
    setEditorError(null);
    setCopyLang('');
    setEditor({ mode: 'create', form: emptyForm(kind) });
  };

  const openEdit = (view: PostView) => {
    setEditorError(null);
    setCopyLang('');
    setEditor({
      mode: 'edit',
      originalKey: view.key,
      initialSlug: view.slug,
      form: formFromView(view),
    });
  };

  const insertMarkdown = (before: string, after = '', placeholder = '') => {
    const textarea = bodyRef.current;
    if (!editor || !textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = editor.form.body.slice(start, end) || placeholder;
    const body =
      editor.form.body.slice(0, start) +
      before +
      selected +
      after +
      editor.form.body.slice(end);
    updateForm({ body });
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setEditorError(null);
    try {
      const result = await uploadImage(file, kind);
      updateForm({ image: result.url });
    } catch (error) {
      setEditorError(errorMessage(error));
    } finally {
      setUploading(false);
      if (uploadRef.current) uploadRef.current.value = '';
    }
  };

  const save = async (publish: boolean) => {
    if (!editor) return;
    const form = editor.form;
    if (!form.title.trim()) {
      setEditorError('Title is required.');
      return;
    }
    const slug = slugify(form.slug || form.title);
    if (!slug) {
      setEditorError('The slug must contain at least one letter or number.');
      return;
    }
    if (publish) {
      if (!form.category) {
        setEditorError('Choose a category before publishing.');
        return;
      }
      if (!form.description.trim()) {
        setEditorError('Write a short description before publishing.');
        return;
      }
      if (!form.body.trim()) {
        setEditorError('Write the article body before publishing.');
        return;
      }
      if (!form.image.trim()) {
        setEditorError('Choose a cover image before publishing.');
        return;
      }
      if (!form.imageAlt.trim()) {
        setEditorError('Add alt text describing the cover image before publishing.');
        return;
      }
    }

    const clash = views.find(
      (view) =>
        view.kind === kind &&
        view.lang === form.lang &&
        view.slug === slug &&
        view.key !== editor.originalKey,
    );
    if (clash) {
      setEditorError(
        `"${slug}" already exists in ${LANG_LABELS[form.lang]}. Choose another slug or edit that article.`,
      );
      return;
    }

    setSaving(true);
    setEditorError(null);
    try {
      const data = await adminFetch<PostRow & { publishing?: DeployResult }>('/api/admin/posts', {
        method: 'POST',
        body: JSON.stringify({
          id: form.id,
          sourceId: form.sourceId,
          originalSlug: form.originalSlug,
          kind,
          lang: form.lang,
          slug,
          category: form.category,
          title: form.title,
          description: form.description,
          date: form.date || today(),
          updated: form.updatedDate || null,
          image: form.image.trim() || null,
          imageAlt: form.imageAlt.trim(),
          readingTime: Number(form.readingTime) || undefined,
          featured: form.featured,
          published: publish,
          body: form.body,
        }),
      });
      setNotice({
        type: 'success',
        text: publishingMessage(
          data.publishing,
          publish ? `${KIND_LABEL[kind]} article published` : `${KIND_LABEL[kind]} draft saved`,
        ),
      });
      setEditor(null);
      await load();
    } catch (error) {
      setEditorError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (view: PostView) => {
    if (
      !confirm(
        `Move "${view.title}" to Trash? It disappears from the website after the next rebuild and can be restored.`,
      )
    ) {
      return;
    }
    setBusyKey(view.key);
    setNotice(null);
    try {
      const data = await adminFetch<{ publishing?: DeployResult }>('/api/admin/posts/delete', {
        method: 'POST',
        body: JSON.stringify({
          id: view.id,
          sourceId: view.sourceId,
          kind: view.kind,
          lang: view.lang,
          slug: view.slug,
          originalSlug: view.originalSlug,
          category: view.category,
          title: view.title,
          description: view.description,
          date: view.date,
          updated: view.updatedDate || null,
          image: view.image || null,
          imageAlt: view.imageAlt,
          readingTime: view.readingTime,
          featured: view.featured,
          published: view.published,
          body: view.body,
        }),
      });
      setNotice({ type: 'success', text: publishingMessage(data.publishing, 'Article') });
      await load();
    } catch (error) {
      setNotice({ type: 'error', text: errorMessage(error) });
    } finally {
      setBusyKey(null);
    }
  };

  const restore = async (view: PostView) => {
    setBusyKey(view.key);
    setNotice(null);
    try {
      const data = await adminFetch<{ publishing?: DeployResult }>('/api/admin/posts/restore', {
        method: 'POST',
        body: JSON.stringify({ id: view.id, sourceId: view.sourceId }),
      });
      setNotice({
        type: 'success',
        text: publishingMessage(data.publishing, 'Article restored'),
      });
      await load();
    } catch (error) {
      setNotice({ type: 'error', text: errorMessage(error) });
    } finally {
      setBusyKey(null);
    }
  };

  const resetOriginal = async () => {
    if (!editor?.form.sourceId) return;
    if (
      !confirm(
        'Discard every admin change to this article and return to the version stored in the repository?',
      )
    ) {
      return;
    }
    setSaving(true);
    setEditorError(null);
    try {
      const data = await adminFetch<{ publishing?: DeployResult }>('/api/admin/posts/reset', {
        method: 'POST',
        body: JSON.stringify({ sourceId: editor.form.sourceId }),
      });
      setNotice({
        type: 'success',
        text: publishingMessage(data.publishing, 'Repository version restored'),
      });
      setEditor(null);
      await load();
    } catch (error) {
      setEditorError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const copyToLanguage = async () => {
    if (!editor || editor.mode !== 'edit' || !copyLang) return;
    const form = editor.form;
    if (copyLang === form.lang) {
      setEditorError('Choose a different language.');
      return;
    }
    const clash = views.find(
      (view) => view.lang === copyLang && view.slug === form.slug,
    );
    if (clash) {
      setEditorError(
        `An article with the slug "${form.slug}" already exists in ${LANG_LABELS[copyLang]}. Change the slug first if you need a separate translation.`,
      );
      return;
    }
    setCopying(true);
    setEditorError(null);
    try {
      const data = await adminFetch<PostRow & { publishing?: DeployResult }>('/api/admin/posts', {
        method: 'POST',
        body: JSON.stringify({
          kind,
          lang: copyLang,
          slug: form.slug,
          category: form.category,
          title: form.title,
          description: form.description,
          date: form.date || today(),
          updated: null,
          image: form.image.trim() || null,
          imageAlt: form.imageAlt,
          readingTime: Number(form.readingTime) || undefined,
          featured: form.featured,
          published: false,
          body: form.body,
        }),
      });
      setNotice({
        type: 'success',
        text: `${publishingMessage(data.publishing, `Draft in ${LANG_LABELS[copyLang]}`)} Translate the title and body before publishing; nothing is machine-translated.`,
      });
      setEditor(null);
      setStatus('drafts');
      setLangFilter(copyLang);
      setQuery('');
      await load();
    } catch (error) {
      setEditorError(errorMessage(error));
    } finally {
      setCopying(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center text-gray-400 py-20">
        Loading {KIND_LABEL[kind].toLowerCase()} articles...
      </div>
    );
  }

  if (editor) {
    const form = editor.form;
    const words = wordCount(form.body);
    const previewUrl = publicArticleUrl(kind, form.lang, form.slug);
    const isPublished = form.published;
    const lockLanguage = editor.mode === 'edit';

    return (
      <form
        className="max-w-6xl mx-auto pb-24"
        onSubmit={(event) => {
          event.preventDefault();
          // The primary action is always Publish / Save & keep published.
          // The secondary button explicitly saves a draft.
          save(true);
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => setEditor(null)}
              className="text-gray-400 hover:text-white text-sm mb-2 transition"
            >
              ← Back to {KIND_LABEL[kind]}
            </button>
            <h1 className="text-white font-heading text-2xl font-bold truncate">
              {editor.mode === 'create' ? `New ${KIND_LABEL[kind].toLowerCase()} article` : form.title}
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-zinc-800 text-gray-300 border border-white/10">
                {LANG_LABELS[form.lang]}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                  isPublished
                    ? 'bg-green-500/15 text-green-400 border-green-500/30'
                    : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                }`}
              >
                {isPublished ? 'Published' : 'Draft'}
              </span>
              {form.sourceId && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-zinc-800 text-gray-400 border border-white/10">
                  Repository original
                </span>
              )}
              {isPublished && form.slug && (
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-gold hover:underline"
                >
                  View on site ↗
                </a>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {editor.mode === 'edit' && form.sourceId && form.id && (
              <button
                type="button"
                onClick={resetOriginal}
                disabled={saving}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-red-900/40 hover:bg-red-800/60 text-red-300 border border-red-800/50 transition disabled:opacity-40"
                title="Remove the database override and use the article from the repository"
              >
                Use original version
              </button>
            )}
          </div>
        </div>

        {editorError && (
          <div className="mb-5 px-4 py-3 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 text-sm">
            {editorError}
          </div>
        )}

        <div className="space-y-5">
          <section className={sectionClass}>
            <h2 className="text-white font-heading font-semibold mb-4">Article details</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass} htmlFor="post-lang">Language</label>
                <select
                  id="post-lang"
                  className={`${fieldClass} disabled:opacity-60`}
                  value={form.lang}
                  disabled={lockLanguage}
                  onChange={(event) =>
                    updateForm({ lang: event.target.value as AdminLang })
                  }
                >
                  {ADMIN_LANGS.map((lang) => (
                    <option key={lang} value={lang}>
                      {LANG_LABELS[lang]} ({lang})
                    </option>
                  ))}
                </select>
                {lockLanguage && (
                  <p className="text-gray-500 text-[11px] mt-1">
                    Create the article first, then use “Copy to language” to make a variant.
                  </p>
                )}
              </div>
              <div>
                <label className={labelClass} htmlFor="post-category">Category *</label>
                <select
                  id="post-category"
                  className={fieldClass}
                  value={form.category}
                  onChange={(event) => updateForm({ category: event.target.value })}
                >
                  <option value="">Choose a category…</option>
                  {categoryChoices.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
                <p className="text-gray-500 text-[11px] mt-1">
                  Existing categories only, matching the current website structure.
                </p>
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="post-title">Title *</label>
                <input
                  id="post-title"
                  className={fieldClass}
                  value={form.title}
                  autoFocus
                  onChange={(event) => {
                    const title = event.target.value;
                    updateForm({
                      title,
                      ...(editor.mode === 'create' &&
                      (!form.slug || form.slug === slugify(form.title))
                        ? { slug: slugify(title) }
                        : {}),
                    });
                  }}
                  placeholder="Renting a car in Agadir: the complete guide"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="post-slug">Slug *</label>
                <input
                  id="post-slug"
                  className={fieldClass}
                  value={form.slug}
                  onChange={(event) => updateForm({ slug: slugify(event.target.value) })}
                  placeholder="renting-a-car-agadir-guide"
                />
                <p className="text-gray-500 text-[11px] mt-1 break-all">
                  Public URL: <span className="text-gray-400">{previewUrl}</span>
                </p>
                {editor.mode === 'edit' && editor.initialSlug && form.slug !== editor.initialSlug && (
                  <p className="text-amber-400 text-[11px] mt-1">
                    Changing the slug changes the public URL; the old URL is not redirected automatically.
                  </p>
                )}
              </div>
              <div>
                <label className={labelClass} htmlFor="post-description">Description *</label>
                <textarea
                  id="post-description"
                  className={`${fieldClass} min-h-[86px]`}
                  value={form.description}
                  onChange={(event) => updateForm({ description: event.target.value })}
                  placeholder="Short summary shown on cards and in search results."
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="post-date">Publication date</label>
                <input
                  id="post-date"
                  type="date"
                  className={fieldClass}
                  value={form.date}
                  onChange={(event) => updateForm({ date: event.target.value })}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="post-updated">Updated date</label>
                <input
                  id="post-updated"
                  type="date"
                  className={fieldClass}
                  value={form.updatedDate}
                  onChange={(event) => updateForm({ updatedDate: event.target.value })}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="post-reading">Reading time (minutes)</label>
                <input
                  id="post-reading"
                  type="number"
                  min="1"
                  max="60"
                  className={fieldClass}
                  value={form.readingTime}
                  onChange={(event) => updateForm({ readingTime: event.target.value })}
                  placeholder="Automatic"
                />
                <p className="text-gray-500 text-[11px] mt-1">
                  Leave empty to calculate from the body ({words} word{words === 1 ? '' : 's'}).
                </p>
              </div>
              <div className="flex items-center">
                <label className="flex items-center gap-2 text-sm text-gray-300">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(event) => updateForm({ featured: event.target.checked })}
                    className="accent-gold"
                  />
                  Featured article
                </label>
              </div>
            </div>
          </section>

          <section className={sectionClass}>
            <h2 className="text-white font-heading font-semibold mb-4">Cover image</h2>
            <div className="grid md:grid-cols-[minmax(0,320px)_1fr] gap-5">
              <div>
                <div className="aspect-[16/10] rounded-lg overflow-hidden border border-white/10 bg-black">
                  {form.image ? (
                    <img src={form.image} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-gray-600 text-xs">
                      No image selected
                    </div>
                  )}
                </div>
                <input
                  ref={uploadRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => upload(event.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => uploadRef.current?.click()}
                  disabled={uploading}
                  className={`${secondaryButton} w-full mt-3`}
                >
                  {uploading ? 'Compressing and uploading…' : 'Upload an owner photo'}
                </button>
                <p className="text-gray-500 text-[11px] mt-2">
                  Use photos from the approved folders only (<span className="text-gray-400">news blog</span>,{' '}
                  <span className="text-gray-400">New image</span>,{' '}
                  <span className="text-gray-400">inspiration</span>). Uploads are stored in Supabase.
                </p>
              </div>
              <div className="space-y-3">
                <div>
                  <label className={labelClass} htmlFor="post-image">Image URL or path</label>
                  <input
                    id="post-image"
                    className={fieldClass}
                    value={form.image}
                    onChange={(event) => updateForm({ image: event.target.value })}
                    placeholder="/images/journal/blog-post-reserver.webp"
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="post-alt">Image alt text *</label>
                  <input
                    id="post-alt"
                    className={fieldClass}
                    value={form.imageAlt}
                    onChange={(event) => updateForm({ imageAlt: event.target.value })}
                    placeholder="Describe what the photo shows"
                  />
                </div>
                <details className="rounded-lg border border-white/10 bg-black/30 p-3">
                  <summary className="text-sm text-gray-300 cursor-pointer select-none">
                    Choose an approved photo ({approvedImages.length})
                  </summary>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mt-3 max-h-72 overflow-y-auto pr-1">
                    {approvedImages.map((image) => (
                      <button
                        key={image.url}
                        type="button"
                        title={`${image.label} — ${image.source}`}
                        onClick={() =>
                          updateForm({
                            image: image.url,
                            imageAlt:
                              form.imageAlt ||
                              image.alt[form.lang] ||
                              image.alt.en ||
                              image.alt.fr ||
                              '',
                          })
                        }
                        className={`group rounded-lg overflow-hidden border transition ${
                          form.image === image.url
                            ? 'border-gold ring-1 ring-gold/50'
                            : 'border-white/10 hover:border-white/30'
                        }`}
                      >
                        <img
                          src={image.url}
                          alt=""
                          loading="lazy"
                          className="h-16 w-full object-cover group-hover:scale-105 transition"
                        />
                      </button>
                    ))}
                  </div>
                </details>
              </div>
            </div>
          </section>

          <section className={sectionClass}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="text-white font-heading font-semibold">Body (Markdown)</h2>
                <p className="text-gray-500 text-xs mt-1">
                  {words} word{words === 1 ? '' : 's'} · headings, bold, links, lists and quotes are supported.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  ['H2', '## ', '', 'Heading'],
                  ['Bold', '**', '**', 'bold text'],
                  ['Italic', '_', '_', 'italic text'],
                  ['Link', '[', '](https://)', 'link text'],
                  ['List', '- ', '', 'List item'],
                  ['Quote', '> ', '', 'Quoted text'],
                ].map(([label, before, after, placeholder]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => insertMarkdown(before, after, placeholder)}
                    className="px-2.5 py-1 rounded-md text-xs bg-zinc-800 hover:bg-zinc-700 text-gray-300 transition"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              ref={bodyRef}
              className={`${fieldClass} min-h-[380px] font-mono leading-relaxed`}
              value={form.body}
              onChange={(event) => updateForm({ body: event.target.value })}
              placeholder={'Write the article here…\n\n## First section\n\nParagraph text.'}
            />
          </section>

          {editor.mode === 'edit' && (
            <section className={sectionClass}>
              <h2 className="text-white font-heading font-semibold mb-2">Copy to another language</h2>
              <p className="text-gray-500 text-xs mb-4">
                Creates a new unpublished draft in the chosen language with the same fields. Translate the
                title and body before publishing; nothing is machine-translated.
              </p>
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-full sm:w-56">
                  <label className={labelClass} htmlFor="copy-lang">Target language</label>
                  <select
                    id="copy-lang"
                    className={fieldClass}
                    value={copyLang}
                    onChange={(event) => setCopyLang(event.target.value as AdminLang | '')}
                  >
                    <option value="">Choose a language…</option>
                    {ADMIN_LANGS.filter((lang) => lang !== form.lang).map((lang) => (
                      <option key={lang} value={lang}>
                        {LANG_LABELS[lang]} ({lang})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={copyToLanguage}
                  disabled={!copyLang || copying}
                  className={secondaryButton}
                >
                  {copying ? 'Creating draft…' : 'Create draft'}
                </button>
              </div>
            </section>
          )}
        </div>

        <div className="fixed bottom-0 left-0 right-0 md:left-64 bg-zinc-950/95 backdrop-blur border-t border-white/10 p-3 z-20">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-end gap-2">
            <button type="button" className={secondaryButton} onClick={() => setEditor(null)}>
              Cancel
            </button>
            <button
              type="button"
              className={secondaryButton}
              disabled={saving || uploading}
              onClick={() => save(false)}
            >
              {saving ? 'Saving…' : isPublished ? 'Unpublish (save as draft)' : 'Save draft'}
            </button>
            <button type="submit" className={primaryButton} disabled={saving || uploading}>
              {saving ? 'Saving…' : isPublished ? 'Save and keep published' : 'Publish'}
            </button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-white font-heading text-2xl font-bold">{KIND_LABEL[kind]}</h1>
          <p className="text-gray-500 text-xs mt-1">
            Manage {KIND_LABEL[kind].toLowerCase()} articles in all six languages. Drafts stay hidden until published.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={load} className={secondaryButton}>
            Refresh
          </button>
          <button type="button" onClick={openCreate} className={primaryButton}>
            New article
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`mb-5 px-4 py-3 rounded-lg border text-sm ${
            notice.type === 'success'
              ? 'bg-green-500/10 text-green-400 border-green-500/30'
              : 'bg-red-500/10 text-red-400 border-red-500/30'
          }`}
        >
          {notice.text}
        </div>
      )}

      {loadError && (
        <div className="mb-5 px-4 py-3 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 text-sm">
          {loadError}
        </div>
      )}

      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 mb-5">
        <div className="flex gap-1.5 flex-wrap" role="tablist" aria-label="Article status">
          {([
            ['active', `Active (${counts.active})`],
            ['published', `Published (${counts.published})`],
            ['drafts', `Drafts (${counts.drafts})`],
            ['trash', `Trash (${counts.trash})`],
          ] as [StatusTab, string][]).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={status === value}
              onClick={() => setStatus(value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                status === value
                  ? 'bg-gold/15 text-gold border border-gold/30'
                  : 'bg-zinc-900 text-gray-400 border border-white/5 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <select
            className={`${fieldClass} sm:w-44`}
            value={langFilter}
            onChange={(event) => setLangFilter(event.target.value as 'all' | AdminLang)}
            aria-label="Filter by language"
          >
            <option value="all">All languages</option>
            {ADMIN_LANGS.map((lang) => (
              <option key={lang} value={lang}>
                {LANG_LABELS[lang]}
              </option>
            ))}
          </select>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search articles…"
            aria-label="Search articles"
            className={`${fieldClass} sm:w-64`}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 bg-zinc-900/50 rounded-xl border border-white/5">
          <p className="text-gray-400 text-sm">
            {status === 'trash'
              ? 'Trash is empty.'
              : query
                ? 'No article matches this search.'
                : 'No articles in this view.'}
          </p>
          {status !== 'trash' && !query && (
            <button type="button" onClick={openCreate} className={`${primaryButton} mt-4`}>
              Write the first article
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((view) => (
            <div
              key={view.key}
              className="bg-zinc-900/80 backdrop-blur rounded-xl p-4 border border-white/5 flex flex-col md:flex-row md:items-center gap-4"
            >
              <div className="w-full md:w-24 shrink-0">
                <div className="aspect-[16/10] rounded-lg overflow-hidden bg-black border border-white/10">
                  {view.image ? (
                    <img
                      src={view.image}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-gray-600 text-[10px]">
                      No image
                    </div>
                  )}
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-white font-semibold truncate">{view.title}</h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-zinc-800 text-gray-300 border border-white/10 uppercase">
                    {view.lang}
                  </span>
                  {view.deleted ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-red-500/15 text-red-400 border border-red-500/30">
                      In trash
                    </span>
                  ) : view.published ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-green-500/15 text-green-400 border border-green-500/30">
                      Published
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/15 text-amber-400 border border-amber-500/30">
                      Draft
                    </span>
                  )}
                  {view.source !== 'static' && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-zinc-800 text-gray-400 border border-white/10">
                      {view.source === 'override' ? 'Edited original' : 'New'}
                    </span>
                  )}
                  {view.featured && !view.deleted && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-gold/15 text-gold border border-gold/30">
                      Featured
                    </span>
                  )}
                </div>
                <p className="text-gray-400 text-xs mt-1">
                  {view.category || 'No category'} · {view.date}
                  {view.updatedDate ? ` · updated ${view.updatedDate}` : ''}
                </p>
                {view.description && (
                  <p className="text-gray-500 text-xs mt-1 line-clamp-2">{view.description}</p>
                )}
              </div>
              <div className="flex items-center justify-end gap-2 shrink-0 flex-wrap">
                {view.deleted ? (
                  <button
                    type="button"
                    onClick={() => restore(view)}
                    disabled={busyKey === view.key}
                    className={secondaryButton}
                  >
                    {busyKey === view.key ? '…' : 'Restore'}
                  </button>
                ) : (
                  <>
                    {view.published && (
                      <a
                        href={publicArticleUrl(kind, view.lang, view.slug)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-2 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-gray-300 transition"
                      >
                        View
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(view)}
                      className={secondaryButton}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(view)}
                      disabled={busyKey === view.key}
                      className="px-3 py-2 rounded-lg text-xs font-medium bg-red-900/50 hover:bg-red-800/70 text-red-300 border border-red-800/50 transition disabled:opacity-50"
                    >
                      {busyKey === view.key ? '…' : 'Delete'}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
