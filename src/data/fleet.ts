import { Car } from '../types';

type CarModel = Omit<Car, 'gps' | 'touchscreen' | 'insuranceBand'>;

const fleetModels: CarModel[] = [
  {
    id: 'dacia-sandero-stepway',
    name: 'DACIA SANDERO STEPWAY',
    type: 'Economy',
    pricePerDay: 25,
    image: '/images/fleet/dacia-sandero-stepway.webp',
    seats: 5,
    doors: 5,
    suitcases: 3,
    transmission: 'Automatic',
    ac: true,
    km: 'Unlimited',
    model: '2025',
    description: 'Spacious and robust Stepway version with automatic transmission, perfect for city and light off-road.',
    extras: [
      { name: 'Baby Seat', price: 0, perDay: true },
      { name: 'Booster Seat', price: 0, perDay: true },
    ],
  },
  {
    id: 'dacia-sandero-streetway',
    name: 'DACIA SANDERO STREETWAY',
    type: 'Economy',
    pricePerDay: 25,
    image: '/images/fleet/dacia-sandero-streetway.webp',
    seats: 5,
    doors: 5,
    suitcases: 3,
    transmission: 'Manual',
    ac: true,
    km: 'Unlimited',
    model: '2025',
    description: 'Urban-ready Streetway edition with a bold design and practical features.',
    extras: [
      { name: 'Baby Seat', price: 0, perDay: true },
      { name: 'Booster Seat', price: 0, perDay: true },
    ],
  },
  {
    id: 'dacia-logan',
    name: 'DACIA LOGAN',
    type: 'Economy',
    pricePerDay: 25,
    image: '/images/fleet/dacia-logan.webp',
    seats: 5,
    doors: 5,
    suitcases: 4,
    transmission: 'Manual',
    ac: true,
    km: 'Unlimited',
    model: '2025',
    description: 'Spacious and fuel efficient sedan, great for families and long journeys.',
    extras: [
      { name: 'Baby Seat', price: 0, perDay: true },
      { name: 'Booster Seat', price: 0, perDay: true },
    ],
  },
  {
    id: 'dacia-duster-bva',
    name: 'DACIA DUSTER',
    type: 'SUV',
    pricePerDay: 35,
    image: '/images/fleet/dacia-duster-automatic-2025.webp',
    seats: 5,
    doors: 5,
    suitcases: 4,
    transmission: 'Automatic',
    ac: true,
    km: 'Unlimited',
    model: '2025',
    description: 'Robust SUV with automatic transmission and GPS, ideal for adventure.',
    extras: [
      { name: 'Baby Seat', price: 0, perDay: true },
      { name: 'Booster Seat', price: 0, perDay: true },
    ],
  },
  {
    id: 'dacia-duster-manual',
    name: 'DACIA DUSTER',
    type: 'SUV',
    pricePerDay: 35,
    image: '/images/fleet/dacia-duster-manual-2026.webp',
    seats: 5,
    doors: 5,
    suitcases: 4,
    transmission: 'Manual',
    ac: true,
    km: 'Unlimited',
    model: '2026',
    description: 'A versatile and comfortable SUV, the Dacia Duster is perfect for city drives and outdoor adventures. Enjoy generous space, excellent road comfort, and practicality for exploring Morocco. Ideal for couples, families, and small groups.',
    extras: [
      { name: 'Baby Seat', price: 0, perDay: true },
      { name: 'Booster Seat', price: 0, perDay: true },
    ],
  },
  {
    id: 'dacia-jogger',
    name: 'DACIA JOGGER',
    type: 'SUV',
    pricePerDay: 35,
    image: '/images/fleet/dacia-jogger.webp',
    seats: 7,
    doors: 5,
    suitcases: 4,
    transmission: 'Manual',
    ac: true,
    km: 'Unlimited',
    model: '2026',
    description: 'Family-friendly 7-seater with generous cargo space.',
    extras: [
      { name: 'Baby Seat', price: 0, perDay: true },
      { name: 'Booster Seat', price: 0, perDay: true },
    ],
  },
  {
    id: 'renault-clio-5',
    name: 'RENAULT CLIO 5',
    type: 'Compact',
    pricePerDay: 28,
    image: '/images/fleet/renault-clio-5.webp',
    seats: 5,
    doors: 5,
    suitcases: 3,
    transmission: 'Automatic',
    ac: true,
    km: 'Unlimited',
    model: '2026',
    description: 'Modern hatchback with touchscreen and automatic transmission.',
    extras: [
      { name: 'Baby Seat', price: 0, perDay: true },
      { name: 'Booster Seat', price: 0, perDay: true },
    ],
  },
  {
    id: 'peugeot-208',
    name: 'PEUGEOT 208',
    type: 'Compact',
    pricePerDay: 28,
    image: '/images/fleet/peugeot-208.webp',
    seats: 5,
    doors: 5,
    suitcases: 3,
    transmission: 'Manual',
    ac: true,
    km: 'Unlimited',
    model: '2025',
    description: 'Stylish French hatchback with GPS and touchscreen.',
    extras: [
      { name: 'Baby Seat', price: 0, perDay: true },
      { name: 'Booster Seat', price: 0, perDay: true },
    ],
  },
  {
    id: 'hyundai-i10-bva',
    name: 'HYUNDAI I10',
    type: 'Compact',
    pricePerDay: 25,
    image: '/images/fleet/hyundai-i10.webp',
    seats: 4,
    doors: 5,
    suitcases: 3,
    transmission: 'Automatic',
    ac: true,
    km: 'Unlimited',
    model: '2025',
    description: 'Compact automatic car, perfect for easy city driving.',
    extras: [
      { name: 'Baby Seat', price: 0, perDay: true },
      { name: 'Booster Seat', price: 0, perDay: true },
    ],
  },
  {
    id: 'vw-troc-automatic',
    name: 'VW T-ROC AUTOMATIC',
    type: 'SUV',
    pricePerDay: 55,
    image: '/images/fleet/vw-troc.webp',
    seats: 5,
    doors: 5,
    suitcases: 3,
    transmission: 'Automatic',
    ac: true,
    km: 'Unlimited',
    model: '2026',
    description: 'Premium compact SUV with automatic transmission and modern features.',
    extras: [
      { name: 'Baby Seat', price: 0, perDay: true },
      { name: 'Booster Seat', price: 0, perDay: true },
    ],
  },
  {
    id: 'kia-sportage',
    name: 'KIA SPORTAGE',
    type: 'SUV',
    pricePerDay: 55,
    image: '/images/fleet/kia-sportage.webp',
    seats: 5,
    doors: 5,
    suitcases: 5,
    transmission: 'Automatic',
    ac: true,
    km: 'Unlimited',
    model: '2026',
    description: 'Spacious SUV with GPS, touchscreen, and plenty of luggage space.',
    extras: [
      { name: 'Baby Seat', price: 0, perDay: true },
      { name: 'Booster Seat', price: 0, perDay: true },
    ],
  },
  {
    id: 'hyundai-tucson',
    name: 'HYUNDAI TUCSON',
    type: 'SUV',
    pricePerDay: 55,
    image: '/images/fleet/hyundai-tucson.webp',
    seats: 5,
    doors: 5,
    suitcases: 4,
    transmission: 'Automatic',
    ac: true,
    km: 'Unlimited',
    model: '2026',
    description: 'Popular SUV with automatic transmission, GPS and modern design.',
    extras: [
      { name: 'Baby Seat', price: 0, perDay: true },
      { name: 'Booster Seat', price: 0, perDay: true },
    ],
  },
];

const carFeatures: Record<string, { gps: boolean; touchscreen: boolean }> = {
  'dacia-sandero-stepway': { gps: false, touchscreen: false },
  'dacia-sandero-streetway': { gps: false, touchscreen: false },
  'dacia-logan': { gps: false, touchscreen: false },
  'hyundai-i10-bva': { gps: false, touchscreen: true },
  'peugeot-208': { gps: true, touchscreen: true },
  'renault-clio-5': { gps: false, touchscreen: true },
  'dacia-duster-bva': { gps: true, touchscreen: true },
  'dacia-duster-manual': { gps: true, touchscreen: true },
  'dacia-jogger': { gps: false, touchscreen: false },
  'kia-sportage': { gps: true, touchscreen: true },
  'vw-troc-automatic': { gps: true, touchscreen: true },
  'hyundai-tucson': { gps: true, touchscreen: true },
};

const homeFeatured = new Set([
  'dacia-sandero-stepway',
  'dacia-sandero-streetway',
  'dacia-logan',
  'dacia-duster-bva',
  'dacia-duster-manual',
  'dacia-jogger',
]);

const baseFleet: Car[] = fleetModels.map((car) => ({
  ...car,
  ...(carFeatures[car.id] || { gps: false, touchscreen: false }),
  insuranceBand: car.pricePerDay >= 40 ? 'high' : 'low',
  visible: true,
  showOnHome: homeFeatured.has(car.id),
}));

// The original repository cars, before any Supabase override. The admin uses
// this list so a static car can be edited even when it has no database row yet.
export const staticFleet: Car[] = baseFleet;

type GeneratedCar = Partial<Car> & {
  id: string;
  deleted?: boolean;
  visible?: boolean;
  showOnHome?: boolean;
};

// Written by scripts/sync-content.mjs from the admin `cars` table. Missing at
// build time means the static fleet above is used unchanged.
const generatedModules = import.meta.glob('./_generated/cars.json', {
  eager: true,
  import: 'default',
}) as Record<string, { cars?: GeneratedCar[] }>;
const generatedCars = Object.values(generatedModules).flatMap((module) => module.cars || []);

const fleetById = new Map(baseFleet.map((car) => [car.id, car]));

for (const row of generatedCars) {
  if (!row?.id) continue;
  if (row.deleted) {
    fleetById.delete(row.id);
    continue;
  }
  const base = fleetById.get(row.id);
  const price = Number(row.pricePerDay ?? base?.pricePerDay ?? 0);
  const merged: Car = {
    id: row.id,
    name: row.name || base?.name || row.id,
    type: row.type || base?.type || 'Economy',
    pricePerDay: price,
    image: row.image || base?.image || '',
    seats: Number(row.seats ?? base?.seats ?? 5),
    doors: Number(row.doors ?? base?.doors ?? 5),
    suitcases: Number(row.suitcases ?? base?.suitcases ?? 3),
    transmission: row.transmission || base?.transmission || 'Manual',
    ac: row.ac ?? base?.ac ?? true,
    gps: row.gps ?? base?.gps ?? false,
    touchscreen: row.touchscreen ?? base?.touchscreen ?? false,
    insuranceBand: row.insuranceBand || base?.insuranceBand || (price >= 40 ? 'high' : 'low'),
    km: row.km || base?.km || 'Unlimited',
    model: row.model ?? base?.model ?? '',
    description: row.description ?? base?.description ?? '',
    extras: Array.isArray(row.extras) ? row.extras : base?.extras || [],
    visible: row.visible !== false,
    showOnHome: row.showOnHome === true,
  };
  if (merged.visible === false) {
    fleetById.delete(row.id);
    continue;
  }
  fleetById.set(row.id, merged);
}

export const fleet: Car[] = [...fleetById.values()];
