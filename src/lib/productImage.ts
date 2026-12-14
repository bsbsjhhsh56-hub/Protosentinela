import { supabase, type Product } from '@/lib/supabase';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_SIZE_BYTES = 2 * 1024 * 1024;

export async function uploadProductImage(file: File): Promise<string> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('Formato inválido. Use JPG, PNG, WebP ou GIF.');
  }
  if (file.size > MAX_SIZE_BYTES) {
    throw new Error('Imagem muito grande. O limite é 2 MB.');
  }
  const ext = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1];
  const path = `products/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('product-images').upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error('Falha ao enviar a imagem. Tente novamente.');
  return path;
}

export async function removeProductImage(product: Product): Promise<void> {
  if (!product.image_path) return;
  await supabase.storage.from('product-images').remove([product.image_path]);
}
