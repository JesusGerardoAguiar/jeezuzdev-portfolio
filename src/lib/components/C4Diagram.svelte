<script lang="ts">
	import { scale } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import type { C4Diagram, C4Edge, C4Node, C4View } from '$lib/data/c4';

	export let diagram: C4Diagram;

	type Level = 'l1' | 'l2';
	let level: Level = 'l1';
	let selected: string | null = null;

	const BW = 184;
	const BH = 92;
	const GAP_X = 28;
	const ROW_GAP = 116;
	const MAX_GAP_X = 120;
	const PAD = 24;
	const BOUNDARY_PAD = 22;

	interface Placed extends C4Node {
		x: number;
		y: number;
		r: number;
	}

	function rowOf(node: C4Node, lastRow: number): number {
		if (node.row !== undefined) return node.row;
		if (node.kind === 'person') return 0;
		if (node.kind === 'external') return lastRow;
		return 1;
	}

	function layout(view: C4View) {
		const middle = view.nodes
			.filter((n) => n.kind !== 'person' && n.kind !== 'external')
			.map((n) => n.row ?? 1);
		const lastInner = Math.max(1, ...middle);
		const lastRow = lastInner + 1;

		const rows = new Map<number, C4Node[]>();
		for (const n of view.nodes) {
			const r = rowOf(n, lastRow);
			rows.set(r, [...(rows.get(r) ?? []), n]);
		}
		const cols = view.nodes.map((n) => (n.col ?? -1) + 1);
		const widest = Math.max(...[...rows.values()].map((r) => r.length), ...cols);
		const width = Math.max(960, widest * BW + (widest - 1) * GAP_X + PAD * 2 + BOUNDARY_PAD * 2);
		// Column grid for diagrams that pin boxes to columns to keep lines clear of other boxes
		const gridGap =
			widest > 1
				? Math.min(MAX_GAP_X, (width - PAD * 2 - BOUNDARY_PAD * 2 - widest * BW) / (widest - 1))
				: 0;
		const gridStart = (width - (widest * BW + (widest - 1) * gridGap)) / 2;

		const placed: Placed[] = [];
		const used = [...rows.keys()].sort((a, b) => a - b);
		used.forEach((r, i) => {
			const items = rows.get(r) ?? [];
			// spread short rows out so labels between neighbours have room
			const gap =
				items.length > 1
					? Math.min(
							MAX_GAP_X,
							Math.max(
								GAP_X,
								(width - PAD * 2 - BOUNDARY_PAD * 2 - items.length * BW) / (items.length - 1)
							)
					  )
					: 0;
			const rowWidth = items.length * BW + (items.length - 1) * gap;
			const startX = (width - rowWidth) / 2;
			// leave room above the first inner row for the boundary label
			const y = PAD + i * (BH + ROW_GAP) + (i > 0 ? 8 : 0);
			items.forEach((n, j) =>
				placed.push({
					...n,
					r,
					x: n.col !== undefined ? gridStart + n.col * (BW + gridGap) : startX + j * (BW + gap),
					y
				})
			);
		});

		const inner = placed.filter((p) => p.kind === 'container' || p.kind === 'store');
		const boundary = inner.length
			? {
					x: Math.min(...inner.map((p) => p.x)) - BOUNDARY_PAD,
					y: Math.min(...inner.map((p) => p.y)) - BOUNDARY_PAD - 14,
					w:
						Math.max(...inner.map((p) => p.x + BW)) -
						Math.min(...inner.map((p) => p.x)) +
						BOUNDARY_PAD * 2,
					h:
						Math.max(...inner.map((p) => p.y + BH)) -
						Math.min(...inner.map((p) => p.y)) +
						BOUNDARY_PAD * 2 +
						14
			  }
			: null;

		const height = Math.max(...placed.map((p) => p.y + BH)) + PAD;
		return { placed, boundary, width, height };
	}

	// Point where the line from a box's center towards (tx, ty) leaves the box
	function exitPoint(p: Placed, tx: number, ty: number) {
		const cx = p.x + BW / 2;
		const cy = p.y + BH / 2;
		const dx = tx - cx;
		const dy = ty - cy;
		const hw = BW / 2 + 3;
		const hh = BH / 2 + 3;
		const s = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
		return { x: cx + dx * s, y: cy + dy * s };
	}

	function route(edge: C4Edge, byId: Map<string, Placed>) {
		const a = byId.get(edge.from);
		const b = byId.get(edge.to);
		if (!a || !b) return null;
		const start = exitPoint(a, b.x + BW / 2, b.y + BH / 2);
		const end = exitPoint(b, a.x + BW / 2, a.y + BH / 2);
		return { ...edge, x1: start.x, y1: start.y, x2: end.x, y2: end.y };
	}

	$: view = diagram[level];
	$: laid = layout(view);
	$: byId = new Map(laid.placed.map((p) => [p.id, p]));
	$: routes = view.edges.map((e) => route(e, byId)).filter((r): r is NonNullable<typeof r> => !!r);
	$: focusId = diagram.l1.nodes.find((n) => n.kind === 'system')?.id;
	$: active = selected ? byId.get(selected) : null;
	$: links = selected
		? view.edges
				.filter((e) => e.from === selected || e.to === selected)
				.map((e) => ({
					out: e.from === selected,
					other: byId.get(e.from === selected ? e.to : e.from)?.label ?? '',
					label: e.label
				}))
		: [];

	function setLevel(next: Level) {
		level = next;
		selected = null;
	}

	function pick(node: Placed) {
		if (level === 'l1' && node.id === focusId && selected === node.id) {
			setLevel('l2');
			return;
		}
		selected = selected === node.id ? null : node.id;
	}

	function onKey(e: KeyboardEvent, node: Placed) {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			pick(node);
		}
	}

	// Same-row edges get their label in the middle; edges between rows put it past the
	// middle so labels leaving one box fan out instead of stacking
	const labelAt = (r: { y1: number; y2: number }) => (Math.abs(r.y2 - r.y1) < 4 ? 0.5 : 0.6);

	const touches = (e: C4Edge) => !selected || e.from === selected || e.to === selected;

	const kindLabel: Record<C4Node['kind'], string> = {
		person: 'People',
		system: 'System',
		container: 'Container',
		store: 'Data store',
		external: 'Outside system'
	};

	$: groupsForList = [
		{ title: 'People', items: view.nodes.filter((n) => n.kind === 'person') },
		{
			title: level === 'l1' ? 'The system' : `Inside ${diagram.system}`,
			items: view.nodes.filter((n) => n.kind !== 'person' && n.kind !== 'external')
		},
		{ title: 'Outside systems', items: view.nodes.filter((n) => n.kind === 'external') }
	].filter((g) => g.items.length);
	$: nameOf = (id: string) => view.nodes.find((n) => n.id === id)?.label ?? id;
</script>

<div class="flex flex-col gap-4">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div
			role="tablist"
			aria-label="Diagram level"
			class="flex rounded-full border-[1.5px] border-navy bg-white p-1"
		>
			<button
				role="tab"
				aria-selected={level === 'l1'}
				class="tab"
				class:on={level === 'l1'}
				on:click={() => setLevel('l1')}>L1 · System context</button
			>
			<button
				role="tab"
				aria-selected={level === 'l2'}
				class="tab"
				class:on={level === 'l2'}
				on:click={() => setLevel('l2')}>L2 · Containers</button
			>
		</div>
		<p class="text-xs text-muted md:text-[13px]">
			{#if level === 'l1'}
				<span class="hidden md:inline"
					>Select a box for details. Select {diagram.system} twice to open it up.</span
				>
				<span class="md:hidden">What sits around {diagram.system}.</span>
			{:else}
				<span class="hidden md:inline">Select a box to see what it does and what it talks to.</span>
				<span class="md:hidden">What {diagram.system} is made of.</span>
			{/if}
		</p>
	</div>

	{#key level}
		<div
			in:scale={{
				start: level === 'l2' ? 0.92 : 1.06,
				duration: 320,
				easing: cubicOut,
				opacity: 0
			}}
		>
			<!-- Desktop: the drawn diagram -->
			<div class="hidden overflow-x-auto md:block">
				<svg
					viewBox="0 0 {laid.width} {laid.height}"
					class="w-full min-w-[720px]"
					role="group"
					aria-label="{level === 'l1'
						? 'System context'
						: 'Container'} diagram for {diagram.system}"
				>
					<defs>
						{#each [['sync', '#3D5468'], ['data', '#5E6E7C'], ['ai', '#2E7D69']] as [id, color]}
							<marker
								id="c4-arrow-{id}"
								viewBox="0 0 10 10"
								refX="9"
								refY="5"
								markerWidth="7"
								markerHeight="7"
								orient="auto-start-reverse"
							>
								<path d="M0 0L10 5L0 10z" fill={color} />
							</marker>
						{/each}
					</defs>

					{#if laid.boundary}
						<rect
							x={laid.boundary.x}
							y={laid.boundary.y}
							width={laid.boundary.w}
							height={laid.boundary.h}
							rx="14"
							class="boundary"
						/>
						<text x={laid.boundary.x + 14} y={laid.boundary.y + 20} class="boundary-label"
							>{diagram.system}</text
						>
					{/if}

					{#each routes as r (r.from + r.to + r.label)}
						<g class="edge {r.flow ?? 'sync'}" class:dim={!touches(r)}>
							<line
								x1={r.x1}
								y1={r.y1}
								x2={r.x2}
								y2={r.y2}
								marker-end="url(#c4-arrow-{r.flow ?? 'sync'})"
							/>
							<text
								x={r.x1 + (r.x2 - r.x1) * labelAt(r)}
								y={r.y1 + (r.y2 - r.y1) * labelAt(r) + 4}
								text-anchor="middle">{r.label}</text
							>
						</g>
					{/each}

					{#each laid.placed as n (n.id)}
						<g
							class="node {n.kind}"
							class:mine={n.mine}
							class:sel={selected === n.id}
							class:dim={selected &&
								selected !== n.id &&
								!view.edges.some(
									(e) =>
										(e.from === selected && e.to === n.id) || (e.to === selected && e.from === n.id)
								)}
							role="button"
							tabindex="0"
							aria-pressed={selected === n.id}
							aria-label="{n.label}, {n.tech ?? kindLabel[n.kind]}{n.mine ? ', my work' : ''}"
							on:click={() => pick(n)}
							on:keydown={(e) => onKey(e, n)}
						>
							<rect
								x={n.x}
								y={n.y}
								width={BW}
								height={BH}
								rx={n.kind === 'person' ? 46 : n.kind === 'store' ? 22 : 10}
							/>
							<foreignObject x={n.x} y={n.y} width={BW} height={BH}>
								<div class="box-body">
									<span class="box-label">{n.label}</span>
									{#if n.tech}<span class="box-tech">{n.tech}</span>{/if}
									{#if level === 'l1' && n.id === focusId}
										<span class="box-open">Open it up ↘</span>
									{/if}
								</div>
							</foreignObject>
							{#if n.mine}
								<g aria-hidden="true">
									<rect
										x={n.x + BW - 66}
										y={n.y - 10}
										width="60"
										height="20"
										rx="10"
										class="badge"
									/>
									<text x={n.x + BW - 36} y={n.y + 4} text-anchor="middle" class="badge-text"
										>My work</text
									>
								</g>
							{/if}
						</g>
					{/each}
				</svg>
			</div>

			<!-- Phone: the same diagram as a readable list -->
			<div class="flex flex-col gap-4 md:hidden">
				{#each groupsForList as group}
					<div>
						<h3 class="label-caps">{group.title}</h3>
						<ul class="mt-2 flex flex-col gap-2">
							{#each group.items as n}
								<li class="card {n.kind}" class:mine={n.mine}>
									<div class="flex items-start justify-between gap-2">
										<span class="font-display text-[15px] font-extrabold leading-tight"
											>{n.label}</span
										>
										{#if n.mine}<span class="pill">My work</span>{/if}
									</div>
									{#if n.tech}<span class="text-xs opacity-80">{n.tech}</span>{/if}
									<p class="mt-1 text-[13px] leading-snug opacity-90">{n.desc}</p>
									{#if level === 'l1' && n.id === focusId}
										<button
											class="mt-2 text-left text-[13px] font-semibold underline"
											on:click={() => setLevel('l2')}>See what's inside</button
										>
									{/if}
								</li>
							{/each}
						</ul>
					</div>
				{/each}
				<div>
					<h3 class="label-caps">How it connects</h3>
					<ul class="mt-2 flex flex-col gap-1.5 text-[13px] text-body">
						{#each view.edges as e}
							<li>
								<span class="font-semibold text-ink">{nameOf(e.from)}</span>
								<span aria-hidden="true">→</span><span class="sr-only">to</span>
								<span class="font-semibold text-ink">{nameOf(e.to)}</span>: {e.label}
							</li>
						{/each}
					</ul>
				</div>
			</div>
		</div>
	{/key}

	<div
		class="hidden min-h-[88px] rounded-lg border-[1.5px] border-line bg-paper px-5 py-4 md:block"
		aria-live="polite"
	>
		{#if active}
			<div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
				<span class="font-display text-[17px] font-extrabold text-ink">{active.label}</span>
				<span class="text-xs text-muted">{active.tech ?? kindLabel[active.kind]}</span>
				{#if active.mine}<span class="pill">My work</span>{/if}
			</div>
			<p class="mt-1 text-sm text-body">{active.desc}</p>
			{#if links.length}
				<ul class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
					{#each links as l}
						<li>{l.out ? '→' : '←'} {l.other}: {l.label}</li>
					{/each}
				</ul>
			{/if}
		{:else}
			<div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-muted">
				<span class="legend"><i class="sw person" />Person</span>
				<span class="legend"><i class="sw system" />System in scope</span>
				{#if level === 'l2'}<span class="legend"><i class="sw container" />Container</span>{/if}
				<span class="legend"><i class="sw external" />Outside system</span>
				<span class="legend"><i class="sw mine" />My work</span>
				<span class="legend"><i class="ln" />Request</span>
				<span class="legend"><i class="ln dashed" />Data flow</span>
				{#if view.edges.some((e) => e.flow === 'ai')}<span class="legend"
						><i class="ln ai" />AI call</span
					>{/if}
			</div>
		{/if}
	</div>
</div>

<style>
	.tab {
		border-radius: 9999px;
		padding: 6px 14px;
		font-size: 13px;
		font-weight: 700;
		color: #1b4a74;
		min-height: 36px;
	}
	.tab.on {
		background: #1b4a74;
		color: #fff;
	}
	.tab:focus-visible {
		outline: 2px solid #2e7d69;
		outline-offset: 2px;
	}

	.boundary {
		fill: rgba(118, 178, 159, 0.08);
		stroke: #1b4a74;
		stroke-width: 1.5;
		stroke-dasharray: 7 5;
	}
	.boundary-label {
		font: 800 13px 'Nunito', ui-rounded, system-ui, sans-serif;
		fill: #1b4a74;
		letter-spacing: 0.02em;
	}

	.edge line {
		stroke: #3d5468;
		stroke-width: 1.5;
		fill: none;
	}
	.edge.data line {
		stroke: #5e6e7c;
		stroke-dasharray: 6 5;
	}
	.edge.ai line {
		stroke: #2e7d69;
		stroke-width: 3;
	}
	.edge text {
		font: 600 11.5px 'Montserrat', system-ui, sans-serif;
		fill: #3d5468;
		paint-order: stroke;
		stroke: #fff;
		stroke-width: 5px;
		stroke-linejoin: round;
	}
	.edge,
	.node {
		transition: opacity 0.2s ease;
	}
	.dim {
		opacity: 0.22;
	}

	.node {
		cursor: pointer;
		outline: none;
	}
	.node > rect {
		fill: #fff;
		stroke: #1b4a74;
		stroke-width: 1.5;
		filter: drop-shadow(3px 3px 0 rgba(27, 74, 116, 0.16));
		transition: transform 0.2s ease;
	}
	.node.person > rect {
		fill: #f2e4d0;
	}
	.node.system > rect {
		fill: #1b4a74;
	}
	.node.external > rect {
		fill: #fbf6ee;
		stroke: #8d9aa6;
		stroke-dasharray: 5 4;
	}
	.node.mine > rect {
		stroke: #2e7d69;
		stroke-width: 2.5;
		stroke-dasharray: none;
	}
	.node.system.mine > rect {
		stroke: #1b4a74;
	}
	.node:hover > rect,
	.node:focus-visible > rect,
	.node.sel > rect {
		stroke-width: 3;
		filter: drop-shadow(5px 5px 0 rgba(27, 74, 116, 0.22));
	}
	.node:focus-visible > rect {
		stroke: #2e7d69;
	}

	.box-body {
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 3px;
		padding: 8px 12px;
		text-align: center;
		color: #17324d;
	}
	.box-label {
		font: 800 14px/1.15 'Nunito', ui-rounded, system-ui, sans-serif;
	}
	.box-tech {
		font: 500 11px/1.2 'Montserrat', system-ui, sans-serif;
		color: #5e6e7c;
	}
	.box-open {
		margin-top: 2px;
		font: 700 11px 'Montserrat', system-ui, sans-serif;
		color: #76b29f;
	}
	.node.system .box-body,
	.node.system .box-tech {
		color: #fff;
	}
	.node.system .box-tech {
		opacity: 0.8;
	}

	.badge {
		fill: #76b29f;
		stroke: #1b4a74;
		stroke-width: 1.2;
	}
	.badge-text {
		font: 700 10.5px 'Montserrat', system-ui, sans-serif;
		fill: #0f2e4a;
	}

	.card {
		border: 1.5px solid #1b4a74;
		border-radius: 10px;
		background: #fff;
		padding: 10px 12px;
		color: #17324d;
		display: flex;
		flex-direction: column;
	}
	.card.person {
		background: #f2e4d0;
	}
	.card.system {
		background: #1b4a74;
		color: #fff;
	}
	.card.external {
		background: #fbf6ee;
		border-style: dashed;
		border-color: #8d9aa6;
	}
	.card.mine:not(.system) {
		border: 2.5px solid #2e7d69;
	}
	.pill {
		flex: none;
		border-radius: 9999px;
		background: #76b29f;
		color: #0f2e4a;
		padding: 1px 8px;
		font-size: 11px;
		font-weight: 700;
	}

	.legend {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.sw {
		display: inline-block;
		width: 16px;
		height: 12px;
		border-radius: 3px;
		border: 1.5px solid #1b4a74;
		background: #fff;
	}
	.sw.person {
		background: #f2e4d0;
		border-radius: 6px;
	}
	.sw.system {
		background: #1b4a74;
	}
	.sw.external {
		background: #fbf6ee;
		border-style: dashed;
		border-color: #8d9aa6;
	}
	.sw.mine {
		border: 2.5px solid #2e7d69;
	}
	.ln {
		display: inline-block;
		width: 22px;
		border-top: 1.5px solid #3d5468;
	}
	.ln.dashed {
		border-top-style: dashed;
		border-color: #5e6e7c;
	}
	.ln.ai {
		border-top: 3px solid #2e7d69;
	}
</style>
