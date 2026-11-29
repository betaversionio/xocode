import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: "../../.env" });

export default defineConfig({
  schema: "./prisma/schema",
  migrations: {
    path: "./prisma/migrations",
  },
  datasource: {
    // Not needed for `prisma generate` (so builds work without a database); required for migrate/push/studio.
    url: process.env.DATABASE_URL ?? "",
  },
});
