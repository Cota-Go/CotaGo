FROM node:24-bookworm-slim AS development

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json neon.ts ./
COPY src ./src

ENV NODE_ENV=development
ENV NEXT_TELEMETRY_DISABLED=1
EXPOSE 3000
CMD ["./node_modules/.bin/next", "dev", "--webpack", "--hostname", "0.0.0.0"]
