// C4 diagrams for the case pages. L1 is the system context (people and outside
// systems around the thing), L2 opens the system into its containers.
// Keep client names out of here: no vendor or brand names for unnamed clients.

export type C4Kind = 'person' | 'system' | 'container' | 'store' | 'external';
/** sync: a request or user action. data: events, migrations, background flows. ai: a model call. */
export type C4Flow = 'sync' | 'data' | 'ai';

export interface C4Node {
	id: string;
	label: string;
	kind: C4Kind;
	/** Small line under the label, like the tech or what kind of thing it is */
	tech?: string;
	/** One line on what it does, shown when the box is selected */
	desc: string;
	/** Part of the work I did or led */
	mine?: boolean;
	/** Row in the grid; people default to the top row and outside systems to the bottom */
	row?: number;
	/** Pin the box to a column of the grid, to keep lines from running behind other boxes */
	col?: number;
}

export interface C4Edge {
	from: string;
	to: string;
	label: string;
	flow?: C4Flow;
}

export interface C4View {
	nodes: C4Node[];
	edges: C4Edge[];
}

export interface C4Diagram {
	/** Name of the system in scope, used for the L2 boundary */
	system: string;
	l1: C4View;
	l2: C4View;
}

const person = (id: string, label: string, desc: string, tech = 'Person'): C4Node => ({
	id,
	label,
	kind: 'person',
	tech,
	desc
});

const ext = (id: string, label: string, tech: string, desc: string, mine = false): C4Node => ({
	id,
	label,
	kind: 'external',
	tech,
	desc,
	mine
});

const box = (
	id: string,
	label: string,
	tech: string,
	desc: string,
	opts: { mine?: boolean; row?: number; col?: number; kind?: C4Kind } = {}
): C4Node => ({
	id,
	label,
	kind: opts.kind ?? 'container',
	tech,
	desc,
	mine: opts.mine,
	row: opts.row,
	col: opts.col
});

const fitnessFranchise: C4Diagram = (() => {
	const members = person(
		'members',
		'Members and visitors',
		'Find studios, book classes and buy memberships, in the US and abroad'
	);
	const editors = person(
		'editors',
		'Content editors',
		'Run pages and localized content for every region'
	);
	const analysts = person('analysts', 'Analytics team', 'Read funnel and studio reporting');
	const legacy = ext(
		'legacy',
		'Legacy platforms',
		'Migration source',
		'Two separate sites, US and international, retired after the move'
	);
	const booking = ext(
		'booking',
		'Booking and purchase',
		'In-house system',
		'Class booking and membership checkout'
	);
	const waiver = ext(
		'waiver',
		'Waiver system',
		'In-house system',
		'Waivers members sign before their first class'
	);
	const dwh = ext('dwh', 'Data warehouse', 'Analytics store', 'Event data behind every report');

	return {
		system: 'Studio website',
		l1: {
			nodes: [
				members,
				editors,
				analysts,
				{
					id: 'site',
					label: 'Studio website',
					kind: 'system',
					tech: 'System in scope',
					desc: 'One site for the whole studio network, US and international. I led the team that built it.',
					mine: true
				},
				legacy,
				booking,
				waiver,
				dwh
			],
			edges: [
				{ from: 'members', to: 'site', label: 'Browse, book, buy' },
				{ from: 'editors', to: 'site', label: 'Publish content' },
				{ from: 'analysts', to: 'dwh', label: 'Query reports' },
				{ from: 'legacy', to: 'site', label: 'Migrated', flow: 'data' },
				{ from: 'site', to: 'booking', label: 'Book and buy' },
				{ from: 'site', to: 'waiver', label: 'Waivers' },
				{ from: 'site', to: 'dwh', label: 'Streams events', flow: 'data' }
			]
		},
		l2: {
			nodes: [
				editors,
				members,
				box(
					'webflow',
					'Webflow CMS',
					'Webflow, Localization',
					'One content model that serves every region',
					{
						mine: true,
						row: 1
					}
				),
				box(
					'react',
					'Site components',
					'React, TypeScript',
					'Shared components both regions render from',
					{
						mine: true,
						row: 1
					}
				),
				box(
					'tracking',
					'Event tracking',
					'Snowplow on AWS',
					'Tracking plan, instrumentation and the collector pipeline',
					{ mine: true, row: 1 }
				),
				box(
					'migration',
					'Migration jobs',
					'Node.js, TypeScript',
					'Moved and normalized content and data from both platforms',
					{ mine: true, row: 2 }
				),
				box(
					'services',
					'Integration services',
					'Node.js on ECS and Lambda',
					'Connect the site to booking, purchase and waivers',
					{ row: 2 }
				),
				legacy,
				booking,
				waiver,
				dwh
			],
			edges: [
				{ from: 'members', to: 'react', label: 'Use' },
				{ from: 'editors', to: 'webflow', label: 'Publish' },
				{ from: 'react', to: 'webflow', label: 'Reads content' },
				{ from: 'react', to: 'tracking', label: 'Events', flow: 'data' },
				{ from: 'react', to: 'services', label: 'Calls' },
				{ from: 'legacy', to: 'migration', label: 'Export', flow: 'data' },
				{ from: 'migration', to: 'webflow', label: 'Normalized import', flow: 'data' },
				{ from: 'services', to: 'booking', label: 'Book and buy' },
				{ from: 'services', to: 'waiver', label: 'Waivers' },
				{ from: 'tracking', to: 'dwh', label: 'Loads events', flow: 'data' }
			]
		}
	};
})();

const boutiqueFitness: C4Diagram = (() => {
	const visitors = person('visitors', 'Visitors', 'Explore classes, book and buy packs');
	const editors = person('editors', 'Marketing editors', 'Run the site content');
	const analysts = person('analysts', 'Analytics team', 'Review the funnel and reporting');
	const legacy = ext(
		'legacy',
		'Legacy WordPress',
		'Migration source',
		'The old site, retired after the move'
	);
	const booking = ext(
		'booking',
		'Booking platform',
		'External SaaS',
		'Classes, schedules and packs'
	);
	const stripe = ext('stripe', 'Stripe', 'Payments', 'Takes payments at checkout');
	const dwh = ext('dwh', 'Data warehouse', 'Analytics store', 'Event data behind every report');

	return {
		system: 'Brand website',
		l1: {
			nodes: [
				visitors,
				editors,
				analysts,
				{
					id: 'site',
					label: 'Brand website',
					kind: 'system',
					tech: 'System in scope',
					desc: 'The brand site, moved from WordPress to Webflow. I led the migration and the analytics redesign.',
					mine: true
				},
				legacy,
				booking,
				stripe,
				dwh
			],
			edges: [
				{ from: 'visitors', to: 'site', label: 'Browse, book, buy' },
				{ from: 'editors', to: 'site', label: 'Publish content' },
				{ from: 'analysts', to: 'dwh', label: 'Review reports' },
				{ from: 'legacy', to: 'site', label: 'Migrated', flow: 'data' },
				{ from: 'site', to: 'booking', label: 'Embeds booking' },
				{ from: 'site', to: 'stripe', label: 'Payments' },
				{ from: 'site', to: 'dwh', label: 'Streams events', flow: 'data' }
			]
		},
		l2: {
			nodes: [
				{ ...editors, col: 0 },
				{ ...visitors, col: 1 },
				box('webflow', 'Webflow CMS', 'Webflow', 'Pages and content, moved over from WordPress', {
					mine: true,
					row: 1,
					col: 0
				}),
				box(
					'embed',
					'Booking embed',
					'Next.js in an iframe',
					'Brings the booking platform and checkout inside the site',
					{ row: 1, col: 2 }
				),
				box(
					'ingestion',
					'Analytics ingestion',
					'Event pipeline on AWS',
					'How events are captured, reviewed and loaded for reporting',
					{ mine: true, row: 2, col: 1 }
				),
				box('services', 'API services', 'Node.js on AWS', 'Integrations behind the embed', {
					row: 2,
					col: 2
				}),
				{ ...legacy, col: 0 },
				{ ...dwh, col: 1 },
				{ ...booking, col: 2 },
				{ ...stripe, col: 3 }
			],
			edges: [
				{ from: 'visitors', to: 'webflow', label: 'Browse' },
				{ from: 'editors', to: 'webflow', label: 'Publish' },
				{ from: 'webflow', to: 'embed', label: 'Hosts in an iframe' },
				{ from: 'embed', to: 'services', label: 'Calls' },
				{ from: 'webflow', to: 'ingestion', label: 'Events', flow: 'data' },
				{ from: 'embed', to: 'ingestion', label: 'Events', flow: 'data' },
				{ from: 'legacy', to: 'webflow', label: 'Migrated', flow: 'data' },
				{ from: 'services', to: 'booking', label: 'Classes and packs' },
				{ from: 'embed', to: 'stripe', label: 'Payments' },
				{ from: 'ingestion', to: 'dwh', label: 'Loads events', flow: 'data' }
			]
		}
	};
})();

const gymFranchise: C4Diagram = (() => {
	const visitors = person('visitors', 'Visitors', 'Find a gym near them and join');
	const editors = person('editors', 'Brand editors', 'Run the site content');
	const sister = person(
		'sister',
		'Sister brand engineers',
		'A partner engineering team building on the same components',
		'Partner team'
	);
	const legacy = ext(
		'legacy',
		'Legacy WordPress',
		'Migration source',
		'The old site, retired after the move'
	);
	const membership = ext(
		'membership',
		'Locator and membership',
		'External platform',
		'Gym locations and membership signup'
	);
	const dwh = ext('dwh', 'Data warehouse', 'Analytics store', 'Event data behind every report');

	return {
		system: 'Brand website',
		l1: {
			nodes: [
				visitors,
				editors,
				sister,
				{
					id: 'site',
					label: 'Brand website',
					kind: 'system',
					tech: 'System in scope',
					desc: 'The brand site, moved from WordPress to Webflow. I led the migration.',
					mine: true
				},
				{
					id: 'library',
					label: 'Shared component library',
					kind: 'system',
					tech: 'Shared by two brands',
					desc: 'React components both brands build on, so there is one frontend standard',
					mine: true
				},
				legacy,
				membership,
				dwh
			],
			edges: [
				{ from: 'visitors', to: 'site', label: 'Find a gym, join' },
				{ from: 'editors', to: 'site', label: 'Publish content' },
				{ from: 'sister', to: 'library', label: 'Build on it' },
				{ from: 'site', to: 'library', label: 'Uses' },
				{ from: 'legacy', to: 'site', label: 'Migrated', flow: 'data' },
				{ from: 'site', to: 'membership', label: 'Embeds locator and signup' },
				{ from: 'site', to: 'dwh', label: 'Streams events', flow: 'data' }
			]
		},
		l2: {
			nodes: [
				{ ...visitors, col: 0 },
				{ ...editors, col: 1 },
				{ ...sister, col: 2 },
				box('webflow', 'Webflow CMS', 'Webflow', 'Pages and content, moved over from WordPress', {
					mine: true,
					row: 1,
					col: 0
				}),
				box(
					'embed',
					'Locator and signup embed',
					'Next.js in an iframe',
					'Brings the locator and membership signup inside the site',
					{ row: 1, col: 1 }
				),
				box(
					'library',
					'Shared component library',
					'React, TypeScript',
					'Built and shared with the sister brand, one frontend standard for both',
					{ mine: true, row: 1, col: 2 }
				),
				box('services', 'API services', 'Node.js on AWS', 'Integrations behind the embed', {
					row: 2,
					col: 1
				}),
				{ ...legacy, col: 0 },
				{ ...membership, col: 1 }
			],
			edges: [
				{ from: 'visitors', to: 'webflow', label: 'Browse' },
				{ from: 'editors', to: 'webflow', label: 'Publish' },
				{ from: 'sister', to: 'library', label: 'Build on it' },
				{ from: 'webflow', to: 'embed', label: 'Hosts in an iframe' },
				{ from: 'embed', to: 'library', label: 'Uses' },
				{ from: 'embed', to: 'services', label: 'Calls' },
				{ from: 'legacy', to: 'webflow', label: 'Migrated', flow: 'data' },
				{ from: 'services', to: 'membership', label: 'Locations, signup' }
			]
		}
	};
})();

const restaurantChain: C4Diagram = (() => {
	const guests = person('guests', 'Guests', 'Look up menus, locations and the brand story');
	const editors = person('editors', 'Marketing editors', 'Run the site content');
	const legacy = ext(
		'legacy',
		'Legacy site',
		'Migration source',
		'The old site, retired at launch'
	);

	return {
		system: 'Marketing website',
		l1: {
			nodes: [
				guests,
				editors,
				{
					id: 'site',
					label: 'Marketing website',
					kind: 'system',
					tech: 'System in scope',
					desc: 'A marketing site rebuilt on Webflow alongside a full rebrand. I led the migration.',
					mine: true
				},
				legacy
			],
			edges: [
				{ from: 'guests', to: 'site', label: 'Browse' },
				{ from: 'editors', to: 'site', label: 'Publish content' },
				{ from: 'legacy', to: 'site', label: 'Migrated', flow: 'data' }
			]
		},
		l2: {
			nodes: [
				guests,
				editors,
				box('webflow', 'Webflow CMS', 'Webflow', 'Pages and content, moved from the legacy site', {
					mine: true,
					row: 1
				}),
				box(
					'brand',
					'Brand components',
					'Webflow components',
					'The new identity built once: type, color and reusable sections',
					{ mine: true, row: 1 }
				),
				legacy
			],
			edges: [
				{ from: 'guests', to: 'webflow', label: 'Browse' },
				{ from: 'editors', to: 'webflow', label: 'Publish' },
				{ from: 'webflow', to: 'brand', label: 'Built from' },
				{ from: 'legacy', to: 'webflow', label: 'Migrated', flow: 'data' }
			]
		}
	};
})();

const saunaStudio: C4Diagram = (() => {
	const guests = person('guests', 'Guests', 'Find a studio and buy packages');
	const team = person('team', 'Business team', 'Create promos, packages and new studio pages');
	const booking = ext(
		'booking',
		'Booking system',
		'Third-party SaaS',
		'Where guests book their sessions'
	);
	const posthog = ext(
		'posthog',
		'PostHog',
		'Product analytics',
		'How guests move through the site'
	);

	return {
		system: 'Franchise website',
		l1: {
			nodes: [
				guests,
				team,
				{
					id: 'site',
					label: 'Franchise website',
					kind: 'system',
					tech: 'System in scope',
					desc: 'The engineering foundation, built from zero on Webflow CMS. I led the team that built it.',
					mine: true
				},
				booking,
				posthog
			],
			edges: [
				{ from: 'guests', to: 'site', label: 'Browse, buy' },
				{ from: 'team', to: 'site', label: 'Promos, packages, studios' },
				{ from: 'site', to: 'booking', label: 'Sends guests to book' },
				{ from: 'site', to: 'posthog', label: 'Events', flow: 'data' }
			]
		},
		l2: {
			nodes: [
				guests,
				team,
				box(
					'webflow',
					'Webflow CMS',
					'Webflow collections',
					'Studios, promos and packages as content, so the business runs it without engineering',
					{ mine: true, row: 1 }
				),
				box(
					'custom',
					'Custom pages and integrations',
					'Next.js, Node.js on AWS',
					'The pieces that live outside the CMS',
					{ row: 1 }
				),
				booking,
				posthog
			],
			edges: [
				{ from: 'guests', to: 'webflow', label: 'Browse' },
				{ from: 'team', to: 'webflow', label: 'Publish' },
				{ from: 'webflow', to: 'custom', label: 'Uses' },
				{ from: 'webflow', to: 'booking', label: 'Book a session' },
				{ from: 'webflow', to: 'posthog', label: 'Events', flow: 'data' }
			]
		}
	};
})();

const serraform: C4Diagram = (() => {
	const renters = person(
		'renters',
		'Hosts and creators',
		'Rent a live stream slot for their event'
	);
	const viewers = person('viewers', 'Viewers', 'Watch the stream inside Decentraland');
	const wallets = ext('wallets', 'Web3 wallets', 'MetaMask and others', 'Sign every transaction');
	const polygon = ext('polygon', 'Polygon', 'Blockchain', 'Where the rental contracts run');
	const livepeer = ext('livepeer', 'Livepeer', 'Video network', 'Live stream ingest and playback');
	const dcl = ext('dcl', 'Decentraland', 'Metaverse', 'The world the streams play in');

	return {
		system: 'Serraform Streaming',
		l1: {
			nodes: [
				renters,
				viewers,
				{
					id: 'app',
					label: 'Serraform Streaming',
					kind: 'system',
					tech: 'System in scope',
					desc: 'Tools for renting live streams inside Decentraland. I led the small team that shipped it.',
					mine: true
				},
				{
					id: 'azure',
					label: 'Azure',
					kind: 'external',
					tech: 'Cloud',
					desc: 'Hosting for the backend'
				},
				wallets,
				polygon,
				livepeer,
				dcl
			],
			edges: [
				{ from: 'renters', to: 'app', label: 'Rent a stream' },
				{ from: 'viewers', to: 'dcl', label: 'Watch in world' },
				{ from: 'app', to: 'azure', label: 'Runs on' },
				{ from: 'app', to: 'wallets', label: 'Sign transactions' },
				{ from: 'app', to: 'polygon', label: 'Rentals, payments' },
				{ from: 'app', to: 'livepeer', label: 'Streams' },
				{ from: 'app', to: 'dcl', label: 'Screens in world' }
			]
		},
		l2: {
			nodes: [
				{ ...renters, col: 0 },
				{ ...viewers, col: 2 },
				box('webapp', 'Rental app', 'Next.js', 'Browse and rent stream slots', {
					mine: true,
					row: 1,
					col: 0
				}),
				box(
					'signing',
					'Wallet signing',
					'Web3 libraries',
					'Transaction signing across the main wallets',
					{ mine: true, row: 1, col: 1 }
				),
				box('backend', 'Backend services', 'Azure', 'Stream setup and app data', {
					row: 2,
					col: 0
				}),
				box(
					'contracts',
					'Rental contracts',
					'Smart contracts on Polygon',
					'On-chain rentals and payments',
					{ mine: true, row: 2, col: 2 }
				),
				box('scene', 'In-world screen', 'Decentraland scene', 'Plays the rented stream in world', {
					row: 2,
					col: 1
				}),
				{ ...livepeer, col: 0 },
				{ ...dcl, col: 1 },
				{ ...wallets, col: 2 }
			],
			edges: [
				{ from: 'renters', to: 'webapp', label: 'Rent a stream' },
				{ from: 'viewers', to: 'scene', label: 'Watch' },
				{ from: 'webapp', to: 'signing', label: 'Sign' },
				{ from: 'webapp', to: 'backend', label: 'Calls' },
				{ from: 'signing', to: 'wallets', label: 'Approve' },
				{ from: 'signing', to: 'contracts', label: 'Send transactions' },
				{ from: 'backend', to: 'livepeer', label: 'Real-time streams' },
				{ from: 'scene', to: 'livepeer', label: 'Playback' },
				{ from: 'scene', to: 'dcl', label: 'Runs in' }
			]
		}
	};
})();

const lograf: C4Diagram = (() => {
	const shoppers = person('shoppers', 'Shoppers', 'Buy from a store');
	const owners = person('owners', 'Store owners', 'Manage products, orders and agendas');
	const clients = person('clients', 'Appointment clients', 'Book a service');
	const mercadopago = ext('mercadopago', 'MercadoPago', 'Payments', 'Checkout and payment updates');

	return {
		system: 'Lograf platform',
		l1: {
			nodes: [
				shoppers,
				clients,
				owners,
				{
					id: 'platform',
					label: 'Lograf platform',
					kind: 'system',
					tech: 'System in scope',
					desc: 'Online stores and appointment scheduling for small businesses. I founded it and built it.',
					mine: true
				},
				mercadopago
			],
			edges: [
				{ from: 'shoppers', to: 'platform', label: 'Buy' },
				{ from: 'clients', to: 'platform', label: 'Book' },
				{ from: 'owners', to: 'platform', label: 'Manage' },
				{ from: 'platform', to: 'mercadopago', label: 'Checkout' }
			]
		},
		l2: {
			nodes: [
				shoppers,
				clients,
				owners,
				box('storefront', 'Storefronts', 'React on Netlify', 'A responsive store per business', {
					mine: true,
					row: 1
				}),
				box('scheduling', 'Scheduling', 'React on Netlify', 'Appointment booking for services', {
					mine: true,
					row: 1
				}),
				box('admin', 'Lograf Admin', 'React on Netlify', 'Products, orders, agendas and services', {
					mine: true,
					row: 1
				}),
				box('images', 'Image serving', 'AWS S3 and CloudFront', 'Product images, served fast', {
					mine: true,
					row: 2,
					kind: 'store'
				}),
				box(
					'api',
					'Lograf APIs',
					'Node.js on DigitalOcean',
					'Every API behind the stores and the admin',
					{
						mine: true,
						row: 2
					}
				),
				box('db', 'Database', 'MongoDB', 'Stores, products, orders and agendas', {
					mine: true,
					row: 2,
					kind: 'store'
				}),
				mercadopago
			],
			edges: [
				{ from: 'shoppers', to: 'storefront', label: 'Buy' },
				{ from: 'clients', to: 'scheduling', label: 'Book' },
				{ from: 'owners', to: 'admin', label: 'Manage' },
				{ from: 'storefront', to: 'api', label: 'Calls' },
				{ from: 'scheduling', to: 'api', label: 'Calls' },
				{ from: 'admin', to: 'api', label: 'Calls' },
				{ from: 'api', to: 'db', label: 'Reads, writes' },
				{ from: 'storefront', to: 'images', label: 'Loads images' },
				{ from: 'api', to: 'mercadopago', label: 'Checkout, payment updates' }
			]
		}
	};
})();

const alexandria: C4Diagram = (() => {
	const creators = person(
		'creators',
		'Creators and teachers',
		'Upload study material and whole courses'
	);
	const students = person('students', 'Students', 'Buy with their wallet and study');
	const metamask = ext('metamask', 'MetaMask', 'Wallet', 'Signs purchases');
	const polygon = ext('polygon', 'Polygon', 'Blockchain', 'Where purchases and access live');

	return {
		system: 'Alexandria',
		l1: {
			nodes: [
				creators,
				students,
				{
					id: 'app',
					label: 'Alexandria',
					kind: 'system',
					tech: 'System in scope',
					desc: 'Course content stored on chain, so students keep access for good. I built it.',
					mine: true
				},
				metamask,
				polygon
			],
			edges: [
				{ from: 'creators', to: 'app', label: 'Upload' },
				{ from: 'students', to: 'app', label: 'Buy, study' },
				{ from: 'app', to: 'metamask', label: 'Sign' },
				{ from: 'app', to: 'polygon', label: 'Purchases, access' }
			]
		},
		l2: {
			nodes: [
				creators,
				students,
				box('web', 'Web app', 'Next.js on Vercel', 'Upload, browse, buy and study', {
					mine: true,
					row: 1
				}),
				box(
					'contract',
					'Course contract',
					'Smart contract on Polygon',
					'Purchases and permanent access',
					{
						mine: true,
						row: 1
					}
				),
				metamask
			],
			edges: [
				{ from: 'creators', to: 'web', label: 'Upload' },
				{ from: 'students', to: 'web', label: 'Buy, study' },
				{ from: 'web', to: 'metamask', label: 'Sign' },
				{ from: 'web', to: 'contract', label: 'Buy, check access' }
			]
		}
	};
})();

const proposalRag: C4Diagram = (() => {
	const sales = person('sales', 'Sales team', 'Send a brief, get a proposal back');
	const claude = ext('claude', 'Claude', 'On AWS Bedrock', 'Reasoning and writing');
	const pinecone = ext(
		'pinecone',
		'Pinecone',
		'Vector database',
		'Past work, searchable by meaning'
	);
	const archive = ext(
		'archive',
		'Past project archive',
		'Company docs',
		'Proposals and solutions from earlier work'
	);
	const web = ext('web', 'Public web', 'Research', 'What is public about the prospect');

	return {
		system: 'Proposal pipeline',
		l1: {
			nodes: [
				sales,
				{
					id: 'pipeline',
					label: 'Proposal pipeline',
					kind: 'system',
					tech: 'System in scope',
					desc: 'Turns a sales brief into a structured proposal using past work. I built it.',
					mine: true
				},
				claude,
				pinecone,
				archive,
				web
			],
			edges: [
				{ from: 'sales', to: 'pipeline', label: 'Brief in, proposal out' },
				{ from: 'pipeline', to: 'claude', label: 'Reason and write', flow: 'ai' },
				{ from: 'pipeline', to: 'pinecone', label: 'Retrieve' },
				{ from: 'archive', to: 'pipeline', label: 'Indexed', flow: 'data' },
				{ from: 'pipeline', to: 'web', label: 'Research' }
			]
		},
		l2: {
			nodes: [
				{ ...sales, col: 0 },
				box('api', 'Proposal API', 'API', 'Takes the brief, returns the proposal', {
					mine: true,
					row: 1,
					col: 0
				}),
				box(
					'agents',
					'Agent steps',
					'Prompt chain',
					'Research the prospect, explore solutions, write the proposal',
					{ mine: true, row: 1, col: 1 }
				),
				box('validate', 'Output checks', 'Schemas', 'Checks the structure before anything ships', {
					mine: true,
					row: 1,
					col: 2
				}),
				box(
					'retrieval',
					'Retrieval',
					'Search strategy',
					'Finds the past work that fits the brief',
					{
						mine: true,
						row: 2,
						col: 2
					}
				),
				box('ingest', 'Archive ingestion', 'Embeddings', 'Turns past projects into vectors', {
					row: 2,
					col: 3
				}),
				{ ...web, col: 0 },
				{ ...claude, col: 1 },
				{ ...pinecone, col: 2 },
				{ ...archive, col: 3 }
			],
			edges: [
				{ from: 'sales', to: 'api', label: 'Brief' },
				{ from: 'api', to: 'agents', label: 'Runs' },
				{ from: 'agents', to: 'validate', label: 'Draft' },
				{ from: 'agents', to: 'retrieval', label: 'Find past work' },
				{ from: 'agents', to: 'claude', label: 'Reason and write', flow: 'ai' },
				{ from: 'agents', to: 'web', label: 'Research' },
				{ from: 'retrieval', to: 'pinecone', label: 'Query' },
				{ from: 'archive', to: 'ingest', label: 'Read', flow: 'data' },
				{ from: 'ingest', to: 'pinecone', label: 'Index', flow: 'data' }
			]
		}
	};
})();

const agenticWorkflow: C4Diagram = (() => {
	const engineers = person('engineers', 'Engineers', 'Own every decision, review every change');
	const claude = ext('claude', 'Claude', 'AI model', 'Does the legwork');
	const cursor = ext('cursor', 'Cursor', 'Editor', 'Where engineers work with the agent');
	const repos = ext('repos', 'Codebases', 'GitHub', 'Client code the agent works on');

	return {
		system: 'Agentic workflow',
		l1: {
			nodes: [
				engineers,
				{
					id: 'workflow',
					label: 'Agentic workflow',
					kind: 'system',
					tech: 'System in scope',
					desc: 'How my teams work with agents: context first, a spec to approve, guardrails on. I designed it.',
					mine: true
				},
				cursor,
				claude,
				repos
			],
			edges: [
				{ from: 'engineers', to: 'workflow', label: 'Scope, approve, review' },
				{ from: 'engineers', to: 'cursor', label: 'Work in' },
				{ from: 'workflow', to: 'claude', label: 'Agent runs', flow: 'ai' },
				{ from: 'workflow', to: 'repos', label: 'Changes code' }
			]
		},
		l2: {
			nodes: [
				engineers,
				box(
					'docs',
					'Flow docs',
					'Markdown in each repo',
					'Context, expectations and components per user flow',
					{
						mine: true,
						row: 1
					}
				),
				box(
					'context',
					'Context loading',
					'Agent step',
					'Reads the flow docs before touching code',
					{
						mine: true,
						row: 1
					}
				),
				box(
					'spec',
					'Scope and spec',
					'Agent and engineer',
					'The agent asks, writes a spec, the engineer approves',
					{
						mine: true,
						row: 1
					}
				),
				box(
					'exec',
					'Guarded execution',
					'Tests and schemas',
					'Unit and integration tests, schemas and expectation objects keep the agent honest',
					{ mine: true, row: 2 }
				),
				box(
					'handoff',
					'Handoff',
					'Pull request',
					'A clean pull request the engineer reviews and owns',
					{
						mine: true,
						row: 2
					}
				),
				claude,
				repos
			],
			edges: [
				{ from: 'context', to: 'docs', label: 'Reads' },
				{ from: 'context', to: 'spec', label: 'Feeds' },
				{ from: 'engineers', to: 'spec', label: 'Clarify, approve' },
				{ from: 'spec', to: 'exec', label: 'Approved spec' },
				{ from: 'exec', to: 'handoff', label: 'Done' },
				{ from: 'exec', to: 'claude', label: 'Agent runs', flow: 'ai' },
				{ from: 'exec', to: 'repos', label: 'Changes code' }
			]
		}
	};
})();

export const diagrams: Record<string, C4Diagram> = {
	'fitness-franchise': fitnessFranchise,
	'boutique-fitness': boutiqueFitness,
	'gym-franchise': gymFranchise,
	'restaurant-chain': restaurantChain,
	'sauna-studio': saunaStudio,
	serraform,
	'lograf-ecommerce': lograf,
	'lograf-admin': lograf,
	alexandria,
	'proposal-rag': proposalRag,
	'agentic-workflow': agenticWorkflow
};
