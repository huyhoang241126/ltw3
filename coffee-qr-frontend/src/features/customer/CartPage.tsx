import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, Minus, Plus, RotateCw, ShoppingBag, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { createOrder } from '../../api/orderApi';
import { queryKeys } from '../../api/queryKeys';
import { NOTE_MAX_LENGTH, useCart } from '../../hooks/useCart';
import { useMyOrders } from '../../hooks/useMyOrders';
import { useProducts } from '../../hooks/useProducts';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { cn } from '../../utils/cn';
import { formatCurrency } from '../../utils/format';
import { toApiError } from '../../utils/problemDetail';
import { useCustomerContext } from './customerContext';

type SubmitProblem = { kind: 'conflict' | 'busy' | 'bad'; message: string } | null;

export function CartPage() {
  const { tableId, session, user } = useCustomerContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const cart = useCart(tableId);
  const products = useProducts();
  const myOrders = useMyOrders(tableId, session.sessionId);

  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<SubmitProblem>(null);
  const inFlight = useRef(false);

  // Tải lại thực đơn sau 409 sẽ cho biết chính xác món nào vừa hết
  const unavailableIds = useMemo(() => {
    const set = new Set<number>();
    for (const p of products.data ?? []) {
      if (!p.available) set.add(p.id);
    }
    return set;
  }, [products.data]);

  const hasSoldOutInCart = cart.items.some((item) => unavailableIds.has(item.productId));

  const placeOrder = async () => {
    // Khóa kép: state + ref để chống bấm đúp trước khi React kịp render lại
    if (inFlight.current || cart.items.length === 0) return;
    inFlight.current = true;
    setSubmitting(true);
    setProblem(null);
    try {
      const order = await createOrder({
        userId: user.id,
        tableId,
        sessionId: session.sessionId,
        items: cart.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          note: item.note,
        })),
      });
      cart.clear();
      myOrders.addOrder(order.id, session.sessionId);
      void qc.invalidateQueries({ queryKey: queryKeys.orders });
      void qc.invalidateQueries({ queryKey: queryKeys.kitchenTickets });
      toast.success(`Đã đặt đơn #${order.id} thành công!`);
      navigate(`/t/${tableId}/orders/${order.id}`, { replace: true });
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.status === 409) {
        // 409: món vừa hết → tải lại thực đơn để tô đỏ đúng món trong giỏ
        await products.refetch();
        setProblem({
          kind: 'conflict',
          message: 'Có món vừa hết hàng. Vui lòng xóa món được đánh dấu đỏ khỏi giỏ trước khi đặt lại.',
        });
        toast.error('Có món vừa hết');
      } else if (apiError.status === 503 || apiError.status === 502 || apiError.status === 504 || apiError.status === 0) {
        setProblem({
          kind: 'busy',
          message: 'Hệ thống đang bận, vui lòng thử lại sau ít phút.',
        });
      } else {
        setProblem({ kind: 'bad', message: apiError.message });
        toast.error(apiError.message);
      }
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 px-3 pb-36 pt-3">
      <div className="flex items-center justify-between gap-2">
        <Link
          to={`/t/${tableId}/menu`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-coffee-700 hover:bg-coffee-100 dark:text-coffee-300 dark:hover:bg-stone-800"
        >
          <ArrowLeft className="size-4" aria-hidden /> Tiếp tục chọn món
        </Link>
        <h1 className="text-lg font-bold">Giỏ hàng · Bàn {session.tableCode}</h1>
      </div>

      {problem && (
        <div
          role="alert"
          className={cn(
            'flex flex-col gap-3 rounded-2xl border p-4 text-sm',
            problem.kind === 'busy'
              ? 'border-orange-300 bg-orange-50 text-orange-900 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-100'
              : 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-100',
          )}
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
            <div>
              <p className="font-semibold">
                {problem.kind === 'conflict'
                  ? 'Có món vừa hết'
                  : problem.kind === 'busy'
                    ? 'Hệ thống đang bận'
                    : 'Không đặt được đơn'}
              </p>
              <p className="mt-0.5">{problem.message}</p>
            </div>
          </div>
          {problem.kind === 'busy' && (
            <div>
              <Button
                size="sm"
                variant="warning"
                onClick={() => void placeOrder()}
                loading={submitting}
                icon={<RotateCw className="size-4" aria-hidden />}
              >
                Thử lại
              </Button>
            </div>
          )}
        </div>
      )}

      {cart.items.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="size-10" aria-hidden />}
          title="Giỏ hàng đang trống"
          description="Hãy chọn món trong thực đơn để đặt cho bàn của bạn."
          action={
            <Link
              to={`/t/${tableId}/menu`}
              className="inline-flex min-h-11 items-center rounded-xl bg-coffee-600 px-4 text-sm font-semibold text-white hover:bg-coffee-700"
            >
              Xem thực đơn
            </Link>
          }
        />
      ) : (
        <ul className="space-y-3">
          {cart.items.map((item) => {
            const soldOut = unavailableIds.has(item.productId);
            const noteId = `note-${item.productId}`;
            return (
              <li
                key={item.productId}
                className={cn(
                  'rounded-2xl bg-white p-4 shadow-sm ring-1 dark:bg-stone-900',
                  soldOut
                    ? 'ring-2 ring-red-500 bg-red-50/70 dark:bg-red-950/30 dark:ring-red-500'
                    : 'ring-coffee-100 dark:ring-stone-800',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold">{item.name}</h2>
                      {soldOut && <Badge tone="red">Vừa hết món · hãy xóa khỏi giỏ</Badge>}
                    </div>
                    <p className="text-sm text-stone-500 dark:text-stone-400">
                      {formatCurrency(item.price)} × {item.quantity} ={' '}
                      <strong className="text-coffee-700 dark:text-coffee-300">
                        {formatCurrency(item.price * item.quantity)}
                      </strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => cart.removeItem(item.productId)}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                    aria-label={`Xóa ${item.name} khỏi giỏ`}
                  >
                    <Trash2 className="size-5" aria-hidden />
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="inline-flex items-center rounded-xl border border-stone-200 dark:border-stone-700">
                    <button
                      type="button"
                      onClick={() => cart.setQuantity(item.productId, item.quantity - 1)}
                      disabled={item.quantity <= 1}
                      className="inline-flex size-11 items-center justify-center rounded-l-xl hover:bg-stone-100 disabled:opacity-40 dark:hover:bg-stone-800"
                      aria-label={`Giảm số lượng ${item.name}`}
                    >
                      <Minus className="size-4" aria-hidden />
                    </button>
                    <span className="min-w-10 text-center font-bold" aria-live="polite">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => cart.setQuantity(item.productId, item.quantity + 1)}
                      disabled={soldOut}
                      className="inline-flex size-11 items-center justify-center rounded-r-xl hover:bg-stone-100 disabled:opacity-40 dark:hover:bg-stone-800"
                      aria-label={`Tăng số lượng ${item.name}`}
                    >
                      <Plus className="size-4" aria-hidden />
                    </button>
                  </div>
                  <span className="text-xs text-stone-500">
                    {item.note.length}/{NOTE_MAX_LENGTH} ký tự
                  </span>
                </div>

                <div className="mt-2">
                  <label htmlFor={noteId} className="block text-xs font-medium text-stone-600 dark:text-stone-400">
                    Ghi chú cho bếp
                  </label>
                  <input
                    id={noteId}
                    type="text"
                    maxLength={NOTE_MAX_LENGTH}
                    value={item.note}
                    onChange={(e) => cart.setNote(item.productId, e.target.value)}
                    placeholder="Ít đá, ít đường..."
                    className="mt-1 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-base focus:border-coffee-600 focus:outline-none focus:ring-2 focus:ring-coffee-600/30 sm:text-sm dark:border-stone-700 dark:bg-stone-800"
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {cart.items.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-2xl border-t border-coffee-200 bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur dark:border-stone-800 dark:bg-stone-900/95">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-sm text-stone-600 dark:text-stone-400">
              Tạm tính ({cart.count} món, tổng chính thức tính từ máy chủ)
            </span>
            <span className="text-lg font-extrabold text-coffee-700 dark:text-coffee-300">
              {formatCurrency(cart.subtotal)}
            </span>
          </div>
          <Button
            size="lg"
            fullWidth
            loading={submitting}
            disabled={hasSoldOutInCart || submitting}
            onClick={() => void placeOrder()}
          >
            {hasSoldOutInCart ? 'Vui lòng xóa món đã hết khỏi giỏ' : 'Đặt món ngay'}
          </Button>
        </div>
      )}
    </div>
  );
}
