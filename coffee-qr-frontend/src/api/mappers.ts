import type { Category, CategoryDto, Product, ProductDto } from '../types/product';
import type { User, UserDto } from '../types/user';
import type { Order, OrderDto, OrderItem, OrderItemDto } from '../types/order';
import {
  TICKET_STATUSES,
  type KitchenTicket,
  type KitchenTicketDto,
  type KitchenTicketItem,
  type KitchenTicketItemDto,
  type ProcessedEvent,
  type ProcessedEventDto,
  type TicketStatus,
} from '../types/kitchen';
import type {
  CloseSessionResult,
  CloseSessionResultDto,
  DiningTable,
  DiningTableDetail,
  DiningTableDetailDto,
  DiningTableDto,
  TableSession,
  TableSessionDto,
  TableStatus,
} from '../types/table';

/* ---------- snake_case (backend) → camelCase (UI) ---------- */

export const mapProduct = (d: ProductDto): Product => ({
  id: d.id,
  name: d.name,
  description: d.description ?? null,
  price: d.price,
  available: d.available !== false,
  categoryId: d.category_id,
  categoryName: d.category_name ?? null,
  imageUrl: d.image_url ?? null,
  createdAt: d.created_at,
  updatedAt: d.updated_at,
});

export const mapCategory = (d: CategoryDto): Category => ({
  id: d.id,
  name: d.name,
  active: d.active !== false,
  sortOrder: d.sort_order ?? 0,
});

export const mapUser = (d: UserDto): User => ({
  id: d.id,
  fullName: d.full_name,
  email: d.email,
  phone: d.phone ?? null,
  active: d.active !== false,
});

const mapOrderItem = (d: OrderItemDto): OrderItem => ({
  id: d.id,
  productId: d.product_id,
  productName: d.product_name,
  unitPrice: d.unit_price,
  quantity: d.quantity,
  lineTotal: d.line_total,
  note: d.note ?? null,
});

export const mapOrder = (d: OrderDto): Order => ({
  id: d.id,
  status: d.status,
  userId: d.user_id ?? null,
  tableId: d.table_id ?? null,
  sessionId: d.session_id ?? null,
  customerName: d.customer_name ?? null,
  customerPhone: d.customer_phone ?? null,
  totalAmount: d.total_amount,
  createdAt: d.created_at,
  updatedAt: d.updated_at ?? null,
  items: (d.items ?? []).map(mapOrderItem),
});

const toTicketStatus = (status: string): TicketStatus => {
  const upper = status.toUpperCase();
  return (TICKET_STATUSES as readonly string[]).includes(upper) ? (upper as TicketStatus) : 'NEW';
};

const mapTicketItem = (d: KitchenTicketItemDto): KitchenTicketItem => ({
  id: d.id,
  productId: d.product_id,
  productName: d.product_name,
  unitPrice: d.unit_price,
  quantity: d.quantity,
  note: d.note ?? null,
});

export const mapKitchenTicket = (d: KitchenTicketDto): KitchenTicket => ({
  id: d.id,
  orderId: d.order_id,
  eventId: d.event_id,
  customerName: d.customer_name ?? null,
  // Backend ghi "ONLINE" khi sự kiện không có tableId
  tableCode: d.table_code && d.table_code !== 'ONLINE' ? d.table_code : null,
  totalAmount: d.total_amount,
  status: toTicketStatus(d.status),
  createdAt: d.created_at,
  items: (d.items ?? []).map(mapTicketItem),
});

export const mapProcessedEvent = (d: ProcessedEventDto): ProcessedEvent => ({
  eventId: d.event_id,
  eventType: d.event_type,
  processedAt: d.processed_at,
});

const toTableStatus = (status: string): TableStatus => (status === 'SERVING' ? 'SERVING' : 'EMPTY');

export const mapTable = (d: DiningTableDto): DiningTable => ({
  id: d.id,
  code: d.code,
  seats: d.seats,
  status: toTableStatus(d.status),
  qrSecret: d.qr_secret,
});

export const mapTableDetail = (d: DiningTableDetailDto): DiningTableDetail => ({
  ...mapTable(d),
  activeSessionId: d.active_session_id && d.active_session_id > 0 ? d.active_session_id : null,
});

export const mapTableSession = (d: TableSessionDto): TableSession => ({
  id: d.id,
  tableId: d.table_id,
  code: d.code ?? `B${String(d.table_id).padStart(2, '0')}`,
  status: d.status === 'CLOSED' ? 'CLOSED' : 'ACTIVE',
  openedAt: d.opened_at,
  closedAt: d.closed_at ?? null,
});

export const mapCloseSession = (d: CloseSessionResultDto): CloseSessionResult => ({
  message: d.message,
  tableId: d.table_id,
  tableCode: d.table_code,
});
