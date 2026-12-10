import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { Monitoring_charts } from "@/components/it/monitoring_charts";
import { Monitoring_stats } from "@/components/it/monitoring_stats";
import { Service_table } from "@/components/it/service_table";
import { reset_advisories } from "@/lib/cdrrmo/advisories";
import { use_backup_storage } from "@/lib/it/backup_storage";
import { get_monitoring_overview } from "@/lib/it/service_checks";
import { create_backup } from "@/lib/it/backups";
import { get_hourly_trend, record_response, record_server_error } from "@/lib/it/system_health";

const now = Date.UTC(2026, 11, 4, 2, 0);
const minute = 60_000;

// Deployed with no Blob store connected, which marks the backups service down.
function take_down_backups() {
    use_backup_storage(undefined);
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    vi.stubEnv("BLOB_STORE_ID", "");
}

function stat_value(label: string): string {
    return screen.getByText(label, { selector: "dt" }).nextElementSibling!.textContent!;
}

beforeEach(async () => {
    await reset_advisories(now);
    await create_backup("IT Staff", now - 60 * minute);
});

afterEach(async () => {
    cleanup();
    vi.unstubAllEnvs();
});

describe("system monitoring: stats", () => {
    it("shows availability, healthy services, average response and open warnings", async () => {
        render(<Monitoring_stats overview={await get_monitoring_overview(now)} />);

        expect(stat_value("Availability")).toBe("100%");
        expect(stat_value("Services healthy")).toBe("5/5");
        expect(stat_value("Open warnings")).toBe("0");
        expect(screen.getByText(/^Last check 10:00\sAM$/)).toBeTruthy();
    });

    it("counts warnings when services are down or degraded", async () => {
        take_down_backups();
        await record_server_error({ path: "/dashboard", message: "boom" }, now - minute);

        render(<Monitoring_stats overview={await get_monitoring_overview(now)} />);

        expect(stat_value("Services healthy")).toBe("3/5");
        expect(stat_value("Open warnings")).toBe("2");
        expect(screen.getByText("Needs attention")).toBeTruthy();
    });
});

describe("system monitoring: core services", () => {
    it("lists the web server, database, authentication, weather and backups with their status", async () => {
        render(<Service_table overview={await get_monitoring_overview(now)} />);

        const table = screen.getByRole("table");
        for (const name of ["Web server", "Database", "Authentication", "Weather data service", "Backups"]) {
            const row = within(table).getByRole("rowheader", { name: new RegExp(name) }).closest("tr")!;
            expect(within(row).getByText("Operational")).toBeTruthy();
            expect(within(row).getByText("100%")).toBeTruthy();
        }
        expect(screen.queryByText(/down|degraded/)).toBeNull();
    });

    it("has no SMS row, since the paper keeps SMS out of scope", async () => {
        render(<Service_table overview={await get_monitoring_overview(now)} />);

        expect(screen.queryByText(/SMS/)).toBeNull();
    });

    it("shows a down service and badges the card", async () => {
        take_down_backups();

        render(<Service_table overview={await get_monitoring_overview(now)} />);

        const row = screen.getByRole("rowheader", { name: /Backups/ }).closest("tr")!;
        expect(within(row).getByText("Down")).toBeTruthy();
        expect(within(row).getByText(/Backup storage isn't set up/)).toBeTruthy();
        expect(screen.getByText("1 down")).toBeTruthy();
    });
});

describe("system monitoring: charts", () => {
    it("buckets page loads and errors by hour for the last 24 hours", async () => {
        const hour = 60 * minute;
        await record_response(100, now - 30 * minute);
        await record_response(300, now - 20 * minute);
        await record_response(2_000, now - 3 * hour - minute);
        await record_server_error({ path: "/x", message: "boom" }, now - 10 * minute);
        await record_response(50, now - 25 * hour);

        const trend = await get_hourly_trend(now);

        expect(trend).toHaveLength(24);
        expect(trend.at(-1)).toMatchObject({ requests: 0 }); // 02:00 just started
        expect(trend.at(-2)).toMatchObject({ requests: 2, average_ms: 200, errors: 1, error_rate_pct: 50 });
        expect(trend.at(-5)).toMatchObject({ requests: 1, average_ms: 2_000, errors: 0, error_rate_pct: 0 });
        expect(trend[0].average_ms).toBeNull();
    });

    it("draws response time and error rate, with slow hours and error hours flagged", async () => {
        await record_response(100, now - 30 * minute);
        await record_response(300, now - 20 * minute);
        await record_server_error({ path: "/x", message: "boom" }, now - 10 * minute);

        render(<Monitoring_charts trend={await get_hourly_trend(now)} />);

        const response = screen.getByRole("region", { name: "Response time" });
        expect(within(response).getByText("Avg 200 ms")).toBeTruthy();
        expect(within(response).getByRole("cell", { name: "200 ms" })).toBeTruthy();

        const errors = screen.getByRole("region", { name: "Error rate" });
        expect(within(errors).getByText("50.0% of 2 page loads")).toBeTruthy();
        expect(within(errors).getByRole("cell", { name: "50.0%" })).toBeTruthy();
    });

    it("says when there is no data yet", async () => {
        render(<Monitoring_charts trend={await get_hourly_trend(now)} />);

        expect(screen.getAllByText("No data", { selector: "p" })).toHaveLength(2);
        expect(screen.getAllByText("No page loads yet")).toHaveLength(2);
    });
});
