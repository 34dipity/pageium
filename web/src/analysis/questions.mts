async function openModel(directory: string) {
	const { embedQuestion, loadModel } = await import("../embedding.mts");
	const embed = await loadModel(directory, 2);
	return (query: string) => embedQuestion(embed, query);
}

export function questions(open = openModel) {
	let current:
		| { directory: string; model: ReturnType<typeof openModel> }
		| undefined;
	return async (directory: string, query: string) => {
		if (current?.directory !== directory)
			current = { directory, model: open(directory) };
		const encode = await current.model;
		return encode(query);
	};
}
