import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js"
import postgres from "postgres"

import type { Config } from "../config"
import { tenant } from "./schema"

/** Drizzle over the pool, with the one table of this project known to it. */
export type Db = PostgresJsDatabase<{ tenant: typeof tenant }>

export interface Database {
  /** This is what the queries are written against. */
  db: Db
  /** Closes the underlying pool, needed to shut the process down cleanly. */
  close: () => Promise<void>
}

/**
 * Opens the connection pool to PostgreSQL. Nothing is sent to the server yet:
 * the pool connects on the first query, so a wrong host or password shows up as
 * an error on the request that triggers it.
 */
export function open(config: Config): Database {
  const client = postgres({
    host: config.postgresHost,
    port: config.postgresPort,
    database: config.postgresDatabase,
    username: config.postgresUser,
    password: config.postgresPassword,
    max: 5,
    connect_timeout: 5,
    idle_timeout: 20,
  })

  return {
    db: drizzle(client, { schema: { tenant } }),
    close: () => client.end({ timeout: 5 }),
  }
}
