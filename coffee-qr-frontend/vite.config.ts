import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Các tiền tố API được proxy sang API Gateway để tránh lỗi CORS khi chạy dev
const API_PREFIXES = ['/products', '/categories', '/users', '/orders', '/kitchen', '/tables'];

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const gateway = env.VITE_GATEWAY_URL || 'http://localhost:8080';
  const proxy = Object.fromEntries(
    API_PREFIXES.map((prefix) => [
      prefix,
      {
        target: gateway,
        changeOrigin: true,
        // Chỉ proxy request API (XHR/fetch), còn điều hướng trình duyệt thì trả về SPA
        bypass: (req: { headers: { accept?: string } }) =>
          req.headers.accept?.includes('text/html') ? '/index.html' : undefined,
      },
    ]),
  );
  return {
    plugins: [react(), tailwindcss()],
    server: { port: 5173, proxy },
    preview: { port: 4173, proxy },
  };
});
