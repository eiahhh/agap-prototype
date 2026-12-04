import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { format_event_time, Security_widgets } from "@/components/it/security_widgets";
import { clear_system_activity, record_activity } from "@/lib/admin/system_activity";
import { get_security_overview } from "@/lib/it/security";

const now = Date.UTC(2026, 11, 4, 2, 0);
const minute = 60_000;
const hour = 60 * minute;

function fail(email: string, at: number) {
    record_activity({ kind: "sign_in_failed", actor: email }, at);
}

beforeEach(() => {
    clear_system_activity();
});

afterEach(() => {
    cleanup();
});

describe("security overview", () => {
    it("groups failed sign-ins by email, newest first, for the last 24 hours", () => {
        fail("old@cdrrmo.gov.ph", now - 25 * hour);
        fail("cdrrmo@cdrrmo.gov.ph", now - 2 * hour);
        fail("CDRRMO@cdrrmo.gov.ph", now - hour);
        fail("stranger@example.com", now - 30 * minute);

        const { failed_sign_ins } = get_security_overview(now);

        expect(failed_sign_ins.total).toBe(3);
        expect(failed_sign_ins.by_email).toMatchObject([
            { email: "stranger@example.com", attempts: 1, has_account: false },
            { email: "cdrrmo@cdrrmo.gov.ph", attempts: 2, has_account: true, last_attempt_at: now - hour },
        ]);
    });

    it("raises a high alert for repeated failures inside 15 minutes", () => {
        fail("admin@cdrrmo.gov.ph", now - 10 * minute);
        fail("admin@cdrrmo.gov.ph", now - 6 * minute);
        fail("admin@cdrrmo.gov.ph", now - 2 * minute);

        const [alert] = get_security_overview(now).alerts;

        expect(alert).toMatchObject({
            severity: "high",
            title: "3 failed sign-ins in 15 minutes",
            detail: "admin@cdrrmo.gov.ph · possible password guessing",
            at: now - 2 * minute,
        });
    });

    it("does not alert on failures spread out over time", () => {
        fail("admin@cdrrmo.gov.ph", now - 3 * hour);
        fail("admin@cdrrmo.gov.ph", now - 2 * hour);
        fail("admin@cdrrmo.gov.ph", now - hour);

        expect(get_security_overview(now).alerts).toEqual([]);
    });

    it("notes when the guessed email has no account", () => {
        for (const offset of [3, 2, 1]) fail("ghost@example.com", now - offset * minute);

        expect(get_security_overview(now).alerts[0].detail).toBe("ghost@example.com · no account with this email");
    });

    it("flags permission changes, deactivations and admin password resets for review", () => {
        record_activity({ kind: "permissions_updated", actor: "System Administrator" }, now - 3 * hour);
        record_activity({ kind: "user_deactivated", actor: "System Administrator", detail: "CDRRMO Head" }, now - 2 * hour);
        record_activity({ kind: "password_reset", actor: "IT Staff", detail: "CDRRMO Officer" }, now - hour);
        record_activity({ kind: "signed_in", actor: "IT Staff" }, now - minute);

        const alerts = get_security_overview(now).alerts;

        expect(alerts.map((alert) => alert.title)).toEqual([
            "Password reset by an administrator",
            "Account deactivated",
            "Role permissions changed",
        ]);
        expect(alerts.every((alert) => alert.severity === "medium")).toBe(true);
        expect(alerts[1].detail).toBe("System Administrator · CDRRMO Head");
    });
});

describe("security widgets", () => {
    it("lists security events and failed sign-ins with links to the activity log", () => {
        for (const offset of [3, 2, 1]) fail("admin@cdrrmo.gov.ph", now - offset * minute);

        render(<Security_widgets overview={get_security_overview(now)} />);

        const events = screen.getByRole("region", { name: "Security events" });
        expect(within(events).getByRole("link", { name: /3 failed sign-ins in 15 minutes/ }).getAttribute("href")).toBe(
            "/dashboard/activity/3",
        );
        expect(within(events).getByRole("link", { name: "View details" }).getAttribute("href")).toBe("/dashboard/activity");

        const failures = screen.getByRole("region", { name: "Failed sign-ins" });
        expect(within(failures).getByText("3 in the last 24 hours")).toBeTruthy();
        const row = within(failures).getByRole("link", { name: /admin@cdrrmo.gov.ph/ });
        expect(within(row).getByText("3 attempts")).toBeTruthy();
        expect(row.getAttribute("href")).toBe("/dashboard/activity/3");
        expect(within(failures).getByRole("link", { name: "View all" }).getAttribute("href")).toBe(
            "/dashboard/activity?category=sign_ins",
        );
    });

    it("marks failed sign-ins for emails with no account", () => {
        fail("ghost@example.com", now - minute);

        render(<Security_widgets overview={get_security_overview(now)} />);

        const row = screen.getByRole("link", { name: /ghost@example.com/ });
        expect(within(row).getByText(/No account/)).toBeTruthy();
        expect(within(row).getByText("1 attempt")).toBeTruthy();
    });

    it("shows empty states on a quiet portal", () => {
        render(<Security_widgets overview={get_security_overview(now)} />);

        expect(screen.getByText("No security events in the last 24 hours.")).toBeTruthy();
        expect(screen.getByText("No failed sign-ins in the last 24 hours.")).toBeTruthy();
    });
});

describe("event times", () => {
    it("shows the clock time today and the date on other days, in Manila time", () => {
        // 10:00 AM Manila
        expect(format_event_time(now - 30 * minute, now)).toMatch(/^9:30\sAM$/);
        expect(format_event_time(now - 13 * hour, now)).toMatch(/^Dec 3, 9:00\sPM$/);
    });
});
