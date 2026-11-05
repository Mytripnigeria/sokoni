FROM node:24-slim

WORKDIR /app

# npm workspaces: install from the root lockfile, then build the domain package and the API.
COPY . .
RUN npm ci \
  && npm run build --workspace @sokoni/domain \
  && npm run db:generate --workspace @sokoni/api \
  && npm run build --workspace @sokoni/api

WORKDIR /app/services/api
ENV NODE_ENV=production

# Apply pending Prisma migrations before the API starts listening.
CMD ["sh", "-c", "npm run db:migrate:deploy && npm run start"]
