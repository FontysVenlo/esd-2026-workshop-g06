import { integer, pgTable } from "drizzle-orm/pg-core"

/**
 * The one table the workshop database provides. It holds a single row whose
 * `id` is the group id this deployment belongs to.
 */
export const tenant = pgTable("tenant", {
  id: integer("id").notNull(),
})

export type Tenant = typeof tenant.$inferSelect
