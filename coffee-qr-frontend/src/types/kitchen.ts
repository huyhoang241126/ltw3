export const TICKET_STATUSES = ['NEW', 'CONFIRMED', 'PREPARING', 'READY', 'CANCELLED'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export interface KitchenTicketItemDto {
  id: number;
  product_id: number;
  product_name: string;
  unit_price: number;
  quantity: number;
  note: string | null;
}

export interface KitchenTicketDto {
  id: number;
  order_id: number;
  event_id: string;
  customer_name: string | null;
  table_code: string;
  total_amount: number;
  status: string;
  created_at: string;
  items: KitchenTicketItemDto[];
}

export interface ProcessedEventDto {
  event_id: string;
  event_type: string;
  processed_at: string;
}

export interface KitchenTicketItem {
  id: number;
  productId: number;
  productName: string;
  unitPrice: number;
  quantity: number;
  note: string | null;
}

export interface KitchenTicket {
  id: number;
  orderId: number;
  eventId: string;
  customerName: string | null;
  /** null khi backend ghi "ONLINE" (đơn không có tableId) */
  tableCode: string | null;
  totalAmount: number;
  status: TicketStatus;
  createdAt: string;
  items: KitchenTicketItem[];
}

export interface ProcessedEvent {
  eventId: string;
  eventType: string;
  processedAt: string;
}
