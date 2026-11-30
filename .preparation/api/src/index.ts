import { Elysia } from "elysia"

import { ConfigError, loadConfig } from "./config"
import { open } from "./db/client"
import { readGroupId } from "./group"
import { HttpError } from "./http-error"
import { frameworkError, toHttpError } from "./errors"

/** The one body shape that every failing answer uses. */
function respond(failure: HttpError): Response {
  return Response.json(
    { error: failure.code, detail: failure.message },
    { status: failure.status },
  )
}

function main() {
  let config
  try {
    config = loadConfig()
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(`startup failed: ${error.message}`)
      process.exit(1)
    }
    throw error
  }

  const database = open(config)

  const app = new Elysia()
    .onError(({ error }) => {
      if (error instanceof HttpError) return respond(error)

      // A rejection by Elysia itself (no route answers, wrong method) is
      // expected traffic. Anything else means something below the handler
      // broke, which is worth reading in the log together with the query.
      const rejection = frameworkError(error)
      const failure = rejection ?? toHttpError(error)

      if (rejection === undefined) console.error(`${failure.code}:`, error)

      return respond(failure)
    })
    /** Says the process is up; the database is deliberately not touched here. */
    .get("/health", () => ({ status: "ok" }))
    /** The group id of this deployment, read from the tenant table. */
    .get("/group", async () => ({ group: await readGroupId(database.db) }))
    .listen({ port: config.port, hostname: "0.0.0.0" })

  console.log(
    `listening on 0.0.0.0:${config.port}, database ${config.postgresHost}:${config.postgresPort}/${config.postgresDatabase}`,
  )

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => {
      console.log(`received ${signal}`)
      app.stop()
      database.close().finally(() => process.exit(0))
    })
  }
}

main()
