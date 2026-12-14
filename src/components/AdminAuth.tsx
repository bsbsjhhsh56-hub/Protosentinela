import { FormEvent, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LockKeyhole, Loader2, ShieldCheck } from 'lucide-react';

export function AdminAuth() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const result = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    if (result.error) {
      setMessage(mode === 'login' ? 'E-mail ou senha incorretos.' : 'Não foi possível criar o acesso.');
    } else if (mode === 'signup' && !result.data.session) {
      setMessage('Conta criada. Confirme o e-mail para entrar.');
    }
    setBusy(false);
  }

  return (
    <main className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-7 shadow-xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
          {mode === 'login' ? <LockKeyhole className="h-6 w-6" /> : <ShieldCheck className="h-6 w-6" />}
        </div>
        <h1 className="mt-5 text-center text-xl font-semibold text-slate-900">Painel administrativo</h1>
        <p className="mt-1 text-center text-sm text-slate-500">
          {mode === 'login' ? 'Entre para gerenciar seu checkout.' : 'Crie o acesso protegido do administrador.'}
        </p>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="E-mail"
            autoComplete="email"
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500"
          />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Senha"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500"
          />
          {message && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{message}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login' ? 'Entrar no painel' : 'Criar acesso'}
          </button>
        </form>
        <button
          type="button"
          onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMessage(''); }}
          className="mt-4 w-full text-sm font-medium text-emerald-700 hover:text-emerald-800"
        >
          {mode === 'login' ? 'Primeiro acesso? Criar conta' : 'Já tenho acesso? Entrar'}
        </button>
      </div>
    </main>
  );
}
