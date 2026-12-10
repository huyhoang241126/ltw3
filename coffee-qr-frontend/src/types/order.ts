export interface OrderItemDto {
  id: number;
  product_id: number;
  product_name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  note: string | null;
}

/** Order dùng @JsonInclude(NON_NULL) nên các field có thể vắng mặt */
export interface OrderDto {
  id: number;
  status: string;
  user_id?: number;
  table_id?: number;
  session_id?: number;
  customer_name?: string;
  customer_phone?: string;
  total_amount: number;
  created_at: string;
  updated_at?: string;
  items: OrderItemDto[];
}

export interface OrderItem {
  id: number;
  productId: number;
  productName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  note: string | null;
}

export interface Order {
  id: number;
  /** Trạng thái thực của đơn ở order_db (đồng bộ qua sự kiện kitchen.ticket.status-changed) */
  status: string;
  userId: number | null;
  tableId: number | null;
  sessionId: number | null;
  customerName: string | null;
  customerPhone: string | null;
  totalAmount: number;
  createdAt: string;
  updatedAt: string | null;
  items: OrderItem[];
}

export interface CreateOrderItemInput {
  productId: number;
  quantity: number;
  note?: string;
}

/** POST /orders: xác minh user, phiên bàn ACTIVE (qua TableClient) và từng món */
export interface CreateOrderInput {
  userId: number;
  tableId?: number;
  sessionId?: number;
  items: CreateOrderItemInput[];
}
