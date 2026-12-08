"use client";

import Image from "next/image";
import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import {
    decide_access_request_action,
    lock_account_action,
    revoke_session_action,
    unlock_account_action,
    type access_action_state,
} from "@/app/dashboard/access/actions";
import { admin_danger_button_class, admin_outline_button_class, admin_primary_button_class, row_button_padding } from "@/components/admin/admin_styles";
import { Modal } from "@/components/admin/modal";
import { Toast } from "@/components/admin/toast";

// The toast lives above the rows: after an action the row it came from often disappears
// (a revoked session, a decided request), and the result must still show.
const Toast_context = createContext<(result: access_action_state) => void>(() => {});

export function Access_toast_provider({ children }: { children: ReactNode }) {
    const [result, set_result] = useState<access_action_state | null>(null);
    const message = result?.notice ?? result?.error;
    return (
        <Toast_context value={set_result}>
            {children}
            {message && <Toast message={message} on_dismiss={() => set_result(null)} />}
        </Toast_context>
    );
}

// Runs one action and reports its result in the page's toast.
// Named useX (not snake_case) because React only treats functions named that way as hooks.
function useAccessAction() {
    const show = useContext(Toast_context);
    const [is_pending, start_transition] = useTransition();
    const run = (action: () => Promise<access_action_state>, after?: () => void) =>
        start_transition(async () => {
            show(await action());
            after?.();
        });
    return { run, is_pending };
}

// Deny and Approve from the Figma "IT - USER ACCESS" request rows.
export function Request_buttons({ request_id, name }: { request_id: number; name: string }) {
    const { run, is_pending } = useAccessAction();
    return (
        <div className="flex shrink-0 gap-2">
            <button
                type="button"
                disabled={is_pending}
                onClick={() => run(() => decide_access_request_action(request_id, false))}
                aria-label={`Deny unlock request from ${name}`}
                className={`${admin_outline_button_class} ${row_button_padding}`}
            >
                Deny
            </button>
            <button
                type="button"
                disabled={is_pending}
                onClick={() => run(() => decide_access_request_action(request_id, true))}
                aria-label={`Approve unlock request from ${name}`}
                className={`${admin_primary_button_class} ${row_button_padding}`}
            >
                Approve
            </button>
        </div>
    );
}

// Revoke from the Figma "IT - UA (ACTIVE SESSIONS)" rows: signs that one session out.
export function Revoke_button({ session_id, label }: { session_id: string; label: string }) {
    const { run, is_pending } = useAccessAction();
    return (
        <>
            <button
                type="button"
                disabled={is_pending}
                onClick={() => run(() => revoke_session_action(session_id))}
                aria-label={`Revoke ${label}`}
                className={`${admin_outline_button_class} ${row_button_padding}`}
            >
                {is_pending ? "Revoking…" : "Revoke"}
            </button>
        </>
    );
}

// Lock (after a confirm dialog) or Unlock an account.
export function Lock_button({ user_id, name, is_locked }: { user_id: string; name: string; is_locked: boolean }) {
    const [is_confirming, set_is_confirming] = useState(false);
    const { run, is_pending } = useAccessAction();

    if (is_locked) {
        return (
            <>
                <button
                    type="button"
                    disabled={is_pending}
                    onClick={() => run(() => unlock_account_action(user_id))}
                    aria-label={`Unlock ${name}`}
                    className={`${admin_outline_button_class} ${row_button_padding}`}
                >
                    Unlock
                </button>
            </>
        );
    }

    return (
        <>
            <button
                type="button"
                onClick={() => set_is_confirming(true)}
                aria-label={`Lock ${name}`}
                className={`${admin_danger_button_class} ${row_button_padding}`}
            >
                Lock
            </button>
            <Modal is_open={is_confirming} on_close={() => set_is_confirming(false)} labelled_by={`lock-${user_id}-heading`}>
                <div className="flex flex-col items-center text-center">
                    <div className="grid size-12 place-items-center rounded-full bg-agap-danger">
                        <Image src="/users/icon_warning.svg" alt="" width={18} height={18} />
                    </div>
                    <h2 id={`lock-${user_id}-heading`} className="pt-[15px] text-lg leading-[23.4px] text-agap-ink">
                        Lock {name}?
                    </h2>
                    <p className="pt-2 text-[10px] leading-4 text-agap-muted">
                        They will be signed out everywhere and can&apos;t sign in until the account is unlocked.
                    </p>
                    <div className="flex justify-center gap-2.5 pt-5">
                        <button type="button" onClick={() => set_is_confirming(false)} className={admin_outline_button_class}>
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={is_pending}
                            onClick={() => run(() => lock_account_action(user_id), () => set_is_confirming(false))}
                            className={admin_danger_button_class}
                        >
                            {is_pending ? "Locking…" : "Lock account"}
                        </button>
                    </div>
                </div>
            </Modal>
        </>
    );
}
