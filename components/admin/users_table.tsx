import Link from "next/link";
import { format_last_active, initials, user_status_labels } from "@/lib/admin/user_list";
import { role_labels, type demo_user, type user_status } from "@/lib/auth/demo_users";
import { User_row_actions } from "./user_row_actions";

const status_badge_class: Record<user_status, string> = {
    active: "bg-agap-100 text-agap-700",
    pending: "bg-agap-warn-soft text-agap-warn",
    deactivated: "bg-agap-neutral-soft text-agap-muted",
};

const header_class = "px-1 pb-[13px] pt-[13px] text-[9px] font-semibold uppercase leading-[13.5px] tracking-[0.72px] text-agap-muted";

export function Users_table({ users, current_user_id }: { users: demo_user[]; current_user_id: string }) {
    return (
        <div className="-mx-1 overflow-x-auto">
            <table className="w-full min-w-[760px] table-fixed border-separate border-spacing-x-0 text-left">
                <colgroup>
                    <col className="w-[34%]" />
                    <col className="w-[20%]" />
                    <col className="w-[106px]" />
                    <col className="w-[20%]" />
                    <col className="w-[124px]" />
                </colgroup>
                <thead>
                    <tr>
                        <th scope="col" className={`${header_class} border-b-[0.8px] border-agap-line`}>
                            User
                        </th>
                        <th scope="col" className={`${header_class} border-b-[0.8px] border-agap-line`}>
                            Role
                        </th>
                        <th scope="col" className={`${header_class} border-b-[0.8px] border-agap-line`}>
                            Status
                        </th>
                        <th scope="col" className={`${header_class} border-b-[0.8px] border-agap-line`}>
                            Last active
                        </th>
                        <th scope="col" className={`${header_class} border-b-[0.8px] border-agap-line`}>
                            <span className="sr-only">Actions</span>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {users.map((user) => {
                        const is_self = user.id === current_user_id;
                        return (
                            <tr key={user.id} className="[&>*]:border-b-[0.8px] [&>*]:border-agap-line last:[&>*]:border-b-0">
                                <th scope="row" className="px-1 py-[13px] font-normal">
                                    <div className="flex items-center gap-[11px]">
                                        <span
                                            aria-hidden
                                            className="grid size-8 shrink-0 place-items-center rounded-full bg-agap-700 text-[10px] font-bold leading-[15px] text-white"
                                        >
                                            {initials(user.name)}
                                        </span>
                                        <div className="min-w-0">
                                            <Link
                                                href={`/dashboard/users/${user.id}/edit`}
                                                className="block truncate text-[11px] font-bold leading-[16.5px] text-agap-ink hover:text-agap-700 hover:underline"
                                            >
                                                {user.name}
                                                {is_self && <span className="font-normal text-agap-muted"> (you)</span>}
                                            </Link>
                                            <span className="block truncate pt-[3px] text-[9px] leading-[13.5px] text-agap-muted">{user.email}</span>
                                        </div>
                                    </div>
                                </th>
                                <td className="px-1 py-[13px] text-[11px] leading-[16.5px] text-agap-ink">{role_labels[user.role]}</td>
                                <td className="px-1 py-[13px]">
                                    <span
                                        className={`inline-block rounded-full px-[9px] py-[4.6px] text-[9px] font-semibold leading-[13.5px] ${status_badge_class[user.status]}`}
                                    >
                                        {user_status_labels[user.status]}
                                    </span>
                                </td>
                                <td className="px-1 py-[13px] text-[11px] leading-[16.5px] text-agap-muted">
                                    {format_last_active(user.last_signed_in_at)}
                                </td>
                                <td className="px-1 py-[13px] text-right">
                                    <User_row_actions user_id={user.id} name={user.name} status={user.status} is_self={is_self} />
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
