interface Step {
	x: number;
	y: number;
	deletion: boolean;
}
interface Link extends Step {
	previous: Link | null;
}
interface Path {
	x: number;
	y: number;
	last: Link | null;
}

const limit = 128;

export function editSteps(a: string[], b: string[]): Step[] | null {
	if (Math.abs(a.length - b.length) > limit) return null;
	let budget = 250000;
	let frontier: Iterable<Path> = [{ x: 0, y: 0, last: null }];
	for (let d = 0; d <= limit; d++) {
		const next = new Map<number, Path>();
		for (const path of frontier) {
			let { x, y } = path;
			while (x < a.length && y < b.length && a[x] === b[y]) {
				if (--budget < 0) return null;
				x++;
				y++;
			}
			if (x === a.length && y === b.length) {
				const steps: Step[] = [];
				for (let p = path.last; p; p = p.previous)
					steps.push({ x: p.x, y: p.y, deletion: p.deletion });
				return steps.reverse();
			}
			if (d === limit) continue;
			for (const deletion of [true, false]) {
				const i = x + Number(deletion),
					j = y + Number(!deletion);
				if (i > a.length || j > b.length) continue;
				const diagonal = i - j;
				if ((next.get(diagonal)?.x ?? -1) >= i) continue;
				next.set(diagonal, {
					x: i,
					y: j,
					last: { x, y, deletion, previous: path.last },
				});
			}
		}
		frontier = next.values();
	}
	return null;
}
