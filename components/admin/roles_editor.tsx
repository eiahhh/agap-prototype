"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { save_permissions_action } from "@/app/dashboard/roles/actions";
import { role_labels, user_roles, type user_role } from "@/lib/auth/roles";
import {
    all_permissions,
    is_locked,
    permission_groups,
    type permission,
    type permission_matrix,
} from "@/lib/auth/permission_catalog";
import {
    admin_card_class,
    admin_outline_button_class,
    admin_primary_button_class,
    eyebrow_class,
    page_subtitle_class,
    page_title_class,
} from "./admin_styles";
import { Toast } from "./toast";

const role_descriptions: Record<user_role, string> = {
    cdrrmo: "Operates announcements and weather monitoring",
    super_admin: "Manages accounts, roles, and archives",
    it_staff: "Maintains system health, logs, and security",
};

function same_matrix(first: permission_matrix, second: permission_matrix): boolean {
    return user_roles.every((role) => first[role].length === second[role].length && first[role].every((key) => second[role].includes(key)));
}

// Page head, role summary cards and the permission matrix (Figma "SA - ROLES AND PERMISSION").
// Switches change a local draft; nothing applies until Save changes.
export function Roles_editor({
    initial_matrix,
    user_counts,
}: {
    initial_matrix: permission_matrix;
    user_counts: Record<user_role, number>;
}) {
    const [saved, set_saved] = useState(initial_matrix);
    const [draft, set_draft] = useState(initial_matrix);
    const [message, set_message] = useState<string | null>(null);
    const [error, set_error] = useState<string | null>(null);
    const [is_saving, start_saving] = useTransition();
    const has_changes = !same_matrix(saved, draft);

    function toggle(role: user_role, key: permission) {
        if (is_locked(role, key)) return;
        set_draft((current) => {
            const granted = current[role].includes(key);
            const next = granted ? current[role].filter((item) => item !== key) : [...current[role], key];
            return { ...current, [role]: all_permissions.filter((item) => next.includes(item)) };
        });
    }

    function save() {
        set_error(null);
        start_saving(async () => {
            const result = await save_permissions_action(JSON.stringify(draft));
            if (result.saved) {
                set_saved(result.saved);
                set_draft(result.saved);
                set_message("Permissions saved. They apply right away.");
            } else {
                set_error(result.error ?? "The changes couldn't be saved.");
            }
        });
    }

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <p className={eyebrow_class}>Access control</p>
                    <h1 className={page_title_class}>Roles &amp; permissions</h1>
                    <p className={page_subtitle_class}>Define what each role can see and do. Changes apply after you save.</p>
                </div>
                <div className="flex gap-2.5">
                    <button
                        type="button"
                        disabled={!has_changes || is_saving}
                        onClick={() => set_draft(saved)}
                        className={admin_outline_button_class}
                    >
                        Discard
                    </button>
                    <button type="button" disabled={!has_changes || is_saving} onClick={save} className={admin_primary_button_class}>
                        {is_saving ? "Saving…" : "Save changes"}
                    </button>
                </div>
            </div>

            {error && (
                <p role="alert" className="mt-4 rounded-[10px] bg-agap-danger-soft p-3 text-[11px] text-agap-danger">
                    {error}
                </p>
            )}

            <ul aria-label="Roles" className="grid grid-cols-1 gap-3.5 pt-6 md:grid-cols-3">
                {user_roles.map((role) => (
                    <Role_card key={role} role={role} granted={draft[role].length} users={user_counts[role]} />
                ))}
            </ul>

            <section aria-label="Permission matrix" className={`mt-5 p-[23px] ${admin_card_class}`}>
                <div className="-mx-1 overflow-x-auto">
                    <table className="w-full min-w-[720px] table-fixed border-collapse text-left">
                        <colgroup>
                            <col className="w-[38%]" />
                            {user_roles.map((role) => (
                                <col key={role} />
                            ))}
                        </colgroup>
                        <thead>
                            <tr>
                                <th scope="col" className="px-1 py-3.5 text-[9px] font-semibold uppercase leading-[13.5px] tracking-[0.72px] text-agap-muted">
                                    Permission
                                </th>
                                {user_roles.map((role) => (
                                    <th
                                        key={role}
                                        scope="col"
                                        className="px-1 py-3.5 text-center text-[9px] font-semibold uppercase leading-[13.5px] tracking-[0.72px] text-agap-muted"
                                    >
                                        {role_labels[role]}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        {permission_groups.map((group) => (
                            <tbody key={group.label}>
                                <tr>
                                    <th
                                        colSpan={user_roles.length + 1}
                                        scope="colgroup"
                                        className="pt-3 text-left"
                                    >
                                        <span className="block rounded-[8px] bg-agap-50 px-3 py-2 text-[10px] font-semibold leading-[15px] text-agap-700">
                                            {group.label}
                                        </span>
                                    </th>
                                </tr>
                                {group.permissions.map((item) => (
                                    <tr key={item.key} className="border-b-[0.8px] border-agap-line last:border-b-0">
                                        <th scope="row" className="px-1 py-3.5 font-normal">
                                            <span className="block text-[11px] font-bold leading-[16.5px] text-agap-ink">{item.label}</span>
                                            <span className="block pt-[3px] text-[9px] leading-[13.5px] text-agap-muted">{item.description}</span>
                                        </th>
                                        {user_roles.map((role) => (
                                            <td key={role} className="px-1 py-3.5 text-center">
                                                <Switch
                                                    is_on={draft[role].includes(item.key)}
                                                    is_locked={is_locked(role, item.key)}
                                                    label={`${item.label} for ${role_labels[role]}`}
                                                    on_toggle={() => toggle(role, item.key)}
                                                />
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        ))}
                    </table>
                </div>
                <p className="mt-4 flex items-center gap-2 border-t-[0.8px] border-agap-line pt-4 text-[10px] leading-[15px] text-agap-muted">
                    <Image src="/login/icon_shield.svg" alt="" width={14} height={14} className="shrink-0" />
                    User and role management stays locked on for {role_labels.super_admin}s, so someone can always manage access.
                </p>
            </section>

            {message && <Toast message={message} on_dismiss={() => set_message(null)} />}
        </>
    );
}

function Role_card({ role, granted, users }: { role: user_role; granted: number; users: number }) {
    const total = all_permissions.length;
    return (
        <li className={`flex flex-col p-[23px] ${admin_card_class}`}>
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-[11px] leading-[16.5px] text-agap-muted">
                        {users} {users === 1 ? "user" : "users"}
                    </p>
                    <h2 className="pt-1 text-base font-medium leading-6 text-agap-ink">{role_labels[role]}</h2>
                </div>
                <Image src="/login/icon_shield.svg" alt="" width={18} height={18} className="mt-3.5 shrink-0" />
            </div>
            <p className="pt-2.5 text-[11px] leading-[16.5px] text-agap-muted">{role_descriptions[role]}</p>
            <div
                role="meter"
                aria-label={`${role_labels[role]} permissions`}
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={granted}
                className="mt-3.5 h-1.5 overflow-hidden rounded-full bg-agap-line"
            >
                <div className="h-full rounded-full bg-agap-500 transition-[width]" style={{ width: `${(granted / total) * 100}%` }} />
            </div>
            <p className="pt-2 text-[9px] leading-[13.5px] text-agap-muted">
                {granted} of {total} permissions
            </p>
        </li>
    );
}

function Switch({
    is_on,
    is_locked,
    label,
    on_toggle,
}: {
    is_on: boolean;
    is_locked: boolean;
    label: string;
    on_toggle: () => void;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={is_on}
            aria-label={label}
            disabled={is_locked}
            title={is_locked ? "Always on for this role" : undefined}
            onClick={on_toggle}
            className={`relative inline-block h-[22px] w-[38px] rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-agap-700/40 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 ${
                is_on ? "bg-agap-700" : "bg-agap-line"
            }`}
        >
            <span
                aria-hidden
                className={`absolute top-[3px] size-4 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.15)] transition-[left] ${
                    is_on ? "left-[19px]" : "left-[3px]"
                }`}
            />
        </button>
    );
}
