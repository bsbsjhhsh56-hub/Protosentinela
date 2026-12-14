import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Product {
  id: string;
  name: string;
  description: string | null;
  price_cents: number;
  active: boolean;
  image_path: string | null;
  created_at: string;
}

export interface Fee {
  id: string;
  label: string;
  kind: 'percent' | 'fixed';
  value: number;
  enabled: boolean;
  position: number;
  created_at: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface FeeLine {
  label: string;
  amountCents: number;
  kind: 'percent' | 'fixed';
  value: number;
}

export interface Biolink {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  background_image_url: string | null;
  background_image_path: string | null;
  overlay_opacity: number;
  created_at: string;
}

export interface AppearanceSettings {
  id: number;
  primary_color: string;
  card_color: string;
  checkout_background: string;
  created_at: string;
  updated_at: string;
}

export interface BiolinkItem {
  id: string;
  biolink_id: string;
  product_id: string;
  position: number;
}

export interface PaymentSettingsStatus {
  nexus_enabled: boolean;
  has_api_token: boolean;
  api_token_preview: string;
}

export const defaultAppearance: AppearanceSettings = {
  id: 1,
  primary_color: '#10b981',
  card_color: '#ffffff',
  checkout_background: '#f8fafc',
  created_at: '',
  updated_at: '',
};

// Picks dark or light text depending on the background's perceived brightness,
// so custom card/button colors never make labels unreadable.
export function readableTextColor(hex: string): string {
  const m = hex.replace('#', '');
  const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return '#0f172a';
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#0f172a' : '#ffffff';
}

export function productImageUrl(path: string | null): string | null {
  if (!path) return null;
  const { data } = supabase.storage.from('product-images').getPublicUrl(path);
  return data.publicUrl;
}

// All money math in integer cents — never floats — so the displayed total
// always equals subtotal + fees exactly.
export function computeFees(
  subtotalCents: number,
  fees: Fee[],
): { lines: FeeLine[]; feesTotalCents: number; totalCents: number } {
  const lines: FeeLine[] = [];
  let feesTotalCents = 0;

  for (const fee of fees) {
    if (!fee.enabled) continue;
    const amount =
      fee.kind === 'percent'
        ? Math.round((subtotalCents * fee.value) / 100)
        : Math.round(fee.value);
    if (amount <= 0) continue;
    lines.push({ label: fee.label, amountCents: amount, kind: fee.kind, value: fee.value });
    feesTotalCents += amount;
  }

  return { lines, feesTotalCents, totalCents: subtotalCents + feesTotalCents };
}

export function cartSubtotalCents(items: CartItem[]): number {
  return items.reduce((sum, i) => sum + i.product.price_cents * i.quantity, 0);
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function parseMoneyToCents(input: string): number {
  const normalized = input.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
  const parsed = Number.parseFloat(normalized);
  if (Number.isNaN(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}
