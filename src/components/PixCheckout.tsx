import { useEffect, useState } from 'react';
import { formatBRL, readableTextColor, type FeeLine, type AppearanceSettings, supabase } from '@/lib/supabase';
import { callEdgeFunction } from '@/lib/edge';
import { Loader2, Copy, Check, QrCode, AlertCircle, CheckCircle2 } from 'lucide-react';

interface PixData {
  pix_copia_cola: string;
  qr_code_base64: string;
  expires_at: string | null;
}

interface Props {
  orderId: string;
  totalCents: number;
  appearance: AppearanceSettings;
  feeLines: FeeLine[];
  subtotal: number;
  onDone: () => void;
}

export function PixCheckout({ orderId, totalCents, appearance, feeLines, subtotal, onDone }: Props) {
  const primaryStyle = {
    backgroundColor: appearance.primary_color,
    color: readableTextColor(appearance.primary_color),
  };
  const cardStyle = { backgroundColor: appearance.card_color };
  const [pix, setPix] = useState<PixData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    callEdgeFunction<PixData>('create-pix', { method: 'POST', body: { order_id: orderId } })
      .then(setPix)
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Erro ao gerar o Pix.'),
      )
      .finally(() => setLoading(false));
  }, [orderId]);

  // Poll payment status so the screen updates when the customer pays.
  useEffect(() => {
    const interval = setInterval(async () => {
      const { data } = await supabase
        .from('orders')
        .select('status')
        .eq('id', orderId)
        .maybeSingle();
      if (data?.status === 'paid') {
        setPaid(true);
        clearInterval(interval);
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [orderId]);

  function copyCode() {
    if (!pix) return;
    navigator.clipboard.writeText(pix.pix_copia_cola).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  if (paid) {
    return (
      <div className="rounded-2xl border border-slate-200 p-10 text-center" style={cardStyle}>
        <CheckCircle2 className="w-12 h-12 mx-auto" style={{ color: appearance.primary_color }} />
        <h2 className="mt-4 text-xl font-semibold text-slate-900">Pagamento confirmado!</h2>
        <div className="mx-auto mt-6 max-w-xs rounded-xl border border-slate-200 p-4 text-left text-sm">
          <p className="font-medium text-slate-900">Resumo do pedido</p>
          <div className="mt-2 space-y-1 text-slate-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatBRL(subtotal)}</span>
            </div>
            {feeLines.map((f: FeeLine, index: number) => (
              <div key={f.label} className="flex justify-between">
                <span>
                  Taxa {index + 1}/{feeLines.length}: {f.label}
                  {f.kind === 'percent' && <span className="text-slate-400"> ({f.value}%)</span>}
                </span>
                <span>{formatBRL(f.amountCents)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
              <span>Total</span>
              <span>{formatBRL(totalCents)}</span>
            </div>
          </div>
        </div>
        <button
          onClick={onDone}
          style={primaryStyle}
          className="mt-6 inline-flex items-center rounded-lg px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
        >
          Fazer novo pedido
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 p-10 text-center" style={cardStyle}>
        <Loader2 className="w-8 h-8 animate-spin text-slate-400 mx-auto" />
        <p className="mt-4 text-sm text-slate-500">Gerando seu Pix...</p>
      </div>
    );
  }

  if (error || !pix) {
    return (
      <div className="rounded-2xl border border-slate-200 p-10 text-center" style={cardStyle}>
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
        <p className="mt-4 text-sm text-red-700">{error || 'Não foi possível gerar o Pix.'}</p>
        <button
          onClick={onDone}
          className="mt-6 inline-flex items-center rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
        >
          Voltar
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 p-6 sm:p-8" style={cardStyle}>
      <div className="text-center">
        <div
          className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium"
          style={{ backgroundColor: `${appearance.primary_color}1a`, color: appearance.primary_color }}
        >
          <QrCode className="w-3.5 h-3.5" />
          Pix · Gateway Nexus
        </div>
        <p className="mt-3 text-3xl font-bold text-slate-900">{formatBRL(totalCents)}</p>
        <p className="text-sm text-slate-500">
          Escaneie o QR Code ou copie o código para pagar no app do seu banco.
        </p>
      </div>

      {pix.qr_code_base64 && (
        <div className="mt-6 flex justify-center">
          <img
            src={pix.qr_code_base64}
            alt="QR Code Pix"
            className="w-56 h-56 rounded-xl border border-slate-200"
          />
        </div>
      )}

      <div className="mt-6">
        <label className="text-xs font-medium uppercase tracking-wide text-slate-400">
          Pix copia e cola
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            readOnly
            value={pix.pix_copia_cola}
            onFocus={(e) => e.target.select()}
            className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-600 truncate focus:outline-none"
          />
          <button
            onClick={copyCode}
            style={primaryStyle}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-medium transition-opacity hover:opacity-90 shrink-0"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copiado' : 'Copiar'}
          </button>
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-slate-400">
        A confirmação aparece automaticamente nesta tela após o pagamento.
      </p>
    </div>
  );
}
