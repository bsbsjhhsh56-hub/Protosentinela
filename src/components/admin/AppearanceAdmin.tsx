import { useEffect, useState } from 'react';
import { supabase, type AppearanceSettings } from '@/lib/supabase';
import { Loader2, Palette, Save, CheckCircle2 } from 'lucide-react';

export function AppearanceAdmin({ onError }: { onError: (message: string) => void }) {
  const [settings, setSettings] = useState<AppearanceSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    supabase.from('appearance_settings').select('*').eq('id', 1).maybeSingle().then(({ data, error }) => {
      if (error) onError('Não foi possível carregar a aparência.');
      else setSettings(data);
    });
  }, [onError]);

  async function save() {
    if (!settings) return;
    setSaving(true);
    setSaved(false);
    const { error } = await supabase
      .from('appearance_settings')
      .update({
        primary_color: settings.primary_color,
        card_color: settings.card_color,
        checkout_background: settings.checkout_background,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);
    if (error) onError('Não foi possível salvar a aparência.');
    else setSaved(true);
    setSaving(false);
  }

  if (!settings) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2 mb-1">
          <Palette className="h-4 w-4 text-emerald-600" />
          <h3 className="font-medium text-slate-900">Aparência pública</h3>
        </div>
        <p className="mb-5 text-sm text-slate-500">Escolha as cores usadas nos botões, cartões e fundo do checkout e dos Biolinks.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <ColorField label="Botões principais" value={settings.primary_color} onChange={(value) => setSettings({ ...settings, primary_color: value })} />
          <ColorField label="Cartões" value={settings.card_color} onChange={(value) => setSettings({ ...settings, card_color: value })} />
          <ColorField label="Fundo do checkout" value={settings.checkout_background} onChange={(value) => setSettings({ ...settings, checkout_background: value })} />
        </div>
        <button onClick={save} disabled={saving} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar aparência
        </button>
        {saved && <span className="ml-3 inline-flex items-center gap-1 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" />Salvo</span>}
      </div>
    </div>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-slate-600">{label}</span>
      <div className="mt-1 flex gap-2">
        <input type="color" value={value} onChange={(event) => onChange(event.target.value)} className="h-10 w-12 cursor-pointer rounded border border-slate-300 bg-white p-1" />
        <input value={value} onChange={(event) => onChange(event.target.value)} pattern="^#[0-9A-Fa-f]{6}$" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500" />
      </div>
    </label>
  );
}
