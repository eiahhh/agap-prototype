import Link from "next/link";
import { role_labels, type demo_user } from "@/lib/auth/demo_users";
import { user_status_labels } from "@/lib/admin/user_list";

const date_format = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" });

export function Users_table({ users, current_user_id }: { users: demo_user[]; current_user_id: string }) {
    return (
        <div className="-mx-1 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
                <thead>
                    <tr className="border-b-[0.8px] border-agap-line text-[11px] text-agap-muted">
                        <th scope="col" className="px-1 pb-2 font-medium">
                            Name
                        </th>
                        <th scope="col" className="px-1 pb-2 font-medium">
                            Role
                        </th>
                        <th scope="col" className="px-1 pb-2 font-medium">
                            Employee ID
                        </th>
                        <th scope="col" className="px-1 pb-2 font-medium">
                            Status
                        </th>
                        <th scope="col" className="px-1 pb-2 font-medium">
                            Added
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {users.map((user) => (
                        <tr key={user.id} className="border-b-[0.8px] border-agap-line/60 align-top last:border-0">
                            <th scope="row" className="px-1 py-3 font-normal">
                                <Link
                                    href={`/dashboard/users/${user.id}/edit`}
                                    className="block font-medium text-agap-ink hover:text-agap-700 hover:underline"
                                >
                                    {user.name}
                                    {user.id === current_user_id && <span className="font-normal text-agap-muted"> (you)</span>}
                                </Link>
                                <span className="block break-all text-[10px] text-agap-muted">{user.email}</span>
                            </th>
                            <td className="px-1 py-3 text-agap-ink">{role_labels[user.role]}</td>
                            <td className="whitespace-nowrap px-1 py-3 text-agap-ink">{user.employee_id}</td>
                            <td className="px-1 py-3">
                                <span
                                    className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                        user.status === "active" ? "bg-agap-100 text-agap-700" : "bg-agap-line/60 text-agap-muted"
                                    }`}
                                >
                                    {user_status_labels[user.status]}
                                </span>
                            </td>
                            <td className="whitespace-nowrap px-1 py-3 text-agap-muted">{date_format.format(user.created_at)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
