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

test("reads a shared page without requesting scans or writing progress", async ({
	page,
}) => {
	await withLibrary(["Letters"], async (url) => {
		const id = await firstBookId(page.request, url);
		const path = `${url}/api/books/${id}`;
		const book = {
			id,
			title: "Letters",
			folder: "Archive",
			folder_id: "a".repeat(64),
			progress: null,
			duplicate_title: true,
			text_only: true,
		};
		const extra: string[] = [];
		await page.route(`${url}/api/library?*`, (route) =>
			route.fulfill({
				json: {
					status: "ready",
					managed: true,
					books: [book],
					revision: id,
					recent: null,
					page: 1,
					pages: 1,
					total: 1,
					directory: { path: [], folders: [], total_folders: 0, resume: null },
				},
			}),
		);
		await page.route(path, (route) =>
			route.fulfill({ json: { status: "ready", book } }),
		);
		await page.route(`${path}/**`, (route) => {
			const request = route.request();
			if (request.url() === `${path}/text` && request.method() === "GET")
				return route.fulfill({
					json: {
						pages: ["First page", `<em>Second</em> page ${"記録".repeat(200)}`],
						citations: [21, 22],
					},
				});
			extra.push(request.url());
			return route.abort();
		});
		await page.emulateMedia({ colorScheme: "dark" });
		await page.setViewportSize({ width: 320, height: 580 });
		await page.goto(url);
		await expect(page.getByRole("link", { name: "Catalog" })).toHaveAttribute(
			"href",
			"./catalog",
		);
		await page.getByRole("link", { name: "Letters Archive" }).click();
		await page.getByRole("button", { name: "Next" }).click();
		await expect(
			page.getByRole("heading", { name: "Page 2 of 2" }),
		).toBeFocused();
		await expect(page.locator(".page-reading p")).toContainText(
			"<em>Second</em>",
		);
		await expect(
			page.getByRole("link", { name: "Page record" }),
		).toHaveAttribute("href", "./pages/22");
		await page.goto(`${url}/#book=${id}&folder=&page=3`);
		await expect(page).toHaveURL(/page=2$/);
		await page.reload();
		await expect(
			page.getByRole("heading", { name: "Page 2 of 2" }),
		).toBeVisible();
		await page.evaluate(() => {
			document.documentElement.style.fontSize = "200%";
			for (const el of document.querySelectorAll<HTMLElement>("main *")) {
				Object.assign(el.style, {
					letterSpacing: ".12em",
					wordSpacing: ".16em",
					lineHeight: "1.5",
				});
			}
		});
		expect(
			await page.evaluate(() => document.documentElement.scrollWidth),
		).toBeLessThanOrEqual(320);
		await page.getByRole("link", { name: "Library", exact: true }).click();
		await expect(page.getByRole("link", { name: "Letters" })).toBeVisible();
		await page.route(`${path}/text`, (route) => route.fulfill({ status: 503 }));
		await page.getByRole("link", { name: "Letters Archive" }).click();
		await expect(
			page.getByRole("heading", { name: "Text unavailable" }),
		).toBeVisible();
		await expect(
			page.getByRole("link", { name: "Library", exact: true }),
		).toBeVisible();
		expect(extra).toEqual([]);
	});
});
