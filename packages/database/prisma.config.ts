import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: "../../.env" });

export default defineConfig({
  schema: "./prisma/schema",
  migrations: {
    path: "./prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Not needed for `prisma generate` (so builds work without a database or .env, e.g. in Docker);
    // required for migrate / push / studio.
    url: process.env.DATABASE_URL ?? "",
  },
});
