export interface Car {
  id: string;
  name: string;
  type: string;
  pricePerDay: number;
  image: string;
  seats: number;
  doors: number;
  suitcases: number;
  transmission: string;
  ac: boolean;
  gps: boolean;
  touchscreen: boolean;
  insuranceBand: 'low' | 'high';
  km: string;
  model: string;
  description: string;
  extras: Extra[];
  /** Public visibility in the admin; hidden cars stay in the database. */
  visible?: boolean;
  /** Show this car in the homepage featured grid. */
  showOnHome?: boolean;
}

export interface Extra {
  name: string;
  price: number;
  perDay: boolean;
}

export interface Location {
  id: string;
  name: string;
  airport: string;
  mapUrl: string;
  transportFee: number;
  /** Delivery price is confirmed with the customer before booking (no public rate). */
  onRequest?: boolean;
}

export interface PricingRule {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  multiplier: number;
  car_id: string | null;
  active: boolean;
  created_at: string;
}

export interface BookingRecord {
  id: string;
  car_name?: string;
  total_price?: number;
  days?: number;
  pickup_location?: string;
  dropoff_location?: string;
  pickup_date?: string;
  dropoff_date?: string;
  pickup_time?: string;
  dropoff_time?: string;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  customer_age?: number;
  flight_number?: string;
  extras?: string[];
  special_requests?: string;
  transport_fee?: number;
  insurance_type?: 'standard' | 'full';
  insurance_price?: number;
  insurance_franchise?: number;
  insurance_band?: 'low' | 'high';
  full_insurance?: boolean;
  full_insurance_price?: number;
  payment_method?: string;
  confirmation_method?: string;
  no_deposit_agreed?: boolean;
  status: 'pending' | 'availability_confirmed' | 'confirmed' | 'rejected' | 'completed' | 'cancelled';
  submitted_at?: string;
  availability_confirmed_at?: string;
  confirmed_at?: string;
  completed_at?: string;
  cancelled_at?: string;
  rejected_at?: string;
  responded_at?: string;
  gclid?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  landing_page?: string;
  attribution_captured_at?: string;
}

export interface ContactRecord {
  id: string;
  name: string;
  email: string;
  phone?: string;
  message: string;
  submitted_at?: string;
}

export interface Review {
  id: string;
  name: string;
  country?: string;
  rating: number;
  text: string;
  avatar: string;
  /** Optional relative date, localized at render time via Intl.RelativeTimeFormat. */
  date?: { count: number; unit: 'day' | 'week' | 'month' };
  /** Relative date already formatted by Google Places ("2 months ago"). */
  dateLabel?: string;
}
