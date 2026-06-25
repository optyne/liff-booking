FROM node:22-alpine
WORKDIR /app

# Prisma 在 Alpine 需要 openssl
RUN apk add --no-cache openssl libc6-compat

# 安裝相依(含 dev:build / prisma CLI / ts-node 供 seed 用)
COPY package*.json ./
RUN npm ci

COPY prisma ./prisma
RUN npx prisma generate

COPY tsconfig.json nest-cli.json ./
COPY src ./src
RUN npm run build

COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh && mkdir -p uploads

EXPOSE 3000
CMD ["./docker-entrypoint.sh"]
