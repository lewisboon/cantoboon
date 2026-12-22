# Runs Cantoboon on any host that accepts containers. Not used by Cloudflare.
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
RUN npm run seed
USER node
EXPOSE 3000
CMD ["node", "--import", "tsx", "src/platform/node.ts"]
