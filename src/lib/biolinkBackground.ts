import { supabase } from '@/lib/supabase';

export async function uploadBiolinkBackground(file: File): Promise<string> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) throw new Error('Use JPG, PNG ou WebP.');
  if (file.size > 5 * 1024 * 1024) throw new Error('A imagem deve ter até 5 MB.');
  const extension = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1];
  const path = `biolinks/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from('biolink-backgrounds').upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error('Não foi possível enviar o fundo.');
  return path;
}

export function biolinkBackgroundUrl(path: string | null): string | null {
  if (!path) return null;
  return supabase.storage.from('biolink-backgrounds').getPublicUrl(path).data.publicUrl;
}
