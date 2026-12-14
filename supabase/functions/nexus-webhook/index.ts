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

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders });

  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return json({ error: 'Corpo inválido.' }, 400);

    const payload = body as Record<string, unknown>;
    if (payload.event !== 'payment.confirmed') {
      return json({ ok: true, ignored: payload.event ?? null });
    }

    const externalId = typeof payload.external_id === 'string' ? payload.external_id : null;
    const txId = typeof payload.transaction_id === 'string' ? payload.transaction_id : null;
    if (!externalId && !txId) return json({ error: 'Identificador ausente.' }, 400);

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } },
    );

    let query = supabase
      .from('orders')
      .update({
        status: 'paid',
        paid_at: new Date().toISOString(),
        payer_name: typeof payload.payer_name === 'string' ? payload.payer_name : null,
      })
      .eq('status', 'pending');

    query = externalId ? query.eq('id', externalId) : query.eq('pix_transaction_id', txId!);

    const { error } = await query;
    if (error) {
      console.error('nexus-webhook update failed', error.message);
      return json({ error: 'Falha ao atualizar pedido.' }, 500);
    }

    return json({ ok: true });
  } catch (err) {
    console.error('nexus-webhook failed', err);
    return json({ error: 'Erro interno.' }, 500);
  }
});
