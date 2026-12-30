import { isRecord } from "../prepared-text.mts";

export type Id = string | number;
export interface Request {
	method: string;
	params: Record<string, unknown>;
	id?: Id;
	error?: never;
}

export function failure(
	id: Id | null,
	code: number,
	message: string,
	data?: object,
) {
	return { jsonrpc: "2.0", id, error: { code, message, data } };
}

export function result(id: Id, value: object) {
	return { jsonrpc: "2.0", id, result: { resultType: "complete", ...value } };
}

export function parse(
	line: string | null,
): Request | ReturnType<typeof failure> | null {
	let value: unknown;
	try {
		if (line === null) throw new Error();
		value = JSON.parse(line);
	} catch {
		return failure(null, -32700, "Parse error");
	}
	if (
		!isRecord(value) ||
		value.jsonrpc !== "2.0" ||
		typeof value.method !== "string" ||
		"result" in value ||
		"error" in value
	)
		return failure(null, -32600, "Invalid request");
	const { method, id, params = {} } = value;
	if (
		id !== undefined &&
		typeof id !== "string" &&
		!(typeof id === "number" && Number.isSafeInteger(id))
	)
		return failure(null, -32600, "Invalid request");
	if (!isRecord(params))
		return id === undefined ? null : failure(id, -32602, "Invalid parameters");
	return { method, id, params };
}
