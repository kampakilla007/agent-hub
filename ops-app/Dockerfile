FROM node:22-alpine
RUN apk add --no-cache rclone bash
WORKDIR /app
COPY server.js ./
COPY study.js ./
COPY learn.js ./
COPY cml.js ./
COPY scrub.js ./
COPY content ./content
COPY bank ./bank
COPY seed ./seed
COPY public ./public
RUN mkdir -p /data && chown node:node /data
USER node
ENV NODE_ENV=production PORT=8088 DATA_DIR=/data
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8088/healthz || exit 1
CMD ["node", "server.js"]
