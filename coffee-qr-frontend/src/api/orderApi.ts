import { axiosClient } from './axiosClient';
import { mapOrder } from './mappers';
import type { CreateOrderInput, Order, OrderDto } from '../types/order';

export async function createOrder(input: CreateOrderInput): Promise<Order> {
  const { data } = await axiosClient.post<OrderDto>('/orders', {
    userId: input.userId,
    tableId: input.tableId,
    sessionId: input.sessionId,
    items: input.items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      note: item.note?.trim() ? item.note.trim() : null,
    })),
  });
  return mapOrder(data);
}

export async function getOrders(): Promise<Order[]> {
  const { data } = await axiosClient.get<OrderDto[]>('/orders');
  return data.map(mapOrder);
}

export async function getOrder(id: number): Promise<Order> {
  const { data } = await axiosClient.get<OrderDto>(`/orders/${id}`);
  return mapOrder(data);
}
