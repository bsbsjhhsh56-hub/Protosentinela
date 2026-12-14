import { useState } from 'react';
import { Upload, Trash2, Loader2 } from 'lucide-react';
import { supabase, productImageUrl, type Product } from '@/lib/supabase';
import { uploadProductImage } from '@/lib/productImage';

interface Props {
  product: Product;
  onChange: () => void;
  onError: (message: string) => void;
}

export function ProductImageUpload({ product, onChange, onError }: Props) {
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(productImageUrl(product.image_path));

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      if (product.image_path) {
        await supabase.storage.from('product-images').remove([product.image_path]);
      }
      const path = await uploadProductImage(file);
      const { error } = await supabase
        .from('products')
        .update({ image_path: path })
        .eq('id', product.id);
      if (error) throw new Error('Falha ao salvar a imagem no produto.');
      setPreviewUrl(productImageUrl(path));
      onChange();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Falha no upload da imagem.');
    } finally {
      setUploading(false);
    }
  }

  async function handleRemove() {
    setUploading(true);
    try {
      if (product.image_path) {
        await supabase.storage.from('product-images').remove([product.image_path]);
      }
      await supabase.from('products').update({ image_path: null }).eq('id', product.id);
      setPreviewUrl(null);
      onChange();
    } catch {
      onError('Falha ao remover a imagem.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {previewUrl ? (
        <div className="relative group shrink-0">
          <img
            src={previewUrl}
            alt={product.name}
            className="w-20 h-20 rounded-xl object-cover border border-slate-200"
          />
          <button
            type="button"
            onClick={handleRemove}
            disabled={uploading}
            className="absolute -top-2 -right-2 rounded-full bg-white border border-slate-200 p-1 shadow-sm text-slate-500 hover:text-red-600 transition-colors"
            aria-label="Remover imagem"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <label className="shrink-0 w-20 h-20 rounded-xl border-2 border-dashed border-slate-300 flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-emerald-500 hover:text-emerald-600 text-slate-400 transition-colors">
          {uploading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <>
              <Upload className="w-5 h-5" />
              <span className="text-[10px] font-medium">Imagem</span>
            </>
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </label>
      )}
      <p className="text-xs text-slate-500 leading-relaxed">
        Imagem quadrada de até 2 MB (JPG, PNG, WebP). Aparece ao lado das
        informações do produto no checkout.
        {uploading && ' Enviando...'}
      </p>
    </div>
  );
}
