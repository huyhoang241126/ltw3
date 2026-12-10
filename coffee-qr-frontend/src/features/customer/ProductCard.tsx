import { Coffee, Plus } from 'lucide-react';
import type { Product } from '../../types/product';
import { formatCurrency } from '../../utils/format';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { cn } from '../../utils/cn';

interface ProductCardProps {
  product: Product;
  quantityInCart: number;
  onAdd: (product: Product) => void;
}

export function ProductCard({ product, quantityInCart, onAdd }: ProductCardProps) {
  const soldOut = !product.available;
  return (
    <article
      className={cn(
        'flex gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-coffee-100 dark:bg-stone-900 dark:ring-stone-800',
        soldOut && 'opacity-55',
      )}
      aria-label={product.name}
    >
      <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-coffee-100 text-coffee-500 dark:bg-stone-800 dark:text-coffee-300">
        {product.imageUrl ? (
          <img src={product.imageUrl} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <Coffee className="size-9" aria-hidden />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-snug">{product.name}</h3>
          {soldOut && <Badge tone="red">Hết món</Badge>}
        </div>
        {product.description && (
          <p className="mt-0.5 line-clamp-2 text-sm text-stone-500 dark:text-stone-400">{product.description}</p>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <span className="font-bold text-coffee-700 dark:text-coffee-300">{formatCurrency(product.price)}</span>
          <Button
            size="md"
            onClick={() => onAdd(product)}
            disabled={soldOut}
            icon={<Plus className="size-4" aria-hidden />}
            aria-label={soldOut ? `${product.name} đã hết` : `Thêm ${product.name} vào giỏ`}
          >
            {soldOut ? 'Hết món' : quantityInCart > 0 ? `Thêm (${quantityInCart})` : 'Thêm'}
          </Button>
        </div>
      </div>
    </article>
  );
}
