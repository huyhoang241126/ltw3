import { useCallback, useMemo } from 'react';
import { isRecord, storageKeys } from '../utils/storage';
import { useLocalValue } from './createLocalStore';

export const NOTE_MAX_LENGTH = 100;

export interface CartItem {
  productId: number;
  name: string;
  price: number;
  quantity: number;
  note: string;
}

function isCartItem(v: unknown): v is CartItem {
  return (
    isRecord(v) &&
    typeof v.productId === 'number' &&
    typeof v.name === 'string' &&
    typeof v.price === 'number' &&
    typeof v.quantity === 'number' &&
    typeof v.note === 'string'
  );
}

const isCart = (v: unknown): v is CartItem[] => Array.isArray(v) && v.every(isCartItem);
const EMPTY: CartItem[] = [];

/** Giỏ hàng lưu localStorage theo từng bàn (coffee.cart.<tableId>) */
export function useCart(tableId: number) {
  const [items, setItems, clear] = useLocalValue<CartItem[]>(storageKeys.cart(tableId), isCart, EMPTY);

  const addItem = useCallback(
    (product: { id: number; name: string; price: number }) =>
      setItems((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          return prev.map((i) => (i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i));
        }
        return [...prev, { productId: product.id, name: product.name, price: product.price, quantity: 1, note: '' }];
      }),
    [setItems],
  );

  const setQuantity = useCallback(
    (productId: number, quantity: number) =>
      setItems((prev) => prev.map((i) => (i.productId === productId ? { ...i, quantity: Math.max(1, quantity) } : i))),
    [setItems],
  );

  const setNote = useCallback(
    (productId: number, note: string) =>
      setItems((prev) =>
        prev.map((i) => (i.productId === productId ? { ...i, note: note.slice(0, NOTE_MAX_LENGTH) } : i)),
      ),
    [setItems],
  );

  const removeItem = useCallback(
    (productId: number) => setItems((prev) => prev.filter((i) => i.productId !== productId)),
    [setItems],
  );

  const totals = useMemo(
    () => ({
      count: items.reduce((sum, i) => sum + i.quantity, 0),
      subtotal: items.reduce((sum, i) => sum + i.price * i.quantity, 0),
    }),
    [items],
  );

  return { items, addItem, setQuantity, setNote, removeItem, clear, ...totals };
}
