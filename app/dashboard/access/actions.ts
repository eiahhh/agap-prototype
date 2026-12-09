"use server";

import { refresh } from "next/cache";
import { require_permission } from "@/lib/auth/current_user";
import { get_session } from "@/lib/auth/session";
import {
    access_error_messages,
    decide_access_request,
    lock_account,
    revoke_session,
    unlock_account,
    type access_result,
} from "@/lib/it/user_access";

// Actions can be called directly with a POST, not only from the page, so each one checks the
// permission again instead of trusting the page.

export type access_action_state = { error?: string; notice?: string };

function to_state(result: access_result): access_action_state {
    if (!result.ok) return { error: access_error_messages[result.error] };
    refresh();
    return { notice: result.notice };
}

export async function revoke_session_action(session_id: string): Promise<access_action_state> {
    const staff = await require_permission("system.logs");
    const current = await get_session();
    return to_state(await revoke_session(session_id, staff.id, current?.session_id ?? null));
}

export async function lock_account_action(user_id: string): Promise<access_action_state> {
    const staff = await require_permission("system.logs");
    return to_state(await lock_account(user_id, staff.id));
}

export async function unlock_account_action(user_id: string): Promise<access_action_state> {
    const staff = await require_permission("system.logs");
    return to_state(await unlock_account(user_id, staff.id));
}

export async function decide_access_request_action(request_id: number, approve: boolean): Promise<access_action_state> {
    const staff = await require_permission("system.logs");
    return to_state(await decide_access_request(request_id, approve, staff.id));
}
