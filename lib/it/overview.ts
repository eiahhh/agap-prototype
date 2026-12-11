// Everything the IT Staff dashboard shows, read at one moment so every widget agrees on "now".

import { get_security_overview, type security_overview } from "./security";
import { get_system_health, type system_health } from "./system_health";

export type it_overview = {
    health: system_health;
    security: security_overview;
};

export async function get_it_overview(now = Date.now()): Promise<it_overview> {
    return {
        health: await get_system_health(now),
        security: await get_security_overview(now),
    };
}
