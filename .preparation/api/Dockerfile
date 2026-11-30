# Bun on musl Alpine, published for linux/amd64 and linux/arm64. On a pull the
# right one is picked automatically, which is what lets the same image tag run
# on an x86 server and on an ARM machine without rebuilding anything.
#
#   docker buildx build --platform linux/amd64,linux/arm64 -t <name> .
#
# Two stages: the first one installs the dependencies as root, the second one
# gets them owned by the unprivileged "bun" user that the base image provides.
FROM oven/bun:1-alpine AS deps

WORKDIR /app

# The manifest and the lockfile go in first: this layer only has to be rebuilt
# when a dependency changes, not when "src" does.
COPY package.json bun.lock ./

# Installs exactly what the lockfile describes, and only the packages listed as
# dependencies (typescript and @types/bun are build-time only).
RUN bun install --frozen-lockfile --production


FROM oven/bun:1-alpine

WORKDIR /app

# Port the HTTP server listens on; may be overridden with -e PORT=...
ENV PORT=3000

COPY --from=deps --chown=bun:bun /app/node_modules ./node_modules
COPY --chown=bun:bun package.json bun.lock tsconfig.json README.md ./
COPY --chown=bun:bun src ./src

USER bun:bun

EXPOSE 3000

# No POSTGRES_HOST is baked in on purpose: the container refuses to start until
# the address of the database is handed to it, so a missing setting is an
# immediate error instead of a server that answers 503 forever.
#
#   docker run -e POSTGRES_HOST=10.0.0.5 -p 3000:3000 -d <name>
ENTRYPOINT ["bun", "run", "src/index.ts"]
