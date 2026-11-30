import { HttpError } from "./http-error"
import type { Db } from "./db/client"
import { tenant } from "./db/schema"
import { toHttpError } from "./errors"

/**
 * Reads the group id out of the tenant table.
 *
 * Every failure on the way is reported as an HttpError: connection problems by
 * `toHttpError`, a missing or unusable row by the checks below.
 */
export async function readGroupId(db: Db): Promise<number> {
  let rows: { id: number }[]

  try {
    rows = await db.select({ id: tenant.id }).from(tenant).limit(1)
  } catch (error) {
    throw toHttpError(error)
  }

  const row = rows[0]

  if (row === undefined) {
    throw new HttpError(
      404,
      "tenant_missing",
      "the tenant table holds no row to read a group id from",
    )
  }

  const id = Number(row.id)

  if (!Number.isSafeInteger(id)) {
    throw new HttpError(
      500,
      "tenant_id_invalid",
      `the id in the tenant table is not an integer (got ${JSON.stringify(row.id)})`,
    )
  }

  return id
}
