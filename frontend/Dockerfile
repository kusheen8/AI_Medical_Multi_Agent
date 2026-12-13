# ── Stage 1: Build the React Application ──
FROM node:22-alpine AS builder

WORKDIR /app

# Cache package dependencies
COPY package.json package-lock.json ./
RUN npm ci

# Copy source files
COPY . .

# Build-time environment variables for Vite
ARG VITE_API_BASE_URL=""
ARG VITE_GROQ_API_KEY=""

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_GROQ_API_KEY=$VITE_GROQ_API_KEY

# Compile production bundle into /app/dist
RUN npm run build

# ── Stage 2: Production Nginx Server ──
FROM nginx:1.27-alpine AS runner

# Remove default nginx static assets
RUN rm -rf /usr/share/nginx/html/*

# Copy built frontend assets from builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy custom Nginx configuration with SPA fallback
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose HTTP port
EXPOSE 80

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://127.0.0.1:80/ || exit 1

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]
