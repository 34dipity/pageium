import { isRecord } from "../prepared-text.mts";
import { definitions } from "./dispatch.mts";
import { cache, type Protocol, UnsupportedVersion } from "./protocol.mts";
import { failure, type Request, result } from "./rpc.mts";

export function route(session: Protocol, { method, params, id }: Request) {
	if (id === undefined) {
		if (method === "notifications/initialized") session.initialized();
		return null;
	}
	const invalid = () => failure(id, -32602, "Invalid parameters");
	try {
		const setup = session.negotiate(method, params);
		if (setup) return result(id, setup);
	} catch (e) {
		if (e instanceof UnsupportedVersion)
			return failure(id, -32022, "Unsupported protocol version", {
				supported: e.supported,
				requested: e.message,
			});
		return invalid();
	}
	if (method === "ping") return result(id, {});
	if (method === "tools/list")
		return params.cursor === undefined
			? result(id, { tools: definitions, ...cache })
			: invalid();
	if (method !== "tools/call") return failure(id, -32601, "Method not found");
	const { name, arguments: args = {} } = params;
	if (
		typeof name !== "string" ||
		!definitions.some((t) => t.name === name) ||
		!isRecord(args)
	)
		return invalid();
	return { id, name, args };
}
