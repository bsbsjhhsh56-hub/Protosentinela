import { useCallback, useEffect, useState } from 'react';
import {
  supabase,
  productImageUrl,
  computeFees,
  cartSubtotalCents,
  formatBRL,
  readableTextColor,
  defaultAppearance,
  type Product,
  type Fee,
  type CartItem,
  type FeeLine,
  type AppearanceSettings,
} from '@/lib/supabase';
import type { Session } from '@supabase/supabase-js';
import { CheckoutPage } from '@/components/CheckoutPage';
import { AdminPage } from '@/components/AdminPage';
import { AdminAuth } from '@/components/AdminAuth';
import { BiolinkPage } from '@/components/BiolinkPage';
import { PixCheckout } from '@/components/PixCheckout';

type View = 'checkout' | 'admin' | 'biolink' | 'biolink-checkout' | 'pix';

interface BiolinkTarget {
  slug: string;
  product: Product;
}

function getBiolinkSlug(): string | null {
  const match = window.location.pathname.match(/^\/b\/([a-z0-9-]+)\/?$/);
  return match ? match[1] : null;
}

function isAdminPath(): boolean {
  return window.location.pathname.replace(/\/+$/, '') === '/admin';
}

export default function App() {
  const [view, setView] = useState<View>('checkout');
  const [biolinkSlug, setBiolinkSlug] = useState<string | null>(null);
  const [biolinkTarget, setBiolinkTarget] = useState<BiolinkTarget | null>(null);
  const [pixOrderId, setPixOrderId] = useState<string | null>(null);
  const [pixTotal, setPixTotal] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [fees, setFees] = useState<Fee[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [onAdmin] = useState(isAdminPath);
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [appearance, setAppearance] = useState<AppearanceSettings>(defaultAppearance);

  useEffect(() => {
    const slug = getBiolinkSlug();
    if (slug) {
      setBiolinkSlug(slug);
      setView('biolink');
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionLoaded(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      (async () => {
        setSession(newSession);
      })();
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    supabase
      .from('appearance_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setAppearance(data);
      });
  }, []);

  const loadCatalog = useCallback(async () => {
    const [productsRes, feesRes] = await Promise.all([
      supabase.from('products').select('*').eq('active', true).order('created_at'),
      supabase.from('fees').select('*').eq('enabled', true).order('position'),
    ]);
    if (productsRes.data) setProducts(productsRes.data);
    if (feesRes.data) setFees(feesRes.data);
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const subtotal = cartSubtotalCents(cart);
  const { lines: feeLines, totalCents } = computeFees(subtotal, fees);

  async function placeOrder() {
    if (cart.length === 0) return;
    setPlacing(true);
    setError('');
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert({
        customer_name: name,
        customer_email: email,
        subtotal_cents: subtotal,
        fees_total_cents: computeFees(subtotal, fees).feesTotalCents,
        total_cents: totalCents,
        fee_snapshot: feeLines,
      })
      .select()
      .maybeSingle();
    if (orderError || !order) {
      setError('Não foi possível finalizar o pedido. Tente novamente.');
      setPlacing(false);
      return;
    }
    const items = cart.map((i) => ({
      order_id: order.id,
      product_id: i.product.id,
      product_name: i.product.name,
      unit_price_cents: i.product.price_cents,
      quantity: i.quantity,
    }));
    const { error: itemsError } = await supabase.from('order_items').insert(items);
    if (itemsError) {
      setError('Não foi possível registrar os itens do pedido.');
      setPlacing(false);
      return;
    }
    setPixOrderId(order.id);
    setPixTotal(totalCents);
    setCart([]);
    setPlacing(false);
    setView('pix');
  }

  if (onAdmin) {
    if (!sessionLoaded) {
      return <div className="min-h-screen bg-slate-950" />;
    }
    if (!session) {
      return <AdminAuth />;
    }
    return <AdminPage onBack={() => setView(biolinkSlug ? 'biolink' : 'checkout')} />;
  }

  if (view === 'biolink' && biolinkSlug) {
    return (
      <BiolinkPage
        slug={biolinkSlug}
        appearance={appearance}
        onSelectProduct={(product) => {
          setBiolinkTarget({ slug: biolinkSlug, product });
          setView('biolink-checkout');
        }}
      />
    );
  }

  if (view === 'pix' && pixOrderId) {
    return (
      <PixCheckout
        orderId={pixOrderId}
        totalCents={pixTotal}
        appearance={appearance}
        feeLines={feeLines}
        subtotal={subtotal}
        onDone={() => {
          setPixOrderId(null);
          setView(biolinkSlug ? 'biolink' : 'checkout');
        }}
      />
    );
  }

  if (view === 'biolink-checkout' && biolinkTarget) {
    return (
      <SingleProductCheckout
        product={biolinkTarget.product}
        fees={fees}
        appearance={appearance}
        name={name}
        setName={setName}
        email={email}
        setEmail={setEmail}
        placing={placing}
        error={error}
        onPlaceOrder={placeOrder}
        onBack={() => setView('biolink')}
      />
    );
  }

  return (
    <CheckoutPage
      products={products}
      fees={fees}
      cart={cart}
      setCart={setCart}
      name={name}
      setName={setName}
      email={email}
      setEmail={setEmail}
      placing={placing}
      error={error}
      onPlaceOrder={placeOrder}
      appearance={appearance}
    />
  );
}

interface SingleProductProps {
  product: Product;
  fees: Fee[];
  appearance: AppearanceSettings;
  name: string;
  setName: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  placing: boolean;
  error: string;
  onPlaceOrder: () => void;
  onBack: () => void;
}

function SingleProductCheckout(props: SingleProductProps) {
  const [quantity, setQuantity] = useState(1);
  const subtotal = props.product.price_cents * quantity;
  const { lines, totalCents } = computeFees(subtotal, props.fees);
  const img = productImageUrl(props.product.image_path);
  const primaryStyle = { backgroundColor: props.appearance.primary_color, color: readableTextColor(props.appearance.primary_color) };

  return (
    <div className="min-h-screen" style={{ backgroundColor: props.appearance.checkout_background }}>
      <main className="max-w-lg mx-auto px-4 py-10">
        <button
          onClick={props.onBack}
          className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors mb-6"
        >
          ← Voltar
        </button>

        <div className="rounded-2xl border border-slate-200 p-6" style={{ backgroundColor: props.appearance.card_color }}>
          <div className="flex items-start gap-4">
            {img && (
              <img
                src={img}
                alt={props.product.name}
                className="w-24 h-24 rounded-xl object-cover border border-slate-200 shrink-0"
              />
            )}
            <div className="min-w-0">
              <h1 className="text-lg font-semibold text-slate-900">{props.product.name}</h1>
              {props.product.description && (
                <p className="text-sm text-slate-500 mt-0.5">{props.product.description}</p>
              )}
              <p className="mt-2 text-xl font-bold text-slate-900">
                {formatBRL(props.product.price_cents)}
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between">
            <span className="text-sm text-slate-600">Quantidade</span>
            <div className="flex items-center rounded-lg border border-slate-300">
              <button
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3.5 py-1.5 text-slate-600 hover:text-slate-900"
              >
                −
              </button>
              <span className="w-8 text-center text-sm font-medium">{quantity}</span>
              <button
                onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                className="px-3.5 py-1.5 text-slate-600 hover:text-slate-900"
              >
                +
              </button>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-200 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatBRL(subtotal)}</span>
            </div>
            {lines.map((f: FeeLine) => (
              <div key={f.label} className="flex justify-between text-slate-600">
                <span>
                  {f.label}
                  {f.kind === 'percent' && <span className="text-slate-400"> ({f.value}%)</span>}
                </span>
                <span>{formatBRL(f.amountCents)}</span>
              </div>
            ))}
            <div className="flex justify-between pt-2 border-t border-slate-200 text-base font-semibold text-slate-900">
              <span>Total</span>
              <span>{formatBRL(totalCents)}</span>
            </div>
          </div>

          {props.error && (
            <p className="mt-4 rounded-lg bg-red-50 border border-red-200 text-red-700 px-3 py-2 text-sm">
              {props.error}
            </p>
          )}

          <div className="mt-6 space-y-3">
            <input
              value={props.name}
              onChange={(e) => props.setName(e.target.value)}
              placeholder="Seu nome"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            />
            <input
              value={props.email}
              onChange={(e) => props.setEmail(e.target.value)}
              placeholder="Seu e-mail"
              type="email"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            />
            <button
              onClick={props.onPlaceOrder}
              disabled={props.placing}
              style={primaryStyle}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              Gerar Pix · {formatBRL(totalCents)}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
