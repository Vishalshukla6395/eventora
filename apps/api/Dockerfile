FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci --omit=dev --workspace=@eventora/api --workspace=@eventora/shared --include-workspace-root=false
COPY packages/shared/src packages/shared/src
COPY apps/api/src apps/api/src
RUN mkdir -p /app/.local/registration-files && chown -R node:node /app/.local
USER node
EXPOSE 4100
CMD ["npm", "start", "--workspace=@eventora/api"]
