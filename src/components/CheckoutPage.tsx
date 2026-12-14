import {
  productImageUrl,
  computeFees,
  cartSubtotalCents,
  formatBRL,
  readableTextColor,
  type Product,
  type Fee,
  type CartItem,
  type FeeLine,
  type AppearanceSettings,
} from '@/lib/supabase';
import { ShoppingBag, Plus, Trash2, AlertCircle } from 'lucide-react';

interface Props {
  products: Product[];
  fees: Fee[];
  cart: CartItem[];
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
  name: string;
  setName: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  placing: boolean;
  error: string;
  onPlaceOrder: () => void;
  appearance: AppearanceSettings;
}

export function CheckoutPage(props: Props) {
  const subtotal = cartSubtotalCents(props.cart);
  const { lines: feeLines, totalCents } = computeFees(subtotal, props.fees);
  const primaryStyle = { backgroundColor: props.appearance.primary_color, color: readableTextColor(props.appearance.primary_color) };
  const cardStyle = { backgroundColor: props.appearance.card_color };

  function addToCart(product: Product) {
    props.setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  }

  function changeQty(productId: string, delta: number) {
    props.setCart((prev) =>
      prev
        .map((i) => (i.product.id === productId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    );
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: props.appearance.checkout_background }}>
      <header className="border-b border-slate-200" style={cardStyle}>
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-6 h-6" style={{ color: props.appearance.primary_color }} />
            <span className="text-lg font-semibold text-slate-900">Checkout</span>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        {props.error && (
          <div className="mb-6 flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {props.error}
          </div>
        )}

        <div className="grid md:grid-cols-[1fr_360px] gap-6 items-start">
          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-3">
              Produtos
            </h2>
            {props.products.length === 0 ? (
              <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                Nenhum produto disponível no momento.
              </div>
            ) : (
              <div className="space-y-3">
                {props.products.map((p) => {
                  const img = productImageUrl(p.image_path);
                  return (
                    <div
                      key={p.id}
                      className="rounded-xl border border-slate-200 p-4 flex items-center gap-4"
                      style={cardStyle}
                    >
                      {img && (
                        <img
                          src={img}
                          alt={p.name}
                          className="w-16 h-16 rounded-lg object-cover shrink-0 border border-slate-100"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-900 truncate">{p.name}</p>
                        {p.description && (
                          <p className="text-sm text-slate-500 truncate">{p.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <span className="font-semibold text-slate-900">
                          {formatBRL(p.price_cents)}
                        </span>
                        <button
                          onClick={() => addToCart(p)}
                          style={primaryStyle}
                          className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium transition-opacity hover:opacity-90"
                        >
                          <Plus className="w-4 h-4" />
                          Adicionar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="rounded-2xl border border-slate-200 p-5 md:sticky md:top-6" style={cardStyle}>
            <h2 className="font-semibold text-slate-900 mb-4">Seu pedido</h2>
            {props.cart.length === 0 ? (
              <p className="text-sm text-slate-500">Carrinho vazio.</p>
            ) : (
              <div className="space-y-3">
                {props.cart.map((i) => {
                  const img = productImageUrl(i.product.image_path);
                  return (
                    <div key={i.product.id} className="flex items-center gap-3">
                      {img && (
                        <img
                          src={img}
                          alt={i.product.name}
                          className="w-10 h-10 rounded-md object-cover shrink-0 border border-slate-100"
                        />
                      )}
                      <div className="flex items-center rounded-lg border border-slate-200">
                        <button
                          onClick={() => changeQty(i.product.id, -1)}
                          className="px-2.5 py-1 text-slate-600 hover:text-slate-900"
                        >
                          −
                        </button>
                        <span className="w-7 text-center text-sm font-medium">{i.quantity}</span>
                        <button
                          onClick={() => changeQty(i.product.id, 1)}
                          className="px-2.5 py-1 text-slate-600 hover:text-slate-900"
                        >
                          +
                        </button>
                      </div>
                      <span className="flex-1 text-sm text-slate-700 truncate">
                        {i.product.name}
                      </span>
                      <span className="text-sm font-medium text-slate-900">
                        {formatBRL(i.product.price_cents * i.quantity)}
                      </span>
                      <button
                        onClick={() =>
                          props.setCart((prev) =>
                            prev.filter((c) => c.product.id !== i.product.id),
                          )
                        }
                        className="text-slate-400 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-slate-200 space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatBRL(subtotal)}</span>
              </div>
              {feeLines.map((f: FeeLine) => (
                <div key={f.label} className="flex justify-between text-slate-600">
                  <span>
                    {f.label}
                    {f.kind === 'percent' && (
                      <span className="text-slate-400"> ({f.value}%)</span>
                    )}
                  </span>
                  <span>{formatBRL(f.amountCents)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 border-t border-slate-200 text-base font-semibold text-slate-900">
                <span>Total</span>
                <span>{formatBRL(totalCents)}</span>
              </div>
            </div>

            {props.cart.length > 0 && (
              <div className="mt-4 space-y-3">
                <input
                  value={props.name}
                  onChange={(e) => props.setName(e.target.value)}
                  placeholder="Seu nome"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                />
                <input
                  value={props.email}
                  onChange={(e) => props.setEmail(e.target.value)}
                  placeholder="Seu e-mail"
                  type="email"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                />
                <button
                  onClick={props.onPlaceOrder}
                  disabled={props.placing}
                  style={primaryStyle}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  Finalizar pedido · {formatBRL(totalCents)}
                </button>
              </div>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
