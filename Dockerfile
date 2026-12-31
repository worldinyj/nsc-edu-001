FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY browser ./browser
RUN mkdir public && npm run build && npm prune --omit=dev
FROM node:22-bookworm-slim
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/public/firebase-client.js ./public/firebase-client.js
COPY package.json ./
COPY src ./src
COPY public ./public
COPY content ./content
ENV NODE_ENV=production STORAGE_MODE=memory CATALOG_MODE=snapshot RELEASE_PROFILE=preview PORT=3000
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node","src/server.mjs"]
