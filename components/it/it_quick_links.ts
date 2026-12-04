// Shortcuts on the IT Staff dashboard. Monitoring and Maintenance pages aren't built yet,
// so they show as "Coming soon" (no href) until they are.
export const it_quick_links = [
    {
        label: "Monitoring",
        description: "Service status, uptime and response times in detail.",
    },
    {
        label: "Logs",
        description: "Sign-ins, account changes and other system activity.",
        href: "/dashboard/activity",
    },
    {
        label: "Maintenance",
        description: "Backups and scheduled maintenance windows.",
    },
] as const;
