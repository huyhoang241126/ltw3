import { useMemo, useState } from 'react';
import { Search, SearchX } from 'lucide-react';
import { toast } from 'sonner';
import { useProducts } from '../../hooks/useProducts';
import { useCart } from '../../hooks/useCart';
import type { Product } from '../../types/product';
import { normalizeText } from '../../utils/format';
import { useCustomerContext } from './customerContext';
import { ProductCard } from './ProductCard';
import { CartBar } from './CartBar';
import { SkeletonList } from '../../components/ui/Skeleton';
import { ErrorState } from '../../components/ui/ErrorState';
import { EmptyState } from '../../components/ui/EmptyState';
import { cn } from '../../utils/cn';

interface ProductGroup {
  key: string;
  name: string;
  products: Product[];
}

function groupByCategory(products: Product[]): ProductGroup[] {
  const map = new Map<string, ProductGroup & { categoryId: number }>();
  for (const p of products) {
    const name = p.categoryName ?? 'Khác';
    const key = `cat-${p.categoryId}`;
    const group = map.get(key) ?? { key, name, categoryId: p.categoryId, products: [] };
    group.products.push(p);
    map.set(key, group);
  }
  return [...map.values()].sort((a, b) => a.categoryId - b.categoryId);
}

export function MenuPage() {
  const { tableId } = useCustomerContext();
  const products = useProducts();
  const cart = useCart(tableId);
  const [keyword, setKeyword] = useState('');
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const allGroups = useMemo(() => groupByCategory(products.data ?? []), [products.data]);
  const groups = useMemo(() => {
    const q = normalizeText(keyword);
    if (!q) return allGroups;
    return allGroups
      .map((g) => ({ ...g, products: g.products.filter((p) => normalizeText(p.name).includes(q)) }))
      .filter((g) => g.products.length > 0);
  }, [allGroups, keyword]);

  const quantityOf = (id: number) => cart.items.find((i) => i.productId === id)?.quantity ?? 0;

  const handleAdd = (product: Product) => {
    cart.addItem(product);
    toast.success(`Đã thêm ${product.name}`, { id: `add-${product.id}`, duration: 1200 });
  };

  const scrollTo = (key: string) => {
    setActiveKey(key);
    document.getElementById(key)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="pb-28">
      <div className="sticky top-[60px] z-20 space-y-2 bg-coffee-50/95 px-3 pb-2 pt-3 backdrop-blur dark:bg-stone-950/95">
        <label className="relative block">
          <span className="sr-only">Tìm món theo tên</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-stone-400" aria-hidden />
          <input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm món..."
            className="min-h-11 w-full rounded-xl border border-stone-300 bg-white pl-10 pr-3 text-base focus:border-coffee-600 focus:outline-none focus:ring-2 focus:ring-coffee-600/30 dark:border-stone-700 dark:bg-stone-900"
          />
        </label>
        {allGroups.length > 0 && (
          <nav aria-label="Danh mục" className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
            {allGroups.map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => scrollTo(g.key)}
                aria-pressed={activeKey === g.key}
                className={cn(
                  'min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold whitespace-nowrap',
                  activeKey === g.key
                    ? 'border-coffee-600 bg-coffee-600 text-white'
                    : 'border-coffee-200 bg-white text-coffee-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200',
                )}
              >
                {g.name}
              </button>
            ))}
          </nav>
        )}
      </div>

      <div className="space-y-6 px-3 pt-2">
        {products.isPending && <SkeletonList count={4} className="h-28" />}
        {products.isError && <ErrorState error={products.error} onRetry={() => void products.refetch()} retrying={products.isFetching} />}
        {products.data && products.data.length === 0 && <EmptyState title="Thực đơn đang trống" description="Quán chưa có món nào." />}
        {products.data && products.data.length > 0 && groups.length === 0 && (
          <EmptyState icon={<SearchX className="size-10" aria-hidden />} title="Không tìm thấy món" description={`Không có món nào khớp "${keyword}".`} />
        )}
        {groups.map((g) => (
          <section key={g.key} id={g.key} className="scroll-mt-40" aria-labelledby={`${g.key}-title`}>
            <h2 id={`${g.key}-title`} className="mb-2 text-lg font-bold text-coffee-800 dark:text-coffee-200">
              {g.name}
            </h2>
            <div className="space-y-3">
              {g.products.map((p) => (
                <ProductCard key={p.id} product={p} quantityInCart={quantityOf(p.id)} onAdd={handleAdd} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <CartBar tableId={tableId} count={cart.count} subtotal={cart.subtotal} />
    </div>
  );
}
