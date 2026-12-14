import { useEffect, useState } from 'react';
import {
  supabase,
  productImageUrl,
  formatBRL,
  readableTextColor,
  type Biolink,
  type Product,
  type AppearanceSettings,
} from '@/lib/supabase';
import { biolinkBackgroundUrl } from '@/lib/biolinkBackground';
import { ShoppingBag, Loader2, AlertCircle } from 'lucide-react';

interface Props {
  slug: string;
  appearance: AppearanceSettings;
  onSelectProduct: (product: Product) => void;
}

export function BiolinkPage({ slug, appearance, onSelectProduct }: Props) {
  const [link, setLink] = useState<Biolink | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: linkData } = await supabase
        .from('biolinks')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();
      if (!linkData) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      const { data: items } = await supabase
        .from('biolink_items')
        .select('product_id, position')
        .eq('biolink_id', linkData.id)
        .order('position');
      const productIds = (items ?? []).map((i: { product_id: string }) => i.product_id);
      if (productIds.length === 0) {
        setLink(linkData);
        setLoading(false);
        return;
      }
      const { data: productsData } = await supabase
        .from('products')
        .select('*')
        .in('id', productIds)
        .eq('active', true);
      const ordered = productIds
        .map((id: string) => (productsData ?? []).find((p: Product) => p.id === id))
        .filter((p: Product | undefined): p is Product => !!p);
      setLink(linkData);
      setProducts(ordered);
      setLoading(false);
    })();
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
      </div>
    );
  }

  if (notFound || !link) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 px-4 text-center">
        <AlertCircle className="w-10 h-10 text-slate-500" />
        <h1 className="mt-4 text-lg font-semibold text-white">Página não encontrada</h1>
        <p className="mt-1 text-sm text-slate-400">Este link não existe ou foi removido.</p>
      </div>
    );
  }

  const background = link.background_image_path
    ? biolinkBackgroundUrl(link.background_image_path)
    : link.background_image_url;
  const overlay = Math.min(Math.max(link.overlay_opacity ?? 0.45, 0), 0.85);
  const primaryStyle = {
    backgroundColor: appearance.primary_color,
    color: readableTextColor(appearance.primary_color),
  };
  const cardStyle = { backgroundColor: appearance.card_color };

  return (
    <div className="min-h-screen relative" style={{ backgroundColor: appearance.checkout_background }}>
      {background && (
        <>
          <img
            src={background}
            alt=""
            className="fixed inset-0 h-full w-full object-cover"
            aria-hidden
          />
          <div className="fixed inset-0" style={{ backgroundColor: `rgba(0, 0, 0, ${overlay})` }} />
        </>
      )}

      <div className="relative">
        <header className="border-b border-black/10 backdrop-blur-sm" style={cardStyle}>
          <div className="max-w-xl mx-auto px-4 py-4 flex items-center gap-2">
            <ShoppingBag className="w-5 h-5" style={{ color: appearance.primary_color }} />
            <span className="font-semibold text-slate-900">{link.title}</span>
          </div>
        </header>

        <main className="max-w-xl mx-auto px-4 py-10">
          {link.subtitle && (
            <p className="text-center text-slate-600 mb-8">{link.subtitle}</p>
          )}

          {products.length === 0 ? (
            <div
              className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500"
              style={cardStyle}
            >
              Nenhum checkout disponível neste link ainda.
            </div>
          ) : (
            <div className="space-y-3">
              {products.map((p) => {
                const img = productImageUrl(p.image_path);
                return (
                  <button
                    key={p.id}
                    onClick={() => onSelectProduct(p)}
                    className="w-full flex items-center gap-4 rounded-xl border border-slate-200 p-4 text-left shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5"
                    style={cardStyle}
                  >
                    {img && (
                      <img
                        src={img}
                        alt={p.name}
                        className="w-14 h-14 rounded-lg object-cover shrink-0 border border-slate-100"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-900 truncate">{p.name}</p>
                      {p.description && (
                        <p className="text-sm text-slate-500 truncate">{p.description}</p>
                      )}
                    </div>
                    <span className="font-semibold text-slate-900 shrink-0">
                      {formatBRL(p.price_cents)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
