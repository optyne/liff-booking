FROM node:22-alpine AS build
WORKDIR /app
# 前端建置時注入租戶與 LIFF 設定(每間店家可建各自 image)
ARG VITE_TENANT_SLUG=hotel-a
ARG VITE_LIFF_MODE=mock
ARG VITE_LIFF_ID=
ENV VITE_TENANT_SLUG=$VITE_TENANT_SLUG \
    VITE_LIFF_MODE=$VITE_LIFF_MODE \
    VITE_LIFF_ID=$VITE_LIFF_ID
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
