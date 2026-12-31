import type { Word } from "./morphology.mts";
export const kinds = ["person", "place", "organization", "other"] as const;
export const roles = [
	"family",
	"given",
	"country",
	"general",
	"full",
	"area",
] as const;
export interface Name {
	term: string;
	kind: (typeof kinds)[number];
	role: (typeof roles)[number];
	start: number;
	end: number;
	parts: Word[];
}
export function classify(word: Word): Name | null {
	const { start, end, part, unknown, surface, subtype, subtype2, subtype3 } =
		word;
	if (
		unknown ||
		part !== "名詞" ||
		subtype !== "固有名詞" ||
		surface.length > 120
	)
		return null;
	const data = { start, end, parts: [word], term: surface };
	switch (subtype2) {
		case "人名":
			return {
				...data,
				kind: "person",
				role:
					subtype3 === "姓"
						? "family"
						: subtype3 === "名"
							? "given"
							: "general",
			};
		case "地域":
			return {
				...data,
				kind: "place",
				role: subtype3 === "国" ? "country" : "general",
			};
		case "組織":
			return { ...data, kind: "organization", role: "general" };
		case "一般":
			return { ...data, kind: "other", role: "general" };
		default:
			return null;
	}
}
