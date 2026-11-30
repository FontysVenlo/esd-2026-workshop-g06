/**
 * Reads everything the service needs from the environment.
 *
 * The only setting that has to be provided at run time is the address of the
 * database server (POSTGRES_HOST). Missing values for it are fatal, so the
 * process refuses to start instead of serving a broken endpoint.
 */

export class ConfigError extends Error {}

function readString(name: string, fallback?: string): string {
  const value = process.env[name]?.trim()

  if (value === undefined || value === "") {
    if (fallback !== undefined) return fallback
    throw new ConfigError(
      `environment variable ${name} is not set (it is required)`,
    )
  }

  return value
}

function readPort(name: string, fallback: number): number {
  const raw = readString(name, String(fallback))
  const port = Number(raw)

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ConfigError(
      `environment variable ${name} must be a port between 1 and 65535, got "${raw}"`,
    )
  }

  return port
}

export interface Config {
  /** Host or IP of the PostgreSQL server. Required. */
  postgresHost: string
  postgresPort: number
  postgresDatabase: string
  postgresUser: string
  postgresPassword: string
  /** Port the HTTP server listens on. */
  port: number
}

export function loadConfig(): Config {
  return {
    postgresHost: readString("POSTGRES_HOST"),
    postgresPort: readPort("POSTGRES_PORT", 5432),
    postgresDatabase: readString("POSTGRES_DATABASE", "esd"),
    postgresUser: readString("POSTGRES_USER", "esd"),
    postgresPassword: readString("POSTGRES_PASSWORD", "workshop"),
    port: readPort("PORT", 3000),
  }
}
