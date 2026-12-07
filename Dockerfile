# Stage 1: Build React SPA (dist/) and bundle Node.js server (server.mjs)
FROM node:22-slim AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Build Vite frontend (includes public/assets Herbalife PDFs into dist/)
RUN npm run build

# Bundle server.ts into lightweight ESM server.mjs (zero devDependencies needed at runtime)
RUN npx esbuild server.ts --bundle --platform=node --format=esm --packages=external --outfile=server.mjs

# Stage 2: Minimal production runtime for Google Cloud Run (fast cold starts)
FROM node:22-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.mjs ./server.mjs

EXPOSE 8080

CMD ["node", "server.mjs"]
