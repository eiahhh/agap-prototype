// Password hashing. Only hashes are stored: scrypt with a random salt, saved as "salt:hash" in hex.
// No Next.js imports, so the seed script and the proxy can use it.

import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const key_length = 64;

function scrypt_async(password: string, salt: Buffer): Promise<Buffer> {
    return new Promise((resolve, reject) => scrypt(password, salt, key_length, (error, key) => (error ? reject(error) : resolve(key))));
}

export async function hash_password(password: string): Promise<string> {
    const salt = randomBytes(16);
    const hash = await scrypt_async(password, salt);
    return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function verify_password(password: string, stored: string): Promise<boolean> {
    const [salt_hex, hash_hex] = stored.split(":");
    if (!salt_hex || !hash_hex) return false;
    const expected = Buffer.from(hash_hex, "hex");
    if (expected.length !== key_length) return false;
    const actual = await scrypt_async(password, Buffer.from(salt_hex, "hex"));
    return timingSafeEqual(actual, expected);
}

// Checked against when the email has no account, so a wrong email takes as long as a wrong password.
let decoy_hash: Promise<string> | null = null;
export function decoy_password_hash(): Promise<string> {
    decoy_hash ??= hash_password(randomBytes(16).toString("hex"));
    return decoy_hash;
}
