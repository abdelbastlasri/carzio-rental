import { useEffect, useMemo, useRef, useState } from 'react';
import type { Car, Extra } from '../../types';
import { staticFleet } from '../../data/fleet';
import {
  adminFetch,
  publishingMessage,
  slugify,
  uploadImage,
  type DeployResult,
} from './adminApi';

interface CarRow {
  id: string;
  name: string;
  type: string;
  price_per_day: number | string;
  image: string | null;
  seats: number;
  doors: number;
  suitcases: number;
  transmission: string;
  ac: boolean;
  gps: boolean;
  touchscreen: boolean;
  insurance_band: 'low' | 'high';
  km: string;
  model: string;
  description: string;
  extras: Extra[] | null;
  visible: boolean;
  show_on_home: boolean;
  deleted: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

interface CarView extends Car {
  deleted: boolean;
  visible: boolean;
  showOnHome: boolean;
  sortOrder: number;
  source: 'static' | 'database';
  updatedAt?: string;
}

interface CarForm {
  id: string;
  name: string;
  type: string;
  pricePerDay: string;
  image: string;
  seats: string;
  doors: string;
  suitcases: string;
  transmission: 'Manual' | 'Automatic';
  ac: boolean;
  gps: boolean;
  touchscreen: boolean;
  insuranceBand: 'low' | 'high';
  km: string;
  model: string;
  description: string;
  extras: Extra[];
  visible: boolean;
  showOnHome: boolean;
  sortOrder: string;
}

type Tab = 'active' | 'hidden' | 'trash';

type EditorState = {
  mode: 'create' | 'edit';
  id?: string;
  source?: 'static' | 'database';
  form: CarForm;
};

const fieldClass =
  'w-full bg-black text-white border border-zinc-700 rounded-lg px-3 py-2 text-sm focus:border-gold focus:outline-none';
const labelClass = 'block text-xs text-gray-400 mb-1';
const sectionClass = 'bg-zinc-900/80 backdrop-blur rounded-xl p-5 border border-white/5';
const primaryButton =
  'px-4 py-2 rounded-lg text-sm font-semibold bg-gold hover:bg-gold-light text-black transition disabled:opacity-50 disabled:cursor-not-allowed';
const secondaryButton =
  'px-4 py-2 rounded-lg text-sm font-medium bg-zinc-800 hover:bg-zinc-700 text-gray-200 transition disabled:opacity-50';

function emptyForm(): CarForm {
  return {
    id: '',
    name: '',
    type: 'Economy',
    pricePerDay: '25',
    image: '',
    seats: '5',
    doors: '5',
    suitcases: '3',
    transmission: 'Manual',
    ac: true,
    gps: false,
    touchscreen: false,
    insuranceBand: 'low',
    km: 'Unlimited',
    model: '',
    description: '',
    extras: [],
    visible: true,
    showOnHome: false,
    sortOrder: '0',
  };
}

function formFromView(car: CarView): CarForm {
  return {
    id: car.id,
    name: car.name,
    type: car.type,
    pricePerDay: String(car.pricePerDay),
    image: car.image,
    seats: String(car.seats),
    doors: String(car.doors),
    suitcases: String(car.suitcases),
    transmission: car.transmission === 'Automatic' ? 'Automatic' : 'Manual',
    ac: car.ac,
    gps: car.gps,
    touchscreen: car.touchscreen,
    insuranceBand: car.insuranceBand,
    km: car.km,
    model: car.model,
    description: car.description,
    extras: car.extras.map((extra) => ({ ...extra })),
    visible: car.visible,
    showOnHome: car.showOnHome,
    sortOrder: String(car.sortOrder),
  };
}

function mergeCars(rows: CarRow[]): CarView[] {
  const map = new Map<string, CarView>();

  staticFleet.forEach((car, index) => {
    map.set(car.id, {
      ...car,
      visible: car.visible !== false,
      showOnHome: car.showOnHome === true,
      deleted: false,
      sortOrder: index,
      source: 'static',
    });
  });

  for (const row of rows) {
    const base = map.get(row.id);
    const price = Number(row.price_per_day) || 0;
    map.set(row.id, {
      id: row.id,
      name: row.name || base?.name || row.id,
      type: row.type || base?.type || 'Economy',
      pricePerDay: price,
      image: row.image || base?.image || '',
      seats: Number(row.seats) || base?.seats || 5,
      doors: Number(row.doors) || base?.doors || 5,
      suitcases: Number(row.suitcases) || 0,
      transmission: row.transmission === 'Automatic' ? 'Automatic' : 'Manual',
      ac: row.ac !== false,
      gps: row.gps === true,
      touchscreen: row.touchscreen === true,
      insuranceBand: row.insurance_band === 'high' ? 'high' : 'low',
      km: row.km || 'Unlimited',
      model: row.model || '',
      description: row.description || '',
      extras: Array.isArray(row.extras) ? row.extras : [],
      visible: row.visible !== false,
      showOnHome: row.show_on_home === true,
      deleted: row.deleted === true,
      sortOrder: Number(row.sort_order) || 0,
      source: 'database',
      updatedAt: row.updated_at,
    });
  }

  return [...map.values()].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
  );
}

function bodyFromView(car: CarView, overrides: Record<string, unknown> = {}) {
  return {
    name: car.name,
    type: car.type,
    pricePerDay: car.pricePerDay,
    image: car.image,
    seats: car.seats,
    doors: car.doors,
    suitcases: car.suitcases,
    transmission: car.transmission,
    ac: car.ac,
    gps: car.gps,
    touchscreen: car.touchscreen,
    insuranceBand: car.insuranceBand,
    km: car.km,
    model: car.model,
    description: car.description,
    extras: car.extras,
    visible: car.visible,
    showOnHome: car.showOnHome,
    sortOrder: car.sortOrder,
    deleted: car.deleted,
    ...overrides,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

export default function AdminCars() {
  const [rows, setRows] = useState<CarRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [tab, setTab] = useState<Tab>('active');
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  const load = async () => {
    setLoadError(null);
    try {
      const data = await adminFetch<CarRow[]>('/api/admin/cars');
      setRows(Array.isArray(data) ? data : []);
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const cars = useMemo(() => mergeCars(rows), [rows]);

  const counts = useMemo(
    () => ({
      active: cars.filter((car) => !car.deleted && car.visible).length,
      hidden: cars.filter((car) => !car.deleted && !car.visible).length,
      trash: cars.filter((car) => car.deleted).length,
    }),
    [cars],
  );

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return cars.filter((car) => {
      if (tab === 'trash' && !car.deleted) return false;
      if (tab === 'active' && (car.deleted || !car.visible)) return false;
      if (tab === 'hidden' && (car.deleted || car.visible)) return false;
      if (!search) return true;
      return `${car.name} ${car.id} ${car.type} ${car.model}`.toLowerCase().includes(search);
    });
  }, [cars, tab, query]);

  const imageOptions = useMemo(() => {
    const set = new Set<string>();
    staticFleet.forEach((car) => car.image && set.add(car.image));
    rows.forEach((row) => row.image && set.add(row.image));
    return [...set];
  }, [rows]);

  const updateForm = (patch: Partial<CarForm>) => {
    setEditor((previous) =>
      previous ? { ...previous, form: { ...previous.form, ...patch } } : previous,
    );
  };

  const openCreate = () => {
    setEditorError(null);
    setEditor({ mode: 'create', form: emptyForm() });
  };

  const openEdit = (car: CarView) => {
    setEditorError(null);
    setEditor({
      mode: 'edit',
      id: car.id,
      source: car.source,
      form: formFromView(car),
    });
  };

  const save = async () => {
    if (!editor) return;
    const form = editor.form;
    const name = form.name.trim();
    if (!name) {
      setEditorError('The car name is required.');
      return;
    }
    const id = slugify(editor.mode === 'edit' ? editor.id || form.id : form.id || name);
    if (!id) {
      setEditorError('The car id must contain at least one letter or number.');
      return;
    }
    const price = Number(form.pricePerDay);
    if (!Number.isFinite(price) || price < 0) {
      setEditorError('Enter a valid daily price (0 or more).');
      return;
    }

    const body = {
      id,
      name,
      type: form.type,
      pricePerDay: price,
      image: form.image.trim(),
      seats: Math.max(1, Math.round(Number(form.seats) || 5)),
      doors: Math.max(1, Math.round(Number(form.doors) || 5)),
      suitcases: Math.max(0, Math.round(Number(form.suitcases) || 0)),
      transmission: form.transmission,
      ac: form.ac,
      gps: form.gps,
      touchscreen: form.touchscreen,
      insuranceBand: form.insuranceBand,
      km: form.km.trim() || 'Unlimited',
      model: form.model.trim(),
      description: form.description.trim(),
      extras: form.extras.filter((extra) => extra.name.trim()),
      visible: form.visible,
      showOnHome: form.showOnHome,
      sortOrder: Math.round(Number(form.sortOrder) || 0),
    };

    setSaving(true);
    setEditorError(null);
    try {
      const data = await adminFetch<{ publishing?: DeployResult }>(
        editor.mode === 'edit'
          ? `/api/admin/cars/${encodeURIComponent(id)}`
          : '/api/admin/cars',
        {
          method: editor.mode === 'edit' ? 'PUT' : 'POST',
          body: JSON.stringify(body),
        },
      );
      setNotice({ type: 'success', text: publishingMessage(data.publishing, 'Car') });
      setEditor(null);
      await load();
    } catch (error) {
      setEditorError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (car: CarView) => {
    if (!confirm(`Move "${car.name}" to Trash? It disappears from the website after the next rebuild and can be restored.`)) {
      return;
    }
    setBusyId(car.id);
    setNotice(null);
    try {
      const data = await adminFetch<{ publishing?: DeployResult }>(
        `/api/admin/cars/${encodeURIComponent(car.id)}`,
        { method: 'DELETE', body: JSON.stringify(bodyFromView(car)) },
      );
      setNotice({ type: 'success', text: publishingMessage(data.publishing, 'Car') });
      await load();
    } catch (error) {
      setNotice({ type: 'error', text: errorMessage(error) });
    } finally {
      setBusyId(null);
    }
  };

  const restore = async (car: CarView) => {
    setBusyId(car.id);
    setNotice(null);
    try {
      const data = await adminFetch<{ publishing?: DeployResult }>(
        `/api/admin/cars/${encodeURIComponent(car.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(bodyFromView(car, { deleted: false, visible: true })),
        },
      );
      setNotice({ type: 'success', text: publishingMessage(data.publishing, 'Car') });
      await load();
    } catch (error) {
      setNotice({ type: 'error', text: errorMessage(error) });
    } finally {
      setBusyId(null);
    }
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setEditorError(null);
    try {
      const result = await uploadImage(file, 'cars');
      updateForm({ image: result.url });
    } catch (error) {
      setEditorError(errorMessage(error));
    } finally {
      setUploading(false);
      if (uploadRef.current) uploadRef.current.value = '';
    }
  };

  if (loading) {
    return <div className="text-center text-gray-400 py-20">Loading cars...</div>;
  }

  if (editor) {
    const unlimited = editor.form.km.trim().toLowerCase() === 'unlimited';
    return (
      <form
        className="max-w-5xl mx-auto pb-24"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <button
              type="button"
              onClick={() => setEditor(null)}
              className="text-gray-400 hover:text-white text-sm mb-2 transition"
            >
              ← Back to cars
            </button>
            <h1 className="text-white font-heading text-2xl font-bold">
              {editor.mode === 'create' ? 'New car' : editor.form.name || 'Edit car'}
            </h1>
            <p className="text-gray-500 text-xs mt-1">
              {editor.mode === 'create'
                ? 'The car appears on the website after the automatic rebuild.'
                : editor.source === 'static'
                  ? 'This is a repository car. Saving creates a database override and leaves the source code untouched.'
                  : 'This car is stored in Supabase.'}
            </p>
          </div>
        </div>

        {editorError && (
          <div className="mb-5 px-4 py-3 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 text-sm">
            {editorError}
          </div>
        )}

        <div className="space-y-5">
          <section className={sectionClass}>
            <h2 className="text-white font-heading font-semibold mb-4">Vehicle identity</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="car-name">Name *</label>
                <input
                  id="car-name"
                  className={fieldClass}
                  value={editor.form.name}
                  onChange={(event) => {
                    const name = event.target.value;
                    updateForm({
                      name,
                      ...(editor.mode === 'create' && !editor.form.id
                        ? { id: slugify(name) }
                        : {}),
                    });
                  }}
                  placeholder="DACIA SANDERO STEPWAY"
                  autoFocus
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="car-id">Car id (URL key)</label>
                <input
                  id="car-id"
                  className={`${fieldClass} disabled:opacity-60`}
                  value={editor.form.id}
                  onChange={(event) => updateForm({ id: slugify(event.target.value) })}
                  placeholder="dacia-sandero-stepway"
                  disabled={editor.mode === 'edit'}
                />
                <p className="text-gray-500 text-[11px] mt-1">
                  Lowercase letters, numbers and hyphens. Used by prices and bookings.
                </p>
              </div>
              <div>
                <label className={labelClass} htmlFor="car-type">Category</label>
                <select
                  id="car-type"
                  className={fieldClass}
                  value={editor.form.type}
                  onChange={(event) => updateForm({ type: event.target.value })}
                >
                  <option value="Economy">Economy</option>
                  <option value="Compact">Compact</option>
                  <option value="SUV">SUV</option>
                </select>
              </div>
              <div>
                <label className={labelClass} htmlFor="car-model">Model year</label>
                <input
                  id="car-model"
                  className={fieldClass}
                  value={editor.form.model}
                  onChange={(event) => updateForm({ model: event.target.value })}
                  placeholder="2025"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="car-sort">Display order</label>
                <input
                  id="car-sort"
                  type="number"
                  className={fieldClass}
                  value={editor.form.sortOrder}
                  onChange={(event) => updateForm({ sortOrder: event.target.value })}
                />
                <p className="text-gray-500 text-[11px] mt-1">Lower numbers appear first.</p>
              </div>
            </div>
          </section>

          <section className={sectionClass}>
            <h2 className="text-white font-heading font-semibold mb-4">Photo</h2>
            <div className="grid md:grid-cols-[minmax(0,280px)_1fr] gap-5">
              <div>
                <div className="aspect-[16/10] rounded-lg overflow-hidden border border-white/10 bg-black">
                  {editor.form.image ? (
                    <img
                      src={editor.form.image}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-gray-600 text-xs">
                      No photo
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
                  {uploading ? 'Compressing and uploading…' : 'Upload a photo'}
                </button>
                <p className="text-gray-500 text-[11px] mt-2">
                  Photos are resized to 1600 px and stored as WebP. Use an owner-supplied photo.
                </p>
              </div>
              <div className="space-y-3">
                <div>
                  <label className={labelClass} htmlFor="car-image">Photo URL or path</label>
                  <input
                    id="car-image"
                    className={fieldClass}
                    value={editor.form.image}
                    onChange={(event) => updateForm({ image: event.target.value })}
                    placeholder="/images/fleet/dacia-logan.webp"
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="car-image-existing">Use an existing fleet photo</label>
                  <select
                    id="car-image-existing"
                    className={fieldClass}
                    value={imageOptions.includes(editor.form.image) ? editor.form.image : ''}
                    onChange={(event) => {
                      if (event.target.value) updateForm({ image: event.target.value });
                    }}
                  >
                    <option value="">Choose a photo…</option>
                    {imageOptions.map((image) => (
                      <option key={image} value={image}>
                        {image.split('/').pop()}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </section>

          <section className={sectionClass}>
            <h2 className="text-white font-heading font-semibold mb-4">Price and insurance</h2>
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className={labelClass} htmlFor="car-price">Price per day (€) *</label>
                <input
                  id="car-price"
                  type="number"
                  min="0"
                  step="1"
                  className={fieldClass}
                  value={editor.form.pricePerDay}
                  onChange={(event) => updateForm({ pricePerDay: event.target.value })}
                />
                <p className="text-gray-500 text-[11px] mt-1">
                  Also updates the live price used on the car cards.
                </p>
              </div>
              <div>
                <label className={labelClass} htmlFor="car-insurance">Insurance band</label>
                <select
                  id="car-insurance"
                  className={fieldClass}
                  value={editor.form.insuranceBand}
                  onChange={(event) =>
                    updateForm({ insuranceBand: event.target.value === 'high' ? 'high' : 'low' })
                  }
                >
                  <option value="low">Low</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>
          </section>

          <section className={sectionClass}>
            <h2 className="text-white font-heading font-semibold mb-4">Characteristics</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className={labelClass} htmlFor="car-seats">Seats</label>
                <input
                  id="car-seats"
                  type="number"
                  min="1"
                  className={fieldClass}
                  value={editor.form.seats}
                  onChange={(event) => updateForm({ seats: event.target.value })}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="car-doors">Doors</label>
                <input
                  id="car-doors"
                  type="number"
                  min="1"
                  className={fieldClass}
                  value={editor.form.doors}
                  onChange={(event) => updateForm({ doors: event.target.value })}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="car-bags">Bags</label>
                <input
                  id="car-bags"
                  type="number"
                  min="0"
                  className={fieldClass}
                  value={editor.form.suitcases}
                  onChange={(event) => updateForm({ suitcases: event.target.value })}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="car-transmission">Transmission</label>
                <select
                  id="car-transmission"
                  className={fieldClass}
                  value={editor.form.transmission}
                  onChange={(event) =>
                    updateForm({
                      transmission: event.target.value === 'Automatic' ? 'Automatic' : 'Manual',
                    })
                  }
                >
                  <option value="Manual">Manual</option>
                  <option value="Automatic">Automatic</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 mt-4">
              <div>
                <span className={labelClass}>Kilometres</span>
                <label className="flex items-center gap-2 text-sm text-gray-300 mb-2">
                  <input
                    type="checkbox"
                    checked={unlimited}
                    onChange={(event) => updateForm({ km: event.target.checked ? 'Unlimited' : '' })}
                    className="accent-gold"
                  />
                  Unlimited kilometres
                </label>
                {!unlimited && (
                  <input
                    className={fieldClass}
                    value={editor.form.km}
                    onChange={(event) => updateForm({ km: event.target.value })}
                    placeholder="e.g. 300 km/day"
                  />
                )}
              </div>
              <div>
                <span className={labelClass}>Equipment</span>
                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex items-center gap-2 text-sm text-gray-300">
                    <input
                      type="checkbox"
                      checked={editor.form.ac}
                      onChange={(event) => updateForm({ ac: event.target.checked })}
                      className="accent-gold"
                    />
                    Air conditioning
                  </label>
                  <label className="flex items-center gap-2 text-sm text-gray-300">
                    <input
                      type="checkbox"
                      checked={editor.form.gps}
                      onChange={(event) => updateForm({ gps: event.target.checked })}
                      className="accent-gold"
                    />
                    GPS
                  </label>
                  <label className="flex items-center gap-2 text-sm text-gray-300">
                    <input
                      type="checkbox"
                      checked={editor.form.touchscreen}
                      onChange={(event) => updateForm({ touchscreen: event.target.checked })}
                      className="accent-gold"
                    />
                    Touchscreen
                  </label>
                </div>
              </div>
            </div>
          </section>

          <section className={sectionClass}>
            <h2 className="text-white font-heading font-semibold mb-4">Description</h2>
            <textarea
              className={`${fieldClass} min-h-[120px]`}
              value={editor.form.description}
              onChange={(event) => updateForm({ description: event.target.value })}
              placeholder="Short description shown on the car page."
            />
          </section>

          <section className={sectionClass}>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-white font-heading font-semibold">Included extras</h2>
                <p className="text-gray-500 text-xs mt-1">
                  Leave empty if the car has no extras. Baby and booster seats are usually free.
                </p>
              </div>
              <button
                type="button"
                className={secondaryButton}
                onClick={() =>
                  updateForm({
                    extras: [...editor.form.extras, { name: '', price: 0, perDay: true }],
                  })
                }
              >
                Add extra
              </button>
            </div>
            {editor.form.extras.length === 0 ? (
              <p className="text-gray-500 text-sm">No extras.</p>
            ) : (
              <div className="space-y-2">
                {editor.form.extras.map((extra, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_110px_auto_auto] gap-2 items-center"
                  >
                    <input
                      className={fieldClass}
                      value={extra.name}
                      onChange={(event) => {
                        const extras = editor.form.extras.map((entry, entryIndex) =>
                          entryIndex === index ? { ...entry, name: event.target.value } : entry,
                        );
                        updateForm({ extras });
                      }}
                      placeholder="Baby Seat"
                      aria-label={`Extra ${index + 1} name`}
                    />
                    <input
                      type="number"
                      min="0"
                      className={fieldClass}
                      value={extra.price}
                      onChange={(event) => {
                        const extras = editor.form.extras.map((entry, entryIndex) =>
                          entryIndex === index
                            ? { ...entry, price: Number(event.target.value) || 0 }
                            : entry,
                        );
                        updateForm({ extras });
                      }}
                      aria-label={`Extra ${index + 1} price`}
                    />
                    <label className="flex items-center gap-2 text-xs text-gray-400">
                      <input
                        type="checkbox"
                        checked={extra.perDay}
                        onChange={(event) => {
                          const extras = editor.form.extras.map((entry, entryIndex) =>
                            entryIndex === index
                              ? { ...entry, perDay: event.target.checked }
                              : entry,
                          );
                          updateForm({ extras });
                        }}
                        className="accent-gold"
                      />
                      per day
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        updateForm({
                          extras: editor.form.extras.filter((_, entryIndex) => entryIndex !== index),
                        })
                      }
                      className="px-3 py-2 rounded-lg text-xs bg-red-900/50 hover:bg-red-800/70 text-red-300 border border-red-800/50 transition"
                      aria-label={`Remove extra ${index + 1}`}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className={sectionClass}>
            <h2 className="text-white font-heading font-semibold mb-4">Visibility</h2>
            <div className="flex flex-col gap-3">
              <label className="flex items-start gap-3 text-sm text-gray-300">
                <input
                  type="checkbox"
                  checked={editor.form.visible}
                  onChange={(event) => updateForm({ visible: event.target.checked })}
                  className="accent-gold mt-0.5"
                />
                <span>
                  Visible on the website
                  <span className="block text-gray-500 text-xs">
                    Uncheck to keep the car in the admin but hide it from customers.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-3 text-sm text-gray-300">
                <input
                  type="checkbox"
                  checked={editor.form.showOnHome}
                  onChange={(event) => updateForm({ showOnHome: event.target.checked })}
                  className="accent-gold mt-0.5"
                />
                <span>
                  Feature on the homepage
                  <span className="block text-gray-500 text-xs">
                    The homepage grid shows the featured cars (up to six recommended).
                  </span>
                </span>
              </label>
            </div>
          </section>
        </div>

        <div className="fixed bottom-0 left-0 right-0 md:left-64 bg-zinc-950/95 backdrop-blur border-t border-white/10 p-3 z-20">
          <div className="max-w-5xl mx-auto flex items-center justify-end gap-2">
            <button type="button" className={secondaryButton} onClick={() => setEditor(null)}>
              Cancel
            </button>
            <button type="submit" className={primaryButton} disabled={saving || uploading}>
              {saving ? 'Saving…' : editor.mode === 'create' ? 'Create car' : 'Save changes'}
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
          <h1 className="text-white font-heading text-2xl font-bold">Cars</h1>
          <p className="text-gray-500 text-xs mt-1">
            Add, edit, hide or remove vehicles. Changes rebuild the public site automatically.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            className={secondaryButton}
          >
            Refresh
          </button>
          <button type="button" onClick={openCreate} className={primaryButton}>
            New car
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

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
        <div className="flex gap-1.5 flex-wrap" role="tablist" aria-label="Car status">
          {([
            ['active', `Active (${counts.active})`],
            ['hidden', `Hidden (${counts.hidden})`],
            ['trash', `Trash (${counts.trash})`],
          ] as [Tab, string][]).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                tab === value
                  ? 'bg-gold/15 text-gold border border-gold/30'
                  : 'bg-zinc-900 text-gray-400 border border-white/5 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search cars…"
          aria-label="Search cars"
          className={`${fieldClass} md:max-w-xs`}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 bg-zinc-900/50 rounded-xl border border-white/5">
          <p className="text-gray-400 text-sm">
            {tab === 'trash' ? 'Trash is empty.' : query ? 'No car matches this search.' : 'No cars in this view.'}
          </p>
          {tab === 'active' && !query && (
            <button type="button" onClick={openCreate} className={`${primaryButton} mt-4`}>
              Add the first car
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((car) => (
            <div
              key={car.id}
              className="bg-zinc-900/80 backdrop-blur rounded-xl p-4 border border-white/5 flex flex-col sm:flex-row gap-4"
            >
              <div className="w-full sm:w-40 shrink-0">
                <div className="aspect-[16/10] rounded-lg overflow-hidden bg-black border border-white/10">
                  {car.image ? (
                    <img src={car.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-gray-600 text-[11px]">
                      No photo
                    </div>
                  )}
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-white font-semibold">{car.name}</h2>
                  {car.showOnHome && !car.deleted && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-gold/15 text-gold border border-gold/30">
                      Homepage
                    </span>
                  )}
                  {!car.visible && !car.deleted && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/15 text-amber-400 border border-amber-500/30">
                      Hidden
                    </span>
                  )}
                  {car.deleted && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-red-500/15 text-red-400 border border-red-500/30">
                      In trash
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-zinc-800 text-gray-400 border border-white/10">
                    {car.source === 'static' ? 'Repository' : 'Database'}
                  </span>
                </div>
                <p className="text-gray-400 text-xs mt-1">
                  {car.type} · {car.transmission} · {car.seats} seats · {car.doors} doors ·{' '}
                  {car.suitcases} bags · {car.ac ? 'A/C' : 'No A/C'} · {car.km}
                </p>
                <p className="text-gold text-sm font-semibold mt-2">€{car.pricePerDay}/day</p>
                {car.description && (
                  <p className="text-gray-500 text-xs mt-1 line-clamp-2">{car.description}</p>
                )}
              </div>
              <div className="flex sm:flex-col items-stretch justify-end gap-2 shrink-0">
                {car.deleted ? (
                  <button
                    type="button"
                    onClick={() => restore(car)}
                    disabled={busyId === car.id}
                    className={secondaryButton}
                  >
                    {busyId === car.id ? '…' : 'Restore'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openEdit(car)}
                      className={secondaryButton}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(car)}
                      disabled={busyId === car.id}
                      className="px-4 py-2 rounded-lg text-sm font-medium bg-red-900/50 hover:bg-red-800/70 text-red-300 border border-red-800/50 transition disabled:opacity-50"
                    >
                      {busyId === car.id ? '…' : 'Delete'}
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
