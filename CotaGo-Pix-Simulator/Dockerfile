FROM node:24-alpine AS dependencies
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY prisma ./prisma
COPY prisma.config.ts tsconfig.json ./
COPY src ./src
RUN npm run build

FROM dependencies AS development
EXPOSE 3001
CMD ["sh", "-c", "npx prisma migrate deploy && npm run dev"]

FROM node:24-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=dependencies /app/dist ./dist
COPY --from=dependencies /app/generated ./generated
COPY --from=dependencies /app/prisma ./prisma
COPY --from=dependencies /app/prisma.config.ts ./prisma.config.ts
COPY --from=dependencies /app/package*.json ./
RUN npm prune --omit=dev --ignore-scripts
EXPOSE 3001
CMD ["npm", "start"]
