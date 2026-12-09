// Lets plain `node` run the app's TypeScript modules from scripts: resolves the "@/..." alias from
// tsconfig.json and extensionless imports to .ts/.tsx files. Node strips the types itself.
// Use: node --import ./scripts/ts_paths.mjs scripts/seed.ts
import { statSync } from "node:fs";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

// Runs once on the main thread (where --import loads this file) to install the hook below.
if (!process.env.__AGAP_TS_PATHS) {
    process.env.__AGAP_TS_PATHS = "1";
    register(import.meta.url);
}

function is_file(path) {
    try {
        return statSync(path).isFile();
    } catch {
        return false;
    }
}

export async function resolve(specifier, context, next) {
    const is_alias = specifier.startsWith("@/");
    if (!is_alias && !specifier.startsWith("./") && !specifier.startsWith("../")) return next(specifier, context);
    const path = is_alias ? root + specifier.slice(2) : fileURLToPath(new URL(specifier, context.parentURL));
    const found = [path, `${path}.ts`, `${path}.tsx`, `${path}/index.ts`].find(is_file);
    return next(found ? pathToFileURL(found).href : specifier, context);
}
