const similar = new Map(
	Array.from("力口二卜夕工八へ一", (character, index) => [
		character,
		"カロニトタエハヘー".charAt(index),
	]),
);

const inside = /(?<=[ァ-ヺー])[力口二卜夕工八へ一](?=[ァ-ヺー])/gu;
const initial =
	/(?<![\p{Ideographic}ァ-ヺー])[力口二卜夕工八](?=[ァ-ヺー]{2})/gu;

export function checkReading(folded: string): string | null {
	const kana = (letter: string) => similar.get(letter) ?? letter;
	const reading = folded.replace(inside, kana).replace(initial, kana);
	return reading === folded ? null : reading;
}
