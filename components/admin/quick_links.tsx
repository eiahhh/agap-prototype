import Link from "next/link";

type quick_link = {
    label: string;
    description: string;
    href?: string; // left out for pages that aren't built yet
};

export const admin_quick_links: readonly quick_link[] = [
    {
        label: "Account requests",
        description: "Approve or reject requests from the register page.",
        href: "/dashboard/requests",
    },
    {
        label: "User management",
        description: "Add, edit and deactivate portal accounts.",
        href: "/dashboard/users",
    },
    {
        label: "Roles & permissions",
        description: "Choose what each role can see and do.",
        href: "/dashboard/roles",
    },
    {
        label: "Records",
        description: "Browse past notices, the activity log and CSV downloads.",
        href: "/dashboard/records",
    },
];

// Shortcuts to the Super Admin's tools. Pages that aren't ready show as "Coming soon" instead of a broken link.
export function Quick_links({ links = admin_quick_links }: { links?: readonly quick_link[] }) {
    return (
        <section aria-labelledby="quick-links-heading" className="mt-8">
            <h2 id="quick-links-heading" className="text-base font-medium text-agap-ink">
                Quick links
            </h2>
            <ul className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {links.map((link) => (
                    <li key={link.label}>
                        {link.href ? (
                            <Link
                                href={link.href}
                                className="block h-full rounded-[10px] border-[0.8px] border-agap-line bg-agap-field p-5 transition hover:border-agap-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-agap-700/40"
                            >
                                <Link_body link={link} />
                            </Link>
                        ) : (
                            <div aria-disabled className="h-full rounded-[10px] border-[0.8px] border-dashed border-agap-line p-5">
                                <Link_body link={link} />
                                <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.5px] text-agap-muted">
                                    Coming soon
                                </p>
                            </div>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    );
}

function Link_body({ link }: { link: quick_link }) {
    return (
        <>
            <p className={`text-xs font-semibold ${link.href ? "text-agap-700" : "text-agap-muted"}`}>{link.label}</p>
            <p className="mt-1 text-[11px] leading-[16.5px] text-agap-muted">{link.description}</p>
        </>
    );
}
