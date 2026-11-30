FROM node:24-bookworm-slim AS development

RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci
COPY tsconfig.json neon.ts ./
COPY src ./src

ENV NODE_ENV=development
ENV NEXT_TELEMETRY_DISABLED=1
EXPOSE 3000
CMD ["./node_modules/.bin/next", "dev", "--webpack", "--hostname", "0.0.0.0"]
