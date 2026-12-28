# Doim yoniq server (masalan, Railway) uchun. Baza va rasmlar shu yerda emas, serverga ulangan diskda turadi.
FROM node:26-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN DATA_DIR=/tmp/yigish npm run build
ENV NODE_ENV=production
CMD ["node", "scripts/server.mjs"]
