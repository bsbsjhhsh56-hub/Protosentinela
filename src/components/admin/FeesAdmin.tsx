import { useState } from 'react';
import { supabase, type Fee, formatBRL } from '@/lib/supabase';
import { Plus, Trash2, Percent, Banknote } from 'lucide-react';

interface Props {
  fees: Fee[];
  reload: () => Promise<void>;
  onError: (m: string) => void;
}

const MAX_FEES = 10;

export function FeesAdmin({ fees, reload, onError }: Props) {
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<'percent' | 'fixed'>('percent');
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);

  async function addFee() {
    if (fees.length >= MAX_FEES) {
      onError(`Limite de ${MAX_FEES} taxas atingido.`);
      return;
    }
    const parsed = Number.parseFloat(value.replace(',', '.'));
    if (!label.trim() || Number.isNaN(parsed) || parsed <= 0) {
      onError('Informe o nome da taxa e um valor válido.');
      return;
    }
    if (kind === 'percent' && parsed > 100) {
      onError('Taxa em porcentagem não pode passar de 100%.');
      return;
    }
    setSaving(true);
    const fixedCents = Math.round(parsed * 100);
    const { error } = await supabase.from('fees').insert({
      label: label.trim(),
      kind,
      value: kind === 'percent' ? parsed : fixedCents / 100,
      position: fees.length,
    });
    setSaving(false);
    if (error) {
      onError('Erro ao salvar taxa.');
      return;
    }
    setLabel('');
    setValue('');
    await reload();
  }

  async function toggleFee(f: Fee) {
    const { error } = await supabase.from('fees').update({ enabled: !f.enabled }).eq('id', f.id);
    if (error) onError('Erro ao atualizar a taxa.');
    else await reload();
  }

  async function deleteFee(id: string) {
    const { error } = await supabase.from('fees').delete().eq('id', id);
    if (error) onError('Erro ao excluir a taxa.');
    else await reload();
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-medium text-slate-900">Nova taxa</h3>
          <span className="text-xs text-slate-500">até {MAX_FEES} taxas</span>
        </div>
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Nome (ex: Taxa de serviço)"
            className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
          />
          <div className="relative">
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as 'percent' | 'fixed')}
              className="w-full appearance-none rounded-lg border border-slate-300 px-3 py-2 pr-9 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            >
              <option value="percent">Porcentagem</option>
              <option value="fixed">Valor fixo</option>
            </select>
            {kind === 'percent' ? (
              <Percent className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            ) : (
              <Banknote className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            )}
          </div>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={kind === 'percent' ? 'Valor (%) ex: 5' : 'Valor (R$) ex: 12,50'}
            inputMode="decimal"
            className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
          />
        </div>
        <button
          onClick={addFee}
          disabled={saving || fees.length >= MAX_FEES}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Plus className="w-4 h-4" />
          Adicionar taxa
        </button>
      </div>

      <div className="space-y-2">
        {fees.length === 0 && <p className="text-sm text-slate-500">Nenhuma taxa configurada.</p>}
        {fees.map((f) => (
          <div
            key={f.id}
            className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="font-medium text-slate-900 truncate">{f.label}</p>
              <p className="text-sm text-slate-500">
                {f.kind === 'percent'
                  ? `${f.value}% do subtotal`
                  : `${formatBRL(Math.round(f.value * 100))} fixo por pedido`}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => toggleFee(f)}
                className={`text-xs font-medium rounded-full px-3 py-1.5 transition-colors ${
                  f.enabled
                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
              >
                {f.enabled ? 'Ativa' : 'Inativa'}
              </button>
              <button
                onClick={() => deleteFee(f.id)}
                className="p-1.5 text-slate-400 hover:text-red-600 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
