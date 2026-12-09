import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
    plugins: [react()],
    resolve: {
        // Resolves the "@/..." import alias from tsconfig.json.
        tsconfigPaths: true,
    },
    test: {
        environment: "jsdom",
        include: ["tests/**/*.test.{ts,tsx}"],
        // A fresh, seeded Postgres (PGlite) for every test.
        setupFiles: ["tests/helpers/db_setup.ts"],
        // Starting an in-process Postgres per file is slow when many files start at once.
        hookTimeout: 60_000,
        env: {
            // Test-only signing key (never used outside the test run).
            SESSION_SECRET: "test-secret-for-vitest-only-0123456789abcdef",
        },
    },
});
