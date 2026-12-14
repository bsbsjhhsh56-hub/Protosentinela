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

function serviceClient(req: Request) {
  const url = req.headers.get('x-supabase-url') ?? Deno.env.get('SUPABASE_URL') ?? '';
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  return createClient(url, key, { auth: { persistSession: false } });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders });

  try {
    const supabase = serviceClient(req);

    if (req.method === 'GET') {
      const { data, error } = await supabase
        .from('payment_settings')
        .select('id, nexus_enabled, nexus_api_token, updated_at')
        .eq('id', 1)
        .maybeSingle();
      if (error) return json({ error: 'Falha ao carregar configurações.' }, 500);
      return json({
        nexus_enabled: data?.nexus_enabled ?? false,
        has_api_token: !!data?.nexus_api_token,
        api_token_preview: data?.nexus_api_token ? mask(data.nexus_api_token) : '',
        updated_at: data?.updated_at ?? null,
      });
    }

    if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return json({ error: 'Corpo inválido.' }, 400);

    const { nexus_enabled } = body as Record<string, unknown>;
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof nexus_enabled === 'boolean') updates.nexus_enabled = nexus_enabled;

    const token = (body as Record<string, unknown>).nexus_api_token;
    if (typeof token !== 'string' || !token.trim().startsWith('nxp_live_')) {
      return json({ error: 'Use uma chave de produção NexusPag que comece com nxp_live_.' }, 400);
    }
    if (token.trim().length > 500) return json({ error: 'Token muito longo.' }, 400);
    updates.nexus_api_token = token.trim();

    const { error } = await supabase.from('payment_settings').update(updates).eq('id', 1);
    if (error) return json({ error: 'Falha ao salvar configurações.' }, 500);

    return json({ ok: true });
  } catch (err) {
    console.error('save-payment-settings failed', err);
    return json({ error: 'Erro interno.' }, 500);
  }
});

function mask(value: string): string {
  if (value.length <= 4) return '••••';
  return `${value.slice(0, 2)}••••${value.slice(-4)}`;
}
