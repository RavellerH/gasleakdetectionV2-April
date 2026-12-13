FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
COPY apps/backend/package.json ./apps/backend/
COPY apps/frontend/package.json ./apps/frontend/
COPY apps/ru-frontend/package.json ./apps/ru-frontend/
COPY apps/gateway/package.json ./apps/gateway/
COPY packages/dashboard/package.json ./packages/dashboard/

RUN npm install

COPY packages/dashboard ./packages/dashboard
COPY apps/frontend ./apps/frontend
WORKDIR /app/apps/frontend

RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/apps/frontend/.next ./.next
COPY --from=builder /app/apps/frontend/public ./public
COPY --from=builder /app/apps/frontend/package.json ./
COPY --from=builder /app/node_modules ./node_modules

EXPOSE 3000

CMD ["npx", "next", "start", "-p", "3000"]

