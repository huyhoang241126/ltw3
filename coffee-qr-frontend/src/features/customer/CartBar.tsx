import { Link } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { formatCurrency } from '../../utils/format';

/** Thanh giỏ hàng dính dưới đáy màn hình */
export function CartBar({ tableId, count, subtotal }: { tableId: number; count: number; subtotal: number }) {
  if (count === 0) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-2xl px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <Link
        to={`/t/${tableId}/cart`}
        className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-coffee-700 px-4 text-white shadow-lg hover:bg-coffee-800"
      >
        <span className="flex items-center gap-2 font-semibold">
          <ShoppingBag className="size-5" aria-hidden />
          Giỏ hàng · {count} món
        </span>
        <span className="font-bold">Tạm tính {formatCurrency(subtotal)}</span>
      </Link>
    </div>
  );
}
