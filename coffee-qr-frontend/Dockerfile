# Stage 1: Build ứng dụng React + TypeScript bằng Vite
FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ARG VITE_API_BASE_URL=""
ARG VITE_PUBLIC_ORIGIN="http://localhost:3000"
ARG VITE_AUTH_ENABLED="false"

ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_PUBLIC_ORIGIN=${VITE_PUBLIC_ORIGIN}
ENV VITE_AUTH_ENABLED=${VITE_AUTH_ENABLED}

RUN npm run build

# Stage 2: Phục vụ bản tĩnh và reverse-proxy API qua Nginx
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

