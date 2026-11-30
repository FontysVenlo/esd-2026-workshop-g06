import { PostgresError } from "postgres"

import { HttpError } from "./http-error"

/**
 * Socket level failures: the server was never reached. Bun and Node name these
 * the same way; the message is checked too, because the error we are handed is
 * not always the one the socket produced.
 */
const UNREACHABLE = [
  "ECONNREFUSED",
  "ECONNRESET",
  "ECONNABORTED",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "ENETDOWN",
  "ENETRESET",
  "ETIMEDOUT",
  "EAI_AGAIN",
  "ENOTFOUND",
  "EPIPE",
  "ECANCELED",
  "CONNECT_TIMEOUT",
]

/**
 * Translates anything that went wrong below the handler (driver, socket,
 * PostgreSQL) into an HttpError, so a caller sees which link in the chain broke
 * instead of a bare 500.
 */
export function toHttpError(error: unknown): HttpError {
  const cause = rootCause(error)
  const code = errorCode(cause)
  const message = textOf(cause)

  // --- could not reach the server at all ---------------------------------
  if (
    UNREACHABLE.includes(code) ||
    UNREACHABLE.some((name) => message.includes(name))
  ) {
    return unreachable("the database server could not be reached", error)
  }

  switch (code) {
    // --- reachable, but it refuses this connection ------------------------
    // PostgreSQL answers a wrong database the same way as a wrong password, so
    // both possibilities stay in the message.
    case "28P01": // invalid_password
    case "28000": // invalid_authorization_specification
      return new HttpError(
        503,
        "database_access_denied",
        "the database server rejected this user/password pair, or the database does not exist",
        { cause: error },
      )
    case "3D000": // invalid_catalog_name
      return new HttpError(
        503,
        "database_not_found",
        "that database does not exist on the server",
        { cause: error },
      )

    // --- connected, but the schema does not satisfy the query -------------
    case "42P01": // undefined_table
      return new HttpError(
        500,
        "tenant_table_missing",
        "the tenant table is missing in the database",
        { cause: error },
      )
    case "42501": // insufficient_privilege
      return new HttpError(
        500,
        "tenant_table_not_readable",
        "the database user is not allowed to read the tenant table",
        { cause: error },
      )

    // --- the server is there but cannot serve -----------------------------
    case "53300": // too_many_connections
    case "53400": // configuration_limit_exceeded
      return new HttpError(
        503,
        "database_busy",
        "the database server has no capacity left for this query",
        { cause: error },
      )
    case "57P01": // cannot_connect_now
    case "57P02": // crash_shutdown
    case "57P03": // cannot_connect_now (prepared transaction)
      return unreachable("the database server does not accept queries", error)
    case "57014": // query_canceled
    case "55P02": // administering_command_shutdown
      return unreachable("the database server did not answer in time", error)
    case "58P01": // connection_failure
    case "58P02": // connection_exception
    case "08000": // exception_on_external_data_source
    case "08003": // connection_not_still_alive
    case "08006": // connection_failure
      return unreachable("the connection to the database server failed", error)
  }

  // A PostgreSQL error we do not recognise still proves the connection worked,
  // so what failed is the query itself.
  if (cause instanceof PostgresError) {
    return new HttpError(
      500,
      "query_failed",
      `the database returned an error${code ? ` (${code})` : ""}`,
      { cause: error },
    )
  }

  return new HttpError(500, "internal_error", "something went wrong", {
    cause: error,
  })
}

/**
 * Elysia reports a missing route or an unusable method with an error of its own
 * (code "NOT_FOUND", status 404). Those already carry the right answer, so they
 * are passed through instead of being read as a database problem, but in the
 * same JSON shape as everything else.
 */
export function frameworkError(error: unknown): HttpError | undefined {
  if (error === null || typeof error !== "object") return undefined

  const { code, status } = error as { code?: unknown; status?: unknown }
  if (typeof status !== "number" || status < 400 || status > 599) {
    return undefined
  }
  if (typeof code !== "string" || !/^[A-Z0-9_]+$/.test(code)) return undefined

  const name = code.toLowerCase()
  const detail =
    status === 404
      ? "no route answers this path and method"
      : `the request was rejected (${name})`

  return new HttpError(status, name, detail, { cause: error })
}

function unreachable(detail: string, cause: unknown): HttpError {
  return new HttpError(503, "database_unreachable", detail, { cause })
}

/**
 * Follows the chain of causes down to the error that carries the code. Drizzle
 * puts the failure of the driver one level below its own error, so looking at
 * the top one alone would hide whether it was a socket, a password or a table.
 */
function rootCause(error: unknown): unknown {
  let current = error
  const seen = new Set<unknown>()

  while (
    current instanceof Error &&
    current.cause !== undefined &&
    current.cause !== null &&
    typeof current.cause === "object" &&
    !seen.has(current.cause)
  ) {
    seen.add(current)
    current = current.cause
  }

  return current
}

function errorCode(cause: unknown): string {
  if (cause !== null && typeof cause === "object") {
    const value = (cause as { code?: unknown }).code
    if (typeof value === "string") return value
  }
  return ""
}

function textOf(cause: unknown): string {
  if (cause instanceof Error) return cause.message.toUpperCase()
  return typeof cause === "object" ? "" : String(cause).toUpperCase()
}
