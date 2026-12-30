const capacity = 65536;
type Input = AsyncIterable<Uint8Array>;

function decode(bytes: Uint8Array, size: number) {
	if (size > bytes.length) return null;
	try {
		return new TextDecoder("utf-8", { fatal: true })
			.decode(bytes.subarray(0, size))
			.replace(/\r$/u, "");
	} catch {
		return null;
	}
}

export async function* frames(input: Input) {
	const bytes = new Uint8Array(capacity);
	let size = 0;
	for await (const chunk of input) {
		for (const byte of chunk) {
			if (byte === 10) {
				yield decode(bytes, size);
				size = 0;
			} else if (size <= capacity) {
				if (size < capacity) bytes[size] = byte;
				size++;
			}
		}
	}
	if (size) yield decode(bytes, size);
}

export async function argumentsFrom(input: Input): Promise<unknown> {
	const bytes = new Uint8Array(capacity);
	let size = 0;
	for await (const chunk of input) {
		if (size + chunk.length > capacity) throw new Error("Input exceeds 64 KiB");
		bytes.set(chunk, size);
		size += chunk.length;
	}
	const text = decode(bytes, size);
	if (text === null) throw new Error("Invalid UTF-8");
	return text.trim() ? JSON.parse(text) : {};
}
