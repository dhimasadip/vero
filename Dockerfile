FROM node:24-bookworm-slim AS web
WORKDIR /src/web
COPY apps/web/package*.json ./
RUN npm ci
COPY apps/web/ ./
RUN npm run build

FROM golang:1.25-bookworm AS server
WORKDIR /src/server
COPY apps/api/go.mod apps/api/go.sum ./
RUN go mod download
COPY apps/api/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/vero ./cmd/api

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates tzdata && rm -rf /var/lib/apt/lists/*
WORKDIR /srv/vero
COPY --from=server /out/vero ./vero
COPY --from=web /src/web/dist/ ./web/
ENV VERO_ADDR=0.0.0.0:8771 VERO_WEB_DIR=/srv/vero/web
USER 65532:65532
EXPOSE 8771
ENTRYPOINT ["/srv/vero/vero"]
