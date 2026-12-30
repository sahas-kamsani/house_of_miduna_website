FROM node:24-bookworm-slim
WORKDIR /store
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
ENV NEXT_TELEMETRY_DISABLED=1
RUN --mount=type=bind,source=frontend,target=/src --mount=type=secret,id=ca \
    set -eu; \
    if [ -f /run/secrets/ca ]; then export npm_config_cafile=/run/secrets/ca; fi; \
    temp=$(mktemp -d); \
    cd "$temp"; cp -r /src/. .; \
    npm_config_cache="$temp/.npm" npm ci --no-audit --no-fund; \
    NEXT_PUBLIC_API_ORIGIN=http://api:5001 npm run build; \
    cp -r .next/standalone/. /store/; \
    cp -r .next/static /store/.next/; \
    cp -r public /store/; \
    cd /store; chown -R node:node .next; rm -rf "$temp"
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
RUN chmod -R a+rX /store
USER node
CMD ["node","server.js"]
