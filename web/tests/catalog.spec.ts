import { expect, test } from "@playwright/test";
import { firstBookId, fixturePdf, withLibrary } from "./fixtures";

test("opens a cited scan across file boundaries and compares reviewed text", async ({
	page,
}) => {
	await withLibrary(["Letters"], async (url) => {
		const id = await firstBookId(page.request, url);
		const path = `${url}/api/books/${id}`;
		const sheets = [
			{ part: 91, page: 1, citation: 91 },
			{ part: 97, page: 1, citation: 97 },
		];
		const book = {
			id,
			title: "Letters",
			folder: "Archive",
			folder_id: "f".repeat(64),
			duplicate_title: false,
			progress: null,
			sheets,
		};
		const parts: string[] = [];
		let reads = 0;
		await page.route(path, (route) =>
			route.fulfill({ json: { status: "ready", book } }),
		);
		await page.route(`${path}/parts/*`, (route) => {
			parts.push(route.request().url());
			return route.fulfill({
				contentType: "application/pdf",
				body: fixturePdf({ pages: 1 }),
			});
		});
		await page.route(`${path}/text`, (route) => {
			reads++;
			return route.fulfill({
				json: {
					pages: ["Foreword", "京都\n市内の記録"],
					citations: [91, 97],
					originals: { "2": "京□\n市内の記録" },
				},
			});
		});
		await page.setViewportSize({ width: 320, height: 672 });
		await page.goto(`${url}/#book=${id}&folder=&page=2&find=京都`);
		await expect(
			page
				.getByRole("group", { name: "Page 2", exact: true })
				.locator("canvas")
				.first(),
		).toBeVisible();
		const search = page.getByRole("search", { name: "Find in book" });
		await expect(
			search.getByText("1 of 1 match", { exact: true }),
		).toBeVisible();
		await search.getByText("Page text · 2", { exact: true }).click();
		await expect(search.locator(".page-reading mark")).toHaveText("京都");
		await expect(
			search.getByRole("link", { name: "Page record" }),
		).toHaveAttribute("href", "./pages/97");
		await search.getByText("Imported text").click();
		await expect(search.locator("details p").last()).toContainText("京□");
		expect(
			await search.evaluate((node) => node.scrollWidth - node.clientWidth),
		).toBeLessThanOrEqual(1);
		expect(reads).toBe(1);
		expect(parts).toContain(`${path}/parts/97`);
		await page.keyboard.press("Escape");
		await expect(search).toBeHidden();
		await page.mouse.move(20, 300);
		await page.mouse.move(20, 3);
		await page.getByRole("button", { name: "Contents", exact: true }).click();
		await page.getByRole("button", { name: "Page 1", exact: true }).click();
		await expect(
			page.getByRole("group", { name: "Page 1", exact: true }),
		).toBeInViewport();
		expect(parts).toContain(`${path}/parts/91`);
	});
});
