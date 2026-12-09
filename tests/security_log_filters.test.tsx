import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { Security_log_filters } from "@/components/it/security_log_filters";
import type { security_log_filter } from "@/lib/it/security_log_filter";

const filter: security_log_filter = { severity: "critical", q: "carla", from: "2026-12-01", to: "2026-12-08", page: 2 };

afterEach(cleanup);

describe("security logs: filter controls", () => {
    it("shows the search and the From–To dates from the URL, and keeps the severity when they change", async () => {
        const { container } = render(<Security_log_filters filter={filter} />);

        expect(screen.getByRole("searchbox", { name: "Search event or account" })).toHaveProperty("value", "carla");
        expect(screen.getByLabelText("From")).toHaveProperty("value", "2026-12-01");
        expect(screen.getByLabelText("To")).toHaveProperty("value", "2026-12-08");
        // Each date can't pass the other.
        expect(screen.getByLabelText("From").getAttribute("max")).toBe("2026-12-08");
        expect(screen.getByLabelText("To").getAttribute("min")).toBe("2026-12-01");
        expect(container.querySelector('input[type="hidden"][name="severity"]')?.getAttribute("value")).toBe("critical");
    });

    it("keeps the search and dates on every severity chip and goes back to page 1", async () => {
        render(<Security_log_filters filter={filter} />);
        const chips = within(screen.getByRole("navigation", { name: "Filter by severity" }));

        expect(chips.getByRole("link", { name: "Warning" }).getAttribute("href")).toBe(
            "/dashboard/security?q=carla&severity=warning&from=2026-12-01&to=2026-12-08",
        );
        expect(chips.getByRole("link", { name: "All" }).getAttribute("href")).toBe("/dashboard/security?q=carla&from=2026-12-01&to=2026-12-08");
        expect(chips.getByRole("link", { name: "Critical" }).getAttribute("aria-current")).toBe("page");
    });
});
