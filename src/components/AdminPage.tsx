import { useCallback, useEffect, useState } from 'react';
import { supabase, type Product, type Fee } from '@/lib/supabase';
import { X, Loader2, AlertCircle, ShoppingBag, Link2, Percent, KeyRound, Palette, LogOut } from 'lucide-react';
import { ProductsAdmin } from '@/components/admin/ProductsAdmin';
import { FeesAdmin } from '@/components/admin/FeesAdmin';
import { BiolinksAdmin } from '@/components/admin/BiolinksAdmin';
import { IntegrationsAdmin } from '@/components/admin/IntegrationsAdmin';
import { AppearanceAdmin } from '@/components/admin/AppearanceAdmin';

type Tab = 'products' | 'fees' | 'biolinks' | 'appearance' | 'integrations';
const TABS: { id: Tab; label: string; icon: typeof ShoppingBag }[] = [
  { id: 'products', label: 'Produtos', icon: ShoppingBag },
  { id: 'fees', label: 'Taxas', icon: Percent },
  { id: 'biolinks', label: 'Biolinks', icon: Link2 },
  { id: 'appearance', label: 'Aparência', icon: Palette },
  { id: 'integrations', label: 'Integrações', icon: KeyRound },
];

export function AdminPage({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<Tab>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [fees, setFees] = useState<Fee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [productsRes, feesRes] = await Promise.all([
      supabase.from('products').select('*').order('created_at'),
      supabase.from('fees').select('*').order('position'),
    ]);
    if (productsRes.error || feesRes.error) setError('Erro ao carregar dados.');
    else { setProducts(productsRes.data ?? []); setFees(feesRes.data ?? []); }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function signOut() { await supabase.auth.signOut(); }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <h1 className="text-lg font-semibold text-slate-900">Gerenciar checkout</h1>
          <div className="flex items-center gap-3"><button onClick={signOut} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-red-600"><LogOut className="h-4 w-4" />Sair</button><button onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"><X className="h-4 w-4" />Voltar</button></div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="mb-6 flex flex-wrap gap-2">{TABS.map((item) => <button key={item.id} onClick={() => setTab(item.id)} className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${tab === item.id ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:text-slate-900'}`}><item.icon className="h-4 w-4" />{item.label}{item.id === 'fees' && ` (${fees.length}/10)`}</button>)}</div>
        {error && <div className="mb-6 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0" />{error}</div>}
        {loading ? <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div> : tab === 'products' ? <ProductsAdmin products={products} reload={load} onError={setError} /> : tab === 'fees' ? <FeesAdmin fees={fees} reload={load} onError={setError} /> : tab === 'biolinks' ? <BiolinksAdmin products={products} onError={setError} /> : tab === 'appearance' ? <AppearanceAdmin onError={setError} /> : <IntegrationsAdmin onError={setError} />}
      </main>
    </div>
  );
}
