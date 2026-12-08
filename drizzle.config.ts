import { defineConfig } from "drizzle-kit";

// Drizzle Kit reads this when generating SQL migrations from db/schema.ts.
// It does not run as part of the visitor-facing pages.
export default defineConfig({
  out: "./drizzle",
  schema: "./db/schema.ts",
  dialect: "sqlite",
});
