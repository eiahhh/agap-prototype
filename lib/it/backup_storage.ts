// Where backup files live: outside the database, so losing the database doesn't lose its backups.
//
// - Deployed: a private Vercel Blob store (BLOB_READ_WRITE_TOKEN, or BLOB_STORE_ID with Vercel's OIDC token).
// - Local development without Blob: the .backups/ folder in the project (git-ignored).
// - Tests: an in-memory store, through use_backup_storage().

import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { del, get, put } from "@vercel/blob";

export type backup_storage = {
    name: string; // shown on the Maintenance page and in System Monitoring
    put(key: string, bytes: Uint8Array): Promise<void>;
    get(key: string): Promise<Uint8Array | null>; // null when the file is gone
    remove(key: string): Promise<void>;
};

export class backup_storage_error extends Error {
    constructor(message: string) {
        super(message);
        this.name = "backup_storage_error";
    }
}

function blob_storage(): backup_storage {
    return {
        name: "Vercel Blob",
        async put(key, bytes) {
            await put(key, Buffer.from(bytes), { access: "private", contentType: "application/gzip", addRandomSuffix: false, allowOverwrite: false });
        },
        async get(key) {
            const result = await get(key, { access: "private", useCache: false });
            if (!result || result.statusCode !== 200) return null;
            return new Uint8Array(await new Response(result.stream).arrayBuffer());
        },
        async remove(key) {
            await del(key);
        },
    };
}

export const local_backup_folder = join(process.cwd(), ".backups");

export function folder_storage(folder = local_backup_folder): backup_storage {
    return {
        name: "Local folder (.backups)",
        async put(key, bytes) {
            await mkdir(/*turbopackIgnore: true*/ folder, { recursive: true });
            await writeFile(join(/*turbopackIgnore: true*/ folder, key), bytes, { flag: "wx" });
        },
        async get(key) {
            try {
                return new Uint8Array(await readFile(join(/*turbopackIgnore: true*/ folder, key)));
            } catch (error) {
                if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
                throw error;
            }
        },
        async remove(key) {
            await rm(join(/*turbopackIgnore: true*/ folder, key), { force: true });
        },
    };
}

// Tests only: files kept in memory, with a switch to make the store fail.
export function memory_backup_storage(): backup_storage & { files: Map<string, Uint8Array>; failing: boolean } {
    const store = {
        name: "Test storage",
        files: new Map<string, Uint8Array>(),
        failing: false,
        async put(key: string, bytes: Uint8Array) {
            if (store.failing) throw new backup_storage_error("Storage is unreachable");
            if (store.files.has(key)) throw new backup_storage_error(`${key} already exists`);
            store.files.set(key, new Uint8Array(bytes));
        },
        async get(key: string) {
            if (store.failing) throw new backup_storage_error("Storage is unreachable");
            return store.files.get(key) ?? null;
        },
        async remove(key: string) {
            if (store.failing) throw new backup_storage_error("Storage is unreachable");
            store.files.delete(key);
        },
    };
    return store;
}

const global_store = globalThis as typeof globalThis & { __agap_backup_storage?: backup_storage };

// Tests only.
export function use_backup_storage(storage: backup_storage | undefined) {
    global_store.__agap_backup_storage = storage;
}

export function backup_storage(): backup_storage {
    if (global_store.__agap_backup_storage) return global_store.__agap_backup_storage;
    if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) return blob_storage();
    // A deployment's disk is temporary, so a backup there would vanish with the instance.
    if (process.env.VERCEL) {
        throw new backup_storage_error("Backup storage isn't set up. Connect a private Vercel Blob store to the project.");
    }
    return folder_storage();
}
