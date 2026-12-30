import { createHash } from "node:crypto";
import pkg from "lindera-wasm-ipadic-nodejs/package.json" with { type: "json" };
export const dictionary = {
	analyzer: "Lindera",
	version: pkg.version,
	dictionary: "IPADIC",
	mode: "normal",
};
export const wordRules = JSON.stringify({
	...dictionary,
	layout: "shared-ipadic-fields-utf16-inclusive",
	graphemes: "Intl.Segmenter-ja",
	icu: process.versions.icu,
	unicode: process.versions.unicode,
	node: process.versions.node,
});

export function readingKey(text: string) {
	return createHash("sha256").update(text, "utf16le").digest("hex");
}
export function tagDigest(bytes: Uint8Array) {
	return createHash("sha256").update(wordRules).update(bytes).digest("hex");
}
export function spanDigest(key: string, tags: string, data: Uint8Array) {
	return createHash("sha256")
		.update(key)
		.update(tags)
		.update(data)
		.digest("hex");
}
