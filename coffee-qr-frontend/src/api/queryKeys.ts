export const queryKeys = {
  products: ['products'] as const,
  product: (id: number) => ['products', id] as const,
  categories: ['categories'] as const,
  users: ['users'] as const,
  user: (id: number) => ['users', id] as const,
  orders: ['orders'] as const,
  order: (id: number) => ['orders', id] as const,
  kitchenTickets: ['kitchen', 'tickets'] as const,
  kitchenEvents: ['kitchen', 'events'] as const,
  tables: ['tables'] as const,
  table: (id: number) => ['tables', id] as const,
};
