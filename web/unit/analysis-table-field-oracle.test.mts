import assert from "node:assert/strict";
import test from "node:test";

test("agrees with exhaustive whole-field comparisons of short strings", async () => {
	const { prepareFields } = await import("../src/analysis/partial-fields.mts");
	const { matchFields } = await import("../src/analysis/field-matches.mts");
	const alphabet = ["a", "い", "𠮷", " ", "□"];
	const strings: string[] = [];
	function extend(prefix: string, remaining: number) {
		if (prefix && prefix === prefix.trim() && /[aい𠮷]/u.test(prefix))
			strings.push(prefix);
		if (remaining)
			for (const part of alphabet) extend(prefix + part, remaining - 1);
	}
	extend("", 4);
	const targets = strings.filter((t) => t.includes("□"));
	const reference = strings.filter((t) => !t.includes("□"));
	assert.equal(reference.length, 192);
	assert.equal(targets.length, 300);
	const cells = (entries: string[], page: number) =>
		entries.map((text, i) => ({
			page,
			line: i + 1,
			column: 1,
			text,
			issue: null,
			start: 0,
			end: text.length,
		}));
	for (const spaces of ["keep", "ignore_ascii"] as const) {
		const clean = (text: string) =>
			spaces === "keep" ? text : text.replaceAll(" ", "");
		const left = prepareFields(cells(targets, 1), "target", spaces);
		const right = prepareFields(cells(reference, 2), "reference", spaces);
		assert.equal(left.fields.length, targets.length);
		assert.equal(right.fields.length, reference.length);
		const expected = targets.flatMap((raw, i) => {
			const target = Array.from(clean(raw));
			const matches = reference.flatMap((form, j) => {
				const letters = Array.from(clean(form));
				if (target.length !== letters.length) return [];
				for (const [pos, t] of target.entries()) {
					const c = letters[pos];
					if (t === "□" ? c === " " : t !== c) return [];
				}
				return [{ line: j + 1, form: clean(form) }];
			});
			const forms = new Set(matches.map((r) => r.form)).size;
			return matches.length
				? matches.map((r) => [i + 1, r.line, matches.length, forms])
				: [[i + 1, 0, 0, 0]];
		});
		for (const skip of [0, 1, expected.length - 20, expected.length + 1]) {
			const result = matchFields(left.fields, right.fields, {
				view: "all",
				evidence: "other_pages",
				skip,
				take: 20,
			});
			assert.equal(result.total, expected.length);
			assert.deepEqual(
				result.items.map((r) => [
					r.target.line,
					r.match?.line ?? 0,
					r.occurrences,
					r.forms,
				]),
				expected.slice(skip, skip + 20),
			);
		}
		for (const [i, field] of left.fields.entries()) {
			const result = matchFields([field], right.fields, {
				view: "all",
				evidence: "other_pages",
				skip: 0,
				take: reference.length,
			});
			assert.deepEqual(
				result.items.map((r) => [
					r.target.line,
					r.match?.line ?? 0,
					r.occurrences,
					r.forms,
				]),
				expected.filter((r) => r[0] === i + 1),
			);
		}
	}
});
