"use client";

import Image from "next/image";
import { createContext, useContext, useId, useState, useTransition, type ReactNode } from "react";
import {
    restore_backup_action,
    run_backup_action,
    set_maintenance_action,
    type maintenance_action_state,
} from "@/app/dashboard/maintenance/actions";
import {
    admin_input_class,
    admin_label_class,
    admin_outline_button_class,
    admin_primary_button_class,
    row_button_padding,
} from "@/components/admin/admin_styles";
import { Modal } from "@/components/admin/modal";
import { Toast } from "@/components/admin/toast";

// Page-level toast, so a result still shows after the control that ran it re-renders.
const Toast_context = createContext<(result: maintenance_action_state) => void>(() => {});

export function Maintenance_toast_provider({ children }: { children: ReactNode }) {
    const [result, set_result] = useState<maintenance_action_state | null>(null);
    const message = result?.notice ?? result?.error;
    return (
        <Toast_context value={set_result}>
            {children}
            {message && <Toast message={message} on_dismiss={() => set_result(null)} />}
        </Toast_context>
    );
}

// Named useX (not snake_case) because React only treats functions named that way as hooks.
function useMaintenanceAction() {
    const show = useContext(Toast_context);
    const [is_pending, start_transition] = useTransition();
    const run = (action: () => Promise<maintenance_action_state>, after?: (result: maintenance_action_state) => void) =>
        start_transition(async () => {
            const result = await action();
            show(result);
            after?.(result);
        });
    return { run, is_pending };
}

function Confirm({
    id,
    is_open,
    on_close,
    title,
    message,
    confirm_label,
    pending_label,
    is_pending,
    on_confirm,
}: {
    id: string;
    is_open: boolean;
    on_close: () => void;
    title: string;
    message: string;
    confirm_label: string;
    pending_label: string;
    is_pending: boolean;
    on_confirm: () => void;
}) {
    return (
        <Modal is_open={is_open} on_close={on_close} labelled_by={id}>
            <div className="flex flex-col items-center text-center">
                <div className="grid size-12 place-items-center rounded-full bg-agap-warn">
                    <Image src="/users/icon_warning.svg" alt="" width={18} height={18} />
                </div>
                <h2 id={id} className="pt-[15px] text-lg leading-[23.4px] text-agap-ink">
                    {title}
                </h2>
                <p className="pt-2 text-[10px] leading-4 text-agap-muted">{message}</p>
                <div className="flex justify-center gap-2.5 pt-5">
                    <button type="button" onClick={on_close} className={admin_outline_button_class}>
                        Cancel
                    </button>
                    <button type="button" disabled={is_pending} onClick={on_confirm} className={admin_primary_button_class}>
                        {is_pending ? pending_label : confirm_label}
                    </button>
                </div>
            </div>
        </Modal>
    );
}

// Figma "Maintenance mode" card controls: the switch, plus the message people see while it is on.
// Turning it on asks first, because it sends everyone but IT Staff to the maintenance screen.
export function Maintenance_mode_controls({ is_on, message, max_length }: { is_on: boolean; message: string; max_length: number }) {
    const { run, is_pending } = useMaintenanceAction();
    const [draft, set_draft] = useState(message);
    const [is_confirming, set_is_confirming] = useState(false);
    const field_id = useId();
    const confirm_id = useId();
    const is_too_long = draft.trim().length > max_length;
    const is_changed = draft.trim() !== message;

    const toggle = () => {
        if (is_on) run(() => set_maintenance_action(false, draft));
        else set_is_confirming(true);
    };

    return (
        <>
            <button
                type="button"
                role="switch"
                aria-checked={is_on}
                aria-label="Maintenance mode"
                disabled={is_pending}
                onClick={toggle}
                className={`absolute right-[23px] top-[33.5px] inline-block h-[22px] w-[38px] rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-agap-700/40 focus-visible:ring-offset-1 disabled:opacity-60 ${
                    is_on ? "bg-agap-warn" : "bg-agap-line"
                }`}
            >
                <span
                    aria-hidden
                    className={`absolute top-[3px] size-4 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.15)] transition-[left] ${
                        is_on ? "left-[19px]" : "left-[3px]"
                    }`}
                />
            </button>

            <div className="pt-4">
                <div className="flex items-baseline justify-between">
                    <label htmlFor={field_id} className={admin_label_class}>
                        Message on the maintenance screen
                    </label>
                    <span className={`text-[10px] leading-[15px] ${is_too_long ? "text-agap-danger" : "text-agap-muted"}`}>
                        {draft.trim().length}/{max_length}
                    </span>
                </div>
                <textarea
                    id={field_id}
                    value={draft}
                    onChange={(event) => set_draft(event.target.value)}
                    rows={3}
                    aria-invalid={is_too_long}
                    className={`${admin_input_class} mt-1.5 h-auto resize-none py-2.5 leading-[16.5px]`}
                />
                {is_on && is_changed && (
                    <button
                        type="button"
                        disabled={is_pending || is_too_long}
                        onClick={() => run(() => set_maintenance_action(true, draft))}
                        className={`${admin_outline_button_class} ${row_button_padding} mt-2.5`}
                    >
                        {is_pending ? "Saving…" : "Save message"}
                    </button>
                )}
            </div>

            <Confirm
                id={confirm_id}
                is_open={is_confirming}
                on_close={() => set_is_confirming(false)}
                title="Turn on maintenance mode?"
                message="Everyone except IT Staff is sent to the maintenance screen and can't sign in until you turn it off."
                confirm_label="Turn on"
                pending_label="Turning on…"
                is_pending={is_pending}
                on_confirm={() => run(() => set_maintenance_action(true, draft), () => set_is_confirming(false))}
            />
        </>
    );
}

// Figma "Run backup now".
export function Run_backup_button() {
    const { run, is_pending } = useMaintenanceAction();
    return (
        <button type="button" disabled={is_pending} onClick={() => run(run_backup_action)} className={`${admin_primary_button_class} w-full`}>
            {is_pending ? "Backing up…" : "Run backup now"}
        </button>
    );
}

// A row action in the backup list. Restoring needs maintenance mode on; the button says so up front.
export function Restore_button({ backup_id, label, is_maintenance_on }: { backup_id: string; label: string; is_maintenance_on: boolean }) {
    const { run, is_pending } = useMaintenanceAction();
    const [is_confirming, set_is_confirming] = useState(false);
    const confirm_id = useId();
    return (
        <>
            <button
                type="button"
                disabled={!is_maintenance_on}
                title={is_maintenance_on ? undefined : "Turn on maintenance mode to restore"}
                onClick={() => set_is_confirming(true)}
                aria-label={`Restore the backup from ${label}`}
                className="shrink-0 text-[10px] font-semibold leading-[15px] text-agap-700 underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:text-agap-muted disabled:no-underline"
            >
                Restore
            </button>
            <Confirm
                id={confirm_id}
                is_open={is_confirming}
                on_close={() => set_is_confirming(false)}
                title={`Restore the backup from ${label}?`}
                message="Accounts, role permissions and announcements go back to how they were then. Anything changed since is lost. Logs are kept."
                confirm_label="Restore"
                pending_label="Restoring…"
                is_pending={is_pending}
                on_confirm={() => run(() => restore_backup_action(backup_id), () => set_is_confirming(false))}
            />
        </>
    );
}
