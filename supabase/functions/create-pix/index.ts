import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const NEXUS_BASE_URL = 'https://nexuspag.com';

interface PixResult {
  pix_copia_cola: string;
  qr_code_base64: string;
  expires_at: string | null;
  transaction_id: string | null;
}

async function createPixCharge(
  apiToken: string,
  amount: number,
  description: string,
  externalId: string,
): Promise<PixResult> {
  const res = await fetch(`${NEXUS_BASE_URL}/api/pix/create`, {
    method: 'POST',
    headers: {
      'x-api-key': apiToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount,
      description,
      external_id: externalId,
    }),
  });

  const payload = await res.json().catch(() => null);

  if (!res.ok || !payload || payload.success !== true || !payload.transaction) {
    console.error('nexus pix/create failed', res.status);
    throw new Error('gateway_error');
  }

  const tx = payload.transaction;
  if (typeof tx.pix_copia_cola !== 'string' || !tx.pix_copia_cola) {
    throw new Error('gateway_invalid_response');
  }

  return {
    pix_copia_cola: tx.pix_copia_cola,
    qr_code_base64:
      typeof tx.qr_code_base64 === 'string' && tx.qr_code_base64.startsWith('data:image')
        ? tx.qr_code_base64
        : '',
    expires_at: typeof tx.expires_at === 'string' ? tx.expires_at : null,
    transaction_id: typeof tx.id === 'string' ? tx.id : null,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders });

  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);

  try {
    const body = await req.json().catch(() => null);
    const orderId = body && typeof (body as Record<string, unknown>).order_id === 'string'
      ? (body as Record<string, unknown>).order_id
      : null;
    if (!orderId) return json({ error: 'Pedido não informado.' }, 400);

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } },
    );

    const { data: settings } = await supabase
      .from('payment_settings')
      .select('nexus_enabled, nexus_api_token')
      .eq('id', 1)
      .maybeSingle();

    if (
      !settings?.nexus_enabled ||
      !settings.nexus_api_token ||
      !settings.nexus_api_token.startsWith('nxp_live_')
    ) {
      return json({ error: 'Pagamento por Pix não está configurado com um token NexusPag válido.' }, 400);
    }

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, total_cents, status, pix_copia_cola, qr_code_base64, pix_expires_at, pix_transaction_id')
      .eq('id', orderId)
      .maybeSingle();

    if (orderError || !order) return json({ error: 'Pedido não encontrado.' }, 404);

    if (order.status === 'paid') {
      return json({ error: 'Este pedido já foi pago.' }, 409);
    }

    // Reuse an existing unexpired charge instead of creating a duplicate.
    const hasLiveCharge =
      order.pix_copia_cola &&
      (!order.pix_expires_at || new Date(order.pix_expires_at) > new Date());
    if (hasLiveCharge) {
      return json({
        pix_copia_cola: order.pix_copia_cola,
        qr_code_base64: order.qr_code_base64 ?? '',
        expires_at: order.pix_expires_at,
      });
    }

    const amountReais = order.total_cents / 100;
    const result = await createPixCharge(
      settings.nexus_api_token,
      amountReais,
      `Pedido ${order.id.slice(0, 8)}`,
      order.id,
    );

    const { error: updateError } = await supabase
      .from('orders')
      .update({
        pix_copia_cola: result.pix_copia_cola,
        qr_code_base64: result.qr_code_base64,
        pix_expires_at: result.expires_at,
        pix_transaction_id: result.transaction_id,
        status: 'pending',
      })
      .eq('id', order.id);

    if (updateError) return json({ error: 'Falha ao registrar o Pix.' }, 500);

    return json({
      pix_copia_cola: result.pix_copia_cola,
      qr_code_base64: result.qr_code_base64,
      expires_at: result.expires_at,
    });
  } catch (err) {
    console.error('create-pix failed', err);
    if (err instanceof Error && err.message === 'gateway_error') {
      return json({ error: 'A gateway Nexus recusou a cobrança. Verifique as credenciais.' }, 502);
    }
    if (err instanceof Error && err.message === 'gateway_invalid_response') {
      return json({ error: 'Resposta inesperada da gateway Nexus.' }, 502);
    }
    return json({ error: 'Erro interno ao gerar o Pix.' }, 500);
  }
});
