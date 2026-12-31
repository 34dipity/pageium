const singleUnits =
	/^[\t\n -~×\u2010-\u2027\u2030-\u205e\u2100-\u218b\u2190-\u22ff\u2460-\u27bf\u3000-\u3029\u3030-\u303f\u3041-\u3096\u309b-\u30ff\u3400-\u9fff\ufe10-\ufe19\ufe30-\ufe4f\uff01-\uff5e\uff61-\uff9d]*$/u;

export function usesUnitOffsets(text: string) {
	return singleUnits.test(text);
}
