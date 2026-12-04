FROM node:20-alpine
WORKDIR /app
# Build context is the repo root (see render.yaml) so this image can also
# bundle db/migrations/*.sql, which src/migrate.ts applies on startup
# against Render's managed Postgres (the local docker-compose Postgres
# auto-runs these via /docker-entrypoint-initdb.d; a Render Docker web
# service has no equivalent, so the app runs them itself).
COPY services/api/package.json ./
RUN npm install
COPY services/api/. .
COPY db ./db
RUN npm run build
EXPOSE 4000
CMD ["node", "dist/index.js"]
