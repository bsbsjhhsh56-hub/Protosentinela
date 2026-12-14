import { useCallback, useEffect, useState } from 'react';
import { supabase, type Product } from '@/lib/supabase';
import { Plus, Trash2, Loader2 } from 'lucide-react';
import { ProductImageUpload } from '@/components/ProductImageUpload';

interface Props {
  onError: (message: string) => void;
  products: Product[];
  reload: () => Promise<void>;
}

export function ProductsAdmin({ onError, products, reload }: Props) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [price, setPrice] = useState('');
  const [saving, setSaving] = useState(false);

  async function addProduct() {
    const cents = Math.round(parseFloat(price.replace(/\./g, '').replace(',', '.')) * 100);
    if (!name.trim() || !cents || cents <= 0) {
      onError('Informe nome e preço válidos.');
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('products').insert({
      name: name.trim(),
      description: desc.trim(),
      price_cents: cents,
      active: true,
    });
    setSaving(false);
    if (error) {
      onError('Erro ao salvar produto.');
      return;
    }
    setName('');
    setDesc('');
    setPrice('');
    await reload();
  }

  async function deleteProduct(id: string) {
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) {
      onError('Não foi possível excluir. Remova o produto dos Biolinks primeiro.');
      return;
    }
    await reload();
  }

  async function toggleActive(p: Product) {
    const { error } = await supabase.from('products').update({ active: !p.active }).eq('id', p.id);
    if (error) onError('Erro ao atualizar o produto.');
    else await reload();
  }

  return (
    <div className="space-y-6">
      <NewProductForm
        name={name}
        setName={setName}
        desc={desc}
        setDesc={setDesc}
        price={price}
        setPrice={setPrice}
        saving={saving}
        addProduct={addProduct}
      />
      <ProductList
        products={products}
        toggleActive={toggleActive}
        deleteProduct={deleteProduct}
        onError={onError}
        reload={reload}
      />
    </div>
  );
}

function NewProductForm(props: {
  name: string; setName: (v: string) => void;
  desc: string; setDesc: (v: string) => void;
  price: string; setPrice: (v: string) => void;
  saving: boolean;
  addProduct: () => void;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="grid sm:grid-cols-2 gap-3">
        <input
          value={props.name}
          onChange={(e) => props.setName(e.target.value)}
          placeholder="Nome do produto"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
        />
        <input
          value={props.price}
          onChange={(e) => props.setPrice(e.target.value)}
          placeholder="Preço (ex: 149,90)"
          inputMode="decimal"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
        />
        <input
          value={props.desc}
          onChange={(e) => props.setDesc(e.target.value)}
          placeholder="Descrição (opcional)"
          className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
        />
      </div>
      <button
        onClick={props.addProduct}
        disabled={props.saving}
        className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors disabled:opacity-60"
      >
        {props.saving && <Loader2 className="w-4 h-4 animate-spin" />}
        <Plus className="w-4 h-4" />
        Adicionar produto
      </button>
    </div>
  );
}

function ProductList(props: {
  products: Product[];
  toggleActive: (p: Product) => void;
  deleteProduct: (id: string) => void;
  onError: (m: string) => void;
  reload: () => Promise<void>;
}) {
  return (
    <div className="space-y-2">
      {props.products.length === 0 && (
        <p className="text-sm text-slate-500">Nenhum produto cadastrado.</p>
      )}
      {props.products.map((p) => (
        <div key={p.id} className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium text-slate-900 truncate">{p.name}</p>
              <p className="text-sm text-slate-500">
                {(p.price_cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => props.toggleActive(p)}
                className={`text-xs font-medium rounded-full px-3 py-1.5 transition-colors ${
                  p.active
                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
              >
                {p.active ? 'Ativo' : 'Inativo'}
              </button>
              <button
                onClick={() => props.deleteProduct(p.id)}
                className="p-1.5 text-slate-400 hover:text-red-600 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100">
            <ProductImageUpload product={p} onChange={() => props.reload()} onError={props.onError} />
          </div>
        </div>
      ))}
    </div>
  );
}
