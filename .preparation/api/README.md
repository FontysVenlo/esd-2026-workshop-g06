# Group API

The example service of the workshop: an HTTP endpoint that answers with the group
id of this deployment, read from PostgreSQL.

Bun + TypeScript, [Elysia] for the routes, [Drizzle] as the database layer, and
one table with one row.

```
GET /group  ->  { "group": 10 }
                     ^ the id column of the tenant table
```

## Endpoints

| Route         | Answer                                                                |
| ------------- | --------------------------------------------------------------------- |
| `GET /group`    | `{"group": <id>}` — the group id, read from the database                |
| `GET /health`   | `{"status":"ok"}` — the process is up; it does not touch the database   |

Every failure answers `{"error": "<code>", "detail": "<what happened>"}`, so the
caller learns which link of the chain broke:

| Status | `error`                     | It means                                           |
| ------ | --------------------------- | --------------------------------------------------- |
| 404    | `tenant_missing`            | the tenant table holds no row                        |
| 404    | `not_found`                 | nothing is served at this path and method            |
| 500    | `tenant_table_missing`      | the tenant table does not exist in the database      |
| 500    | `tenant_table_not_readable` | the database user may not select from it             |
| 500    | `tenant_id_invalid`         | the id in that row is not an integer                 |
| 500    | `query_failed`              | the database answered with another error             |
| 503    | `database_unreachable`      | no server answers at that address and port           |
| 503    | `database_access_denied`    | wrong user/password, or the database does not exist  |
| 503    | `database_not_found`        | that database is not on the server                   |
| 503    | `database_busy`             | the server has no connection capacity left           |

A setting that has to be supplied and is missing stops the process at startup,
with the variable named on stderr and exit code 1.

## Configuration

| Variable            | Required | Default | Meaning                                 |
| ------------------- | -------- | ------- | ---------------------------------------- |
| `POSTGRES_HOST`       | **yes**  | —       | IP or hostname of the PostgreSQL server  |
| `POSTGRES_PORT`       | no       | `5432`  | port of the server                       |
| `POSTGRES_DATABASE`   | no       | `esd`   | database name                            |
| `POSTGRES_USER`       | no       | `esd`   | user to log in as                        |
| `POSTGRES_PASSWORD`   | no       | `esd`   | its password                             |
| `PORT`                | no       | `3000`  | port the server listens on               |

`.env.example` documents the same values; `bun run` picks up a `.env` file in the
working directory on its own.

## The database

One table, one row — see [db/init.sql](db/init.sql):

```bash
docker exec -i <postgres-container> psql --username esd --dbname esd < db/init.sql
```

## Running it on a machine

```bash
bun install                          # dependencies, exactly as bun.lock says
POSTGRES_HOST=127.0.0.1 bun run dev  # with hot reload; `bun run start` without
curl http://127.0.0.1:3000/group     # -> {"group":10}
```

## Building the image

The image is built for two CPU architectures, so a single tag serves both x86 and
ARM (aarch64) machines. For that the `docker buildx` builder is needed, which
Docker Desktop already provides and elsewhere `docker buildx create` sets up:

```bash
# one tag, both architectures, into a registry
docker buildx build \
  --platform linux/amd64,linux/arm64 \
  -t registry.example.com/esd-api:latest \
  --push .
```

`--push` is what a multi-architecture build needs: several architectures cannot be
kept in the local image list, so the result goes to a registry. To have one
architecture in the local list instead, use `--load`:

```bash
docker buildx build --platform linux/amd64 -t esd-api:latest --load .
```

Both entries of the manifest can be looked at afterwards:

```bash
docker buildx imagetools inspect registry.example.com/esd-api:latest
# Platform: linux/amd64
# Platform: linux/arm64
```

Pass `--provenance=false` if the manifest should hold nothing besides those two
platforms (by default two attestation entries are added too).

## Running the image

The address of the database is only known at run time — the image deliberately
holds no default for it:

```bash
docker run -d \
  --name esd-api \
  --env POSTGRES_HOST=10.0.0.5 \
  --publish 3000:3000 \
  registry.example.com/esd-api:latest

curl http://127.0.0.1:3000/group   # -> {"group":10}
```

Without `POSTGRES_HOST` the container exits at once:

```
startup failed: environment variable POSTGRES_HOST is not set (it is required)
```

The container runs as the unprivileged `bun` user of the base image and writes
nothing to disk, so it can run with a read-only root filesystem.

## Where things are

| Path                 | Role                                                           |
| -------------------- | -------------------------------------------------------------- |
| `src/index.ts`         | startup, routes, and the one place that turns errors into answers |
| `src/config.ts`        | reads and checks the environment                                 |
| `src/group.ts`         | the Drizzle query for the group id                               |
| `src/db/schema.ts`     | the tenant table                                                 |
| `src/db/client.ts`     | the connection pool behind Drizzle                               |
| `src/errors.ts`        | driver and socket errors, mapped to the codes in the table above  |
| `src/http-error.ts`    | the error type that carries status and code                      |
| `db/init.sql`          | the table and its single row                                     |
| `Dockerfile`           | two stages, `oven/bun:1-alpine`, non-root                        |

[Elysia]: https://elysiajs.com
[Drizzle]: https://orm.drizzle.team
