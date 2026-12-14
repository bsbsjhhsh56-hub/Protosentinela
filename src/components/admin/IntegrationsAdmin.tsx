import { useCallback, useEffect, useState } from 'react';
import { callEdgeFunction } from '@/lib/edge';
import type { PaymentSettingsStatus } from '@/lib/supabase';
import { KeyRound, Loader2, Save, CheckCircle2, AlertCircle } from 'lucide-react';

export function IntegrationsAdmin({ onError }: { onError: (m: string) => void }) {
  const [status, setStatus] = useState<PaymentSettingsStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [apiToken, setApiToken] = useState('');
  const [enabled, setEnabled] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await callEdgeFunction<PaymentSettingsStatus>('save-payment-settings', {
        method: 'GET',
      });
      setStatus(data);
      setEnabled(data.nexus_enabled);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Erro ao carregar integrações.');
    }
    setLoading(false);
  }, [onError]);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    setSaving(true);
    setSaved(false);
    try {
      const token = apiToken.trim();
      if (!token.startsWith('nxp_live_')) {
        throw new Error('Use uma chave de produção NexusPag que comece com nxp_live_.');
      }
      const body: Record<string, unknown> = {
        nexus_enabled: enabled,
        nexus_api_token: token,
      };
      await callEdgeFunction('save-payment-settings', { method: 'POST', body });
      setSaved(true);
      setApiToken('');
      await load();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Erro ao salvar credenciais.');
    }
    setSaving(false);
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex items-center gap-2 mb-1">
          <KeyRound className="w-4 h-4 text-emerald-600" />
          <h3 className="font-medium text-slate-900">Gateway Nexus — API Pix</h3>
        </div>
        <p className="text-sm text-slate-500 mb-4">
          Suas credenciais ficam armazenadas no servidor e nunca aparecem para
          os clientes. Com a integração ativa, o checkout gera automaticamente
          o QR Code e o código Pix copia e cola ao finalizar a compra.
        </p>

        <label className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 mb-4 cursor-pointer">
          <span className="text-sm font-medium text-slate-700">
            Pagamento por Pix via Nexus
          </span>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
          />
        </label>

        <CredentialField
          label="Token da API (x-api-key)"
          value={apiToken}
          onChange={setApiToken}
          placeholder={
            status?.has_api_token ? `Salvo (${status.api_token_preview})` : 'nxp_live_...'
          }
          type="password"
        />

        <button
          onClick={save}
          disabled={saving}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Salvar credenciais
        </button>
        {saved && (
          <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-emerald-700">
            <CheckCircle2 className="w-4 h-4" />
            Credenciais salvas.
          </p>
        )}
      </div>

      <div className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 text-sm">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <p>
          O token salvo aparece apenas mascarado por segurança. Use uma chave
          de produção NexusPag começando com nxp_live_.
        </p>
      </div>
    </div>
  );
}

function CredentialField(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-slate-600">{props.label}</span>
      <input
        type={props.type ?? 'text'}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        placeholder={props.placeholder}
        autoComplete="new-password"
        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
      />
    </label>
  );
}
