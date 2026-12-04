import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { Monitoring_stats } from "@/components/it/monitoring_stats";
import { Service_table } from "@/components/it/service_table";
import { list_advisories, reset_advisories, type advisory } from "@/lib/cdrrmo/advisories";
import { get_monitoring_overview, reset_service_checks } from "@/lib/it/service_checks";
import { record_server_error, reset_system_health } from "@/lib/it/system_health";

const now = Date.UTC(2026, 11, 4, 2, 0);
const minute = 60_000;

function fail_latest_sms() {
    const latest = (list_advisories() as advisory[])
        .filter((item) => item.status === "published")
        .sort((a, b) => (b.last_sent_at ?? b.published_at ?? 0) - (a.last_sent_at ?? a.published_at ?? 0))[0];
    latest.failed_channels = ["sms"];
}

function stat_value(label: string): string {
    return screen.getByText(label, { selector: "dt" }).nextElementSibling!.textContent!;
}

beforeEach(() => {
    reset_system_health(now - 60 * minute);
    reset_advisories(now);
    reset_service_checks();
});

afterEach(() => {
    cleanup();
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
        fail_latest_sms();
        record_server_error({ path: "/dashboard", message: "boom" }, now - minute);

        render(<Monitoring_stats overview={await get_monitoring_overview(now)} />);

        expect(stat_value("Services healthy")).toBe("3/5");
        expect(stat_value("Open warnings")).toBe("2");
        expect(screen.getByText("Needs attention")).toBeTruthy();
    });
});

describe("system monitoring: core services", () => {
    it("lists the server, database and SMS notification service with their status", async () => {
        render(<Service_table overview={await get_monitoring_overview(now)} />);

        const table = screen.getByRole("table");
        for (const name of ["Web server", "Database", "SMS notification service", "Authentication", "Weather data service"]) {
            const row = within(table).getByRole("rowheader", { name: new RegExp(name) }).closest("tr")!;
            expect(within(row).getByText("Operational")).toBeTruthy();
            expect(within(row).getByText("100%")).toBeTruthy();
        }
        expect(screen.queryByText(/down|degraded/)).toBeNull();
    });

    it("shows a down SMS service and badges the card", async () => {
        fail_latest_sms();

        render(<Service_table overview={await get_monitoring_overview(now)} />);

        const row = screen.getByRole("rowheader", { name: /SMS notification service/ }).closest("tr")!;
        expect(within(row).getByText("Down")).toBeTruthy();
        expect(within(row).getByText(/The latest advisory's SMS blast failed/)).toBeTruthy();
        expect(screen.getByText("1 down")).toBeTruthy();
    });
});
