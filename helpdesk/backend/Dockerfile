FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package*.json ./
# Use `npm ci` instead if you commit a package-lock.json (recommended).
RUN npm install --omit=dev && npm cache clean --force

COPY src ./src

# Run as the unprivileged user that ships with the node image
USER node
EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s \
  CMD wget -qO- http://127.0.0.1:${PORT:-5000}/api/health || exit 1

CMD ["node", "src/server.js"]
