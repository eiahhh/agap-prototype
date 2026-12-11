import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Pubmat_panel } from "@/components/cdrrmo/pubmat_panel";
import { list_advisories, reset_advisories, type advisory } from "@/lib/cdrrmo/advisories";

afterEach(async () => {
    cleanup();
    await reset_advisories();
});

const published = async (): Promise<advisory> => (await list_advisories()).find((item) => item.status === "published" && !item.archived_at)!;

describe("pubmat panel", () => {
    it("shows the preview and post and story downloads for a published notice", async () => {
        const item = await published();
        render(<Pubmat_panel item={item} />);

        expect(screen.getByText("Ready to post")).toBeTruthy();
        expect(screen.getByRole("img", { name: `Pubmat for ${item.title}` }).getAttribute("src")).toBe(
            `/dashboard/announcements/${item.id}/pubmat?size=post&v=${item.updated_at}`,
        );
        expect(screen.getByRole("link", { name: "Download post (1080 × 1080)" }).getAttribute("href")).toMatch(/size=post&.*download=1$/);
        expect(screen.getByRole("link", { name: "Download story (1080 × 1920)" }).getAttribute("href")).toMatch(/size=story&.*download=1$/);
    });

    it("labels drafts as previews", async () => {
        render(<Pubmat_panel item={{ ...(await published()), status: "draft" }} />);
        expect(screen.getByText("Draft preview")).toBeTruthy();
        expect(screen.getByText(/not for posting/)).toBeTruthy();
    });

    it("shows nothing for cancelled or archived notices", async () => {
        const { container } = render(<Pubmat_panel item={{ ...(await published()), status: "cancelled" }} />);
        expect(container.innerHTML).toBe("");
        cleanup();
        const archived = render(<Pubmat_panel item={{ ...(await published()), archived_at: Date.now() }} />);
        expect(archived.container.innerHTML).toBe("");
    });
});
