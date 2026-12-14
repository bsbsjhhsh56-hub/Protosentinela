import { useCallback, useEffect, useState } from 'react';
import { supabase, slugify, type Biolink, type BiolinkItem, type Product } from '@/lib/supabase';
import { uploadBiolinkBackground, biolinkBackgroundUrl } from '@/lib/biolinkBackground';
import { Link2, Plus, Trash2, Copy, Check, Loader2, Upload } from 'lucide-react';

interface Props { products: Product[]; onError: (message: string) => void; }

export function BiolinksAdmin({ products, onError }: Props) {
  const [biolinks, setBiolinks] = useState<Biolink[]>([]);
  const [items, setItems] = useState<BiolinkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [linksRes, itemsRes] = await Promise.all([
      supabase.from('biolinks').select('*').order('created_at'),
      supabase.from('biolink_items').select('*').order('position'),
    ]);
    if (linksRes.error || itemsRes.error) onError('Erro ao carregar os Biolinks.');
    else { setBiolinks(linksRes.data ?? []); setItems(itemsRes.data ?? []); }
    setLoading(false);
  }, [onError]);

  useEffect(() => { load(); }, [load]);

  async function createBiolink() {
    if (!title.trim()) { onError('Informe um título para o Biolink.'); return; }
    setCreating(true);
    const slug = `${slugify(title)}-${Math.random().toString(36).slice(2, 6)}`;
    const { error } = await supabase.from('biolinks').insert({ slug, title: title.trim(), subtitle: subtitle.trim() });
    setCreating(false);
    if (error) { onError('Erro ao criar o Biolink.'); return; }
    setTitle(''); setSubtitle(''); await load();
  }

  async function toggleProduct(biolinkId: string, productId: string, included: boolean) {
    const result = included
      ? await supabase.from('biolink_items').delete().eq('biolink_id', biolinkId).eq('product_id', productId)
      : await supabase.from('biolink_items').insert({ biolink_id: biolinkId, product_id: productId, position: items.length });
    if (result.error) onError('Não foi possível atualizar os checkouts do Biolink.');
    await load();
  }

  async function saveBackground(link: Biolink, url: string, opacity: number) {
    const { error } = await supabase.from('biolinks').update({ background_image_url: url.trim() || null, overlay_opacity: opacity }).eq('id', link.id);
    if (error) onError('Não foi possível salvar o fundo.'); else await load();
  }

  async function uploadBackground(link: Biolink, file: File | undefined) {
    if (!file) return;
    try {
      const path = await uploadBiolinkBackground(file);
      const { error } = await supabase.from('biolinks').update({ background_image_path: path, background_image_url: null }).eq('id', link.id);
      if (error) throw new Error('Não foi possível salvar o fundo.');
      await load();
    } catch (error) { onError(error instanceof Error ? error.message : 'Não foi possível enviar o fundo.'); }
  }

  async function deleteBiolink(id: string) {
    const { error } = await supabase.from('biolinks').delete().eq('id', id);
    if (error) onError('Erro ao excluir o Biolink.'); else await load();
  }

  function copyLink(slug: string, id: string) {
    navigator.clipboard.writeText(`${window.location.origin}/b/${slug}`).then(() => {
      setCopiedId(id); window.setTimeout(() => setCopiedId(null), 2000);
    });
  }

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center gap-2"><Link2 className="h-4 w-4 text-emerald-600" /><h3 className="font-medium text-slate-900">Novo Biolink</h3></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Título (ex: Minha Loja)" className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500" />
          <input value={subtitle} onChange={(event) => setSubtitle(event.target.value)} placeholder="Subtítulo (opcional)" className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500" />
        </div>
        <button onClick={createBiolink} disabled={creating} className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60">{creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Criar Biolink</button>
      </div>

      {biolinks.length === 0 ? <p className="text-sm text-slate-500">Nenhum Biolink criado.</p> : biolinks.map((link) => {
        const included = new Set(items.filter((item) => item.biolink_id === link.id).map((item) => item.product_id));
        const background = link.background_image_path ? biolinkBackgroundUrl(link.background_image_path) : link.background_image_url;
        return (
          <div key={link.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><p className="font-medium text-slate-900">{link.title}</p>{link.subtitle && <p className="text-sm text-slate-500">{link.subtitle}</p>}<p className="mt-1 truncate text-xs text-slate-400">/b/{link.slug}</p></div>
              <div className="flex shrink-0 items-center gap-1"><button onClick={() => copyLink(link.slug, link.id)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900">{copiedId === link.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}{copiedId === link.id ? 'Copiado' : 'Copiar link'}</button><button onClick={() => deleteBiolink(link.id)} className="p-1.5 text-slate-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button></div>
            </div>

            <div className="mt-5 rounded-lg border border-slate-100 bg-slate-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Fundo da página</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
                <input defaultValue={link.background_image_url ?? ''} onBlur={(event) => saveBackground(link, event.target.value, Number(link.overlay_opacity ?? 0.45))} placeholder="Cole uma URL de imagem (opcional)" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500" />
                <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:border-emerald-500"><Upload className="h-4 w-4" />Enviar imagem<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => uploadBackground(link, event.target.files?.[0])} /></label>
              </div>
              <label className="mt-3 block text-xs text-slate-600">Escurecimento: {Math.round((link.overlay_opacity ?? 0.45) * 100)}%<input type="range" min="0" max="0.85" step="0.05" defaultValue={link.overlay_opacity ?? 0.45} onChange={(event) => saveBackground(link, link.background_image_url ?? '', Number(event.target.value))} className="mt-2 w-full accent-emerald-600" /></label>
              {background && <img src={background} alt="Prévia do fundo" className="mt-3 h-20 w-full rounded-lg object-cover" />}
            </div>

            <p className="mb-2 mt-4 text-xs font-medium uppercase tracking-wide text-slate-400">Checkouts neste Biolink ({included.size})</p>
            <div className="space-y-1.5">{products.map((product) => { const isIn = included.has(product.id); return <label key={product.id} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-100 px-3 py-2 hover:bg-slate-50"><input type="checkbox" checked={isIn} onChange={() => toggleProduct(link.id, product.id, isIn)} className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" /><span className="truncate text-sm text-slate-700">{product.name}</span><span className="ml-auto shrink-0 text-sm text-slate-500">{(product.price_cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span></label>; })}</div>
          </div>
        );
      })}
    </div>
  );
}
