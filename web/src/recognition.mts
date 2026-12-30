const similar = new Map(
	Array.from("力口二卜夕工八へ一", (character, index) => [
		character,
		"カロニトタエハヘー".charAt(index),
	]),
);

const inside = /(?<=[ァ-ヺー])[力口二卜夕工八へ一](?=[ァ-ヺー])/gu;
const initial =
	/(?<![\p{Ideographic}ァ-ヺー])[力口二卜夕工八](?=[ァ-ヺー]{2})/gu;

const doubled = /(?<!。)。。(?!。)|(?<!、)、、(?!、)/gu;

export interface Reading {
	text: string;
	source: (start: number, end: number) => string;
}

export function checkReading(folded: string): Reading | null {
	const kana = (letter: string) => similar.get(letter) ?? letter;
	const removed: number[] = [];
	const text = folded
		.replace(inside, kana)
		.replace(initial, kana)
		.replace(doubled, (pair: string, offset: number) => {
			removed.push(offset - removed.length);
			return pair.charAt(0);
		});
	if (text === folded) return null;
	const original = (index: number) =>
		index + removed.filter((offset) => offset < index).length;
	return {
		text,
		source: (start, end) => folded.slice(original(start), original(end)),
	};
}
