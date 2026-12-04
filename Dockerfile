FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
COPY web/package.json web/
COPY server/package.json server/
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json* ./
COPY server/package.json server/
RUN npm install --omit=dev --no-audit --no-fund --workspace server
COPY --from=build /app/server/src server/src
COPY --from=build /app/server/src/registry.generated.json server/src/registry.generated.json
COPY --from=build /app/web/dist web/dist
EXPOSE 8787
CMD ["node", "server/src/index.js"]
