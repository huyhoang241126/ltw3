export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? '',
  publicOrigin: (import.meta.env.VITE_PUBLIC_ORIGIN || window.location.origin).replace(/\/$/, ''),
  authEnabled: import.meta.env.VITE_AUTH_ENABLED === 'true',
};

export const SHOP_NAME = 'Coffee QR';
export const EUREKA_URL = 'http://localhost:8761';
export const RABBITMQ_URL = 'http://localhost:15672';
