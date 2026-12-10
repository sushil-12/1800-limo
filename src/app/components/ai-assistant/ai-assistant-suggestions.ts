/**
 * What the assistant offers each kind of user: the welcome's main action and questions, the admin
 * "/" commands and the teaser bubble. Data only; the component picks the set for the user and page.
 *
 * Every chip's `text` is sent to limoagent as a normal message, so it must be a phrase the agent
 * routes to something it can do (checked against limoagent's matchers: quote, booking, edit booking,
 * registration, profile update, data lookups). Don't add chips for what it can't do: cancelling a
 * booking, a live hand-off to a person, or affiliate sign-up for a visitor who isn't signed in.
 * For those, link to the page that does it (BOOKINGS_PAGES, replyLinks) or show the contact line.
 */

export type UserType =
	| 'guest'
	| 'individual'
	| 'travel_agent'
	| 'sub_travel_agent'
	| 'affiliate_registering'
	| 'affiliate_review'
	| 'affiliate_rejected'
	| 'affiliate'
	| 'affiliate_driver'
	| 'admin'
	| 'other';

/** `send` asks straight away; `prefill` puts `text` in the input for the user to finish. */
export interface SuggestionChip {
	label: string;
	text: string;
	mode: 'send' | 'prefill';
	/** A shorter name for the welcome's Quick Help tiles, when `label` is a whole question. */
	short?: string;
}

/** A chip that opens a page instead of asking the assistant. */
export interface SuggestionLink {
	label: string;
	url: string;
}

/** The welcome's one big button: the thing this user most likely came to do. */
export interface PrimaryAction {
	title: string;
	/** One short line under the title: what happens when they tap it. */
	sub?: string;
	chip: SuggestionChip;
}

/**
 * The welcome for one kind of user: one main action, at most three plain questions, and maybe a
 * footer link. No headings or categories: a new visitor should see where to start at a glance.
 */
export interface RoleSuggestions {
	/** Under the greeting, in plain words. */
	subtitle: string;
	primary: PrimaryAction;
	questions: SuggestionChip[];
	/** One more Quick Help tile after the questions, e.g. "Travel partner" for visitors. */
	partner?: SuggestionChip;
}

export interface PageSuggestion {
	/** Matched against the start of the route; the longest match wins. */
	prefix: string;
	/** Only for these users; every user when left out. */
	userTypes?: UserType[];
	/** Replaces the role's main action on this page. */
	primary?: PrimaryAction;
	/** Asked first on this page, before the role's questions. */
	questions?: SuggestionChip[];
}

export interface AdminCommand {
	cmd: string;
	label: string;
	/** What the command becomes; anything typed after the command is added to the end. */
	text: string;
	mode: 'send' | 'prefill';
}

export interface Teaser {
	prefix: string;
	title: string;
	text: string;
}

/** The affiliate registration steps, as the portal's step pages name them (affiliate/step0..step6). */
export const AFFILIATE_STEPS = [
	'Agreement',
	'Affiliate Settings',
	'Stripe Banking',
	'Insurance Settings',
	'Driver Settings',
	'Vehicle Settings/Rates',
	'Terms & Condition'
];

/** Questions shown under the main action, at most. */
export const MAX_QUESTIONS = 3;

const send = (label: string, text = label): SuggestionChip => ({ label, text, mode: 'send' });
const prefill = (label: string, text: string): SuggestionChip => ({ label, text, mode: 'prefill' });
/** The same chip with a short name for its Quick Help tile. */
const tile = (chip: SuggestionChip, short: string): SuggestionChip => ({ ...chip, short });

/** Answered in the chat itself with One-Way / Round-Trip / Charter badges (LOCAL_ANSWERS). */
export const TRANSFER_QUESTION_TEXT = 'What transfer services do you offer?';

const PRICE_CHIP =send('Get a quote', 'Get me a quote');
/** Without a number the agent lists the user's bookings to pick from (limoagent booking/edit.py). */
const CHANGE_CHIP = send('Edit a booking', 'Edit my booking');
const CANCELLATION_CHIP = tile(send('What is your cancellation policy?'), 'Cancellation policy');

/** Answered in the chat itself with Transportation Provider / Travel Planner badges (LOCAL_ANSWERS). */
export const TRAVEL_PARTNER_QUESTION_TEXT = 'How can I become a travel partner?';
const TRAVEL_PARTNER_CHIP = tile(send(TRAVEL_PARTNER_QUESTION_TEXT), 'Travel partner');

export const ROLE_SUGGESTIONS: Record<UserType, RoleSuggestions> = {
	guest: {
		subtitle: 'Tell me where you\'re going and I\'ll give you a price in seconds.',
		primary: { title: 'Get a Quote', sub: 'Pickup, drop-off and time is all I need', chip: send('Get a quote', 'Get me a quote') },
		questions: [
			tile(send(TRANSFER_QUESTION_TEXT), 'Choose Your Transfer'),
			tile(send('Which vehicles are best for group travel?'), 'Group travel'),
			CANCELLATION_CHIP
		],
		partner: TRAVEL_PARTNER_CHIP
	},
	individual: {
		subtitle: 'I can book a ride, give you a price, or help with a trip you\'ve booked.',
		primary: { title: 'My upcoming rides', sub: 'See the trips you\'ve booked', chip: send('Show my upcoming rides') },
		questions: [tile(send('Book a ride'), 'Book a ride'), CHANGE_CHIP, PRICE_CHIP]
	},
	travel_agent: {
		subtitle: 'I can book rides for your clients and help with trips they\'ve booked.',
		primary: { title: 'Clients\' upcoming trips', sub: 'See the trips your clients have booked', chip: send('Show my clients\' upcoming trips', 'Show upcoming bookings for my clients') },
		questions: [tile(send('Book a ride for my client'), 'Book for a client'), CHANGE_CHIP, PRICE_CHIP]
	},
	sub_travel_agent: {
		subtitle: 'I can book rides for your clients and change their bookings.',
		primary: { title: 'Book for a client', sub: 'Tell me who, where and when', chip: send('Book a ride for my client') },
		questions: [CHANGE_CHIP, PRICE_CHIP]
	},
	affiliate_registering: {
		subtitle: 'I can finish your registration with you, step by step, right here.',
		primary: { title: 'Continue my registration', chip: send('Continue my registration') },
		questions: [tile(send('What are my next steps?'), 'My next steps')]
	},
	affiliate_review: {
		subtitle: 'Your application is with our team. I can tell you where it stands.',
		primary: { title: 'Check my application', sub: 'See where your review stands', chip: send('What is my application status?') },
		questions: []
	},
	affiliate_rejected: {
		subtitle: 'Your application wasn\'t approved yet. I can tell you why and help you fix it.',
		primary: { title: 'See what needs fixing', chip: send('Why was my application rejected?') },
		questions: [send('Continue my registration')]
	},
	affiliate: {
		subtitle: 'I can show your trips and earnings, and keep your insurance up to date.',
		primary: { title: 'Show my upcoming trips', chip: send('Show my upcoming trips') },
		questions: [
			tile(send('Show my earnings this month'), 'My earnings'),
			tile(send('When does my insurance expire?', 'What is my policy expiry?'), 'Insurance expiry'),
			tile(send('Update my insurance policy'), 'Update insurance')
		]
	},
	affiliate_driver: {
		subtitle: 'I can show your trips and answer questions about driving with us.',
		primary: { title: 'Show my upcoming trips', chip: send('Show my upcoming trips') },
		questions: [tile(send('Show my past trip'), 'My past trip')]
	},
	admin: {
		subtitle: 'I can look up bookings, accounts and affiliates. Type / for shortcuts.',
		primary: { title: 'Bookings Requiring Attention', chip: send('Show me bookings requiring attention') },
		questions: [
			tile(send('Show pending affiliate approvals'), 'Affiliate approvals'),
			tile(send('Show pending travel agent approvals'), 'Travel agent approvals'),
			tile(prefill('Show a booking', 'Show a booking'), 'Show booking')
		]
	},
	other: {
		subtitle: 'I can give you a price and answer questions about our rides.',
		primary: { title: 'Get a Quote', sub: 'Pickup, drop-off and time is all I need', chip: send('Get a quote', 'Get me a quote') },
		questions: [CANCELLATION_CHIP]
	}
};

const STEP_PAGES: PageSuggestion[] = AFFILIATE_STEPS.map((label, step) => ({
	prefix: `/affiliate/step${step}`,
	userTypes: ['affiliate_registering', 'affiliate_rejected'],
	// Answered in the chat with a menu (fill the form, one field, a question): ai-step-help.ts.
	questions: [tile(send(`Help me with this step (${label})`, 'Help me with this step'), 'Help with this step')]
}));

export const PAGE_SUGGESTIONS: PageSuggestion[] = [
	...STEP_PAGES,
	{
		prefix: '/driver-faq',
		userTypes: ['guest'],
		primary: { title: 'How do I become a partner?', sub: 'Join with your limo company', chip: send('How do I become a partner?') }
	}
];

/**
 * A question the chat answers by itself, with badges under the answer; each badge asks limoagent.
 * `replyType` marks the answer so its badges come back when the chat is reopened.
 */
export interface LocalAnswer {
	replyType: string;
	reply: string;
	chips: SuggestionChip[];
	/** Badges that open a page instead of asking limoagent (e.g. sign-up, which it can't do for visitors). */
	links?: SuggestionLink[];
	matches: (type: UserType, text: string) => boolean;
}

/**
 * "Show me bookings requiring attention" (admin). Pending ones are upcoming (they still need
 * confirming); rejected and finalized ones are all of them, newest pickup first.
 */
export const ATTENTION_CHIPS: SuggestionChip[] = [
	send('Pending', 'Show upcoming pending bookings'),
	send('Rejected', 'Show the rejected bookings'),
	send('Finalized', 'Show the finalized bookings')
];
const ATTENTION_QUESTION = /\bbookings?\b.*\b(?:requir\w*|need\w*|want\w*)\s+(?:your\s+|my\s+)?attention\b/i;

/**
 * "What transfer services do you offer?". Each badge starts a quote with the trip type already
 * set: limoagent reads "one-way", "round-trip" and "charter" from the message (booking/parse.py).
 */
/** "How can I become a travel partner?" (visitors): sign-up happens on the website, not in the chat. */
const TRAVEL_PARTNER_QUESTION = /\btravel\s+partners?\b|\bpartner(?:ship)?\s+with\s+(?:you|us|1800\s*limo)\b/i;

const TRANSFER_QUESTION = /\b(?:transfer|trip|ride|service)\s+(?:services?|options?|types?)\b|\b(?:types?|kinds?)\s+of\s+(?:transfers?|trips?|rides?)\b/i;

export const LOCAL_ANSWERS: LocalAnswer[] = [
	{
		replyType: 'attention',
		reply: 'Which bookings do you want to see?',
		chips: ATTENTION_CHIPS,
		matches: (type, text) => type === 'admin' && ATTENTION_QUESTION.test(text)
	},
	{
		replyType: 'transfer_services',
		reply: 'We offer different transfer options to suit your travel needs:\n\n'
			+ '- **One-Way:** Pickup to destination.\n'
			+ '- **Round-Trip:** Outward and return journey.\n'
			+ '- **Charter:** Vehicle booking on hourly basis.',
		chips: [
			send('One-Way', 'Get me a quote for a one-way trip'),
			send('Round-Trip', 'Get me a quote for a round-trip'),
			send('Charter', 'Get me a quote for an hourly charter')
		],
		matches: (_type, text) => TRANSFER_QUESTION.test(text)
	},
	{
		replyType: 'travel_partner',
		reply: 'You can join us as a **Transportation Provider** or a **Travel Planner**. We\'d love to partner with you! '
			+ 'Which type of partnership are you interested in?',
		chips: [],
		links: [
			{ label: 'Transportation Provider', url: '/login/driver' },
			{ label: 'Travel Planner', url: '/login/travel_agent' }
		],
		matches: (type, text) => type === 'guest' && TRAVEL_PARTNER_QUESTION.test(text)
	}
];

export function localAnswerFor(type: UserType, text: string): LocalAnswer | undefined {
	return LOCAL_ANSWERS.find(answer => answer.matches(type, text));
}

/** Admin shortcuts: typing "/" in the input lists them. */
export const ADMIN_COMMANDS: AdminCommand[] = [
	{ cmd: '/approvals', label: 'Pending affiliate approvals', text: 'Show pending affiliate approvals', mode: 'send' },
	{ cmd: '/booking', label: 'Find a booking by number', text: 'Show booking ', mode: 'prefill' },
	{ cmd: '/customer', label: 'Find an account by phone', text: 'Find an account with phone ', mode: 'prefill' },
	{ cmd: '/needswork', label: 'Bookings that need work', text: 'Which bookings need work?', mode: 'send' },
	{ cmd: '/upcoming', label: 'Upcoming bookings', text: 'Show upcoming bookings', mode: 'send' },
	{ cmd: '/near', label: 'Affiliates near a place', text: 'Show affiliates near ', mode: 'prefill' },
	{ cmd: '/book', label: 'Book a ride for a customer', text: 'Book a ride for a customer', mode: 'send' }
];

/** The teaser bubble for visitors who aren't signed in; the longest matching prefix wins. */
export const TEASERS: Teaser[] = [
	{ prefix: '', title: 'Need a ride?', text: 'Tell me where you\'re going and I\'ll give you a price in seconds.' },
	{ prefix: '/quotebot', title: 'Need a price?', text: 'Tell me your trip and I\'ll quote it in seconds.' },
	{ prefix: '/driver-faq', title: 'Own a limo company?', text: 'Ask me how to join as a partner.' }
];

/** The entry of `items` whose prefix is the longest match for `url` ("" matches every page). */
export function longestPrefix<T extends { prefix: string }>(items: T[], url: string): T | undefined {
	const path = url.split(/[?#]/)[0];
	return items
		.filter(item => !item.prefix || path === item.prefix || path.startsWith(`${item.prefix}/`))
		.sort((a, b) => b.prefix.length - a.prefix.length)[0];
}

/** How to reach a person: what limoagent's support answers give (chat_service.CONTACT_LINE). */
export const CONTACT = {
	phone: '+1-708-205-6607',
	tel: 'tel:+17082056607',
	email: 'info@1800limo.com'
};

/** A reply with the contact details in it: they become Call / Email buttons. */
export const CONTACT_PATTERN = /info@1800limo\.com|708[-.\s]?205[-.\s]?6607|800[-.\s]?546[-.\s]?6266|800[-.\s]?5466[-.\s]?266/i;

/** Each user's bookings page, where bookings are also changed and cancelled. */
export const BOOKINGS_PAGES: Partial<Record<UserType, SuggestionLink>> = {
	individual: { label: 'My bookings', url: '/individual/bookings' },
	travel_agent: { label: 'My bookings', url: '/travel_agent/bookings' },
	sub_travel_agent: { label: 'My bookings', url: '/sub_travel_agent/bookings' },
	admin: { label: 'Bookings', url: '/admin/daily-bookings-admin' },
	affiliate: { label: 'My bookings', url: '/affiliate/my-bookings' },
	affiliate_driver: { label: 'My bookings', url: '/affiliate_driver/my-bookings' }
};

/** Where each user books a ride on the website. */
export const NEW_BOOKING_PAGES: Partial<Record<UserType, string>> = {
	guest: '/quotebot',
	individual: '/individual/create-new-booking-v2',
	travel_agent: '/travel_agent/create-new-booking-v2',
	sub_travel_agent: '/sub_travel_agent/create-new-booking',
	admin: '/admin/new-booking-v2',
	affiliate: '/affiliate/create-new-booking-v2',
	affiliate_driver: '/affiliate_driver/create-new-booking-v2'
};

/** Users who can change bookings from the chat (limoagent booking/api.py BOOKING_MODES). */
export const EDIT_TYPES: UserType[] = ['individual', 'travel_agent', 'sub_travel_agent', 'admin'];
/** Users who can look up their records from the chat (limoagent data/policy.py DATA_ROLES). */
const LOOKUP_TYPES: UserType[] = ['individual', 'travel_agent', 'admin', 'affiliate', 'affiliate_driver'];

/** Questions about the booking a page shows (pages opened with `?bookingId=`: editor, details, invoice). */
export function bookingQuestions(type: UserType, id: string): SuggestionChip[] {
	const chips: SuggestionChip[] = [];
	if (EDIT_TYPES.includes(type)) chips.push(send(`Change booking #${id}`, `Edit booking ${id}`));
	if (LOOKUP_TYPES.includes(type)) {
		chips.push(send(`Status of #${id}`, `What is the status of booking ${id}?`));
		chips.push(send(`Who is driving #${id}?`, `Who is the driver of booking ${id}?`));
	}
	if (type === 'admin') chips.push(send(`Payout for #${id}`, `What is the affiliate payout for booking ${id}?`));
	if (type === 'affiliate') chips.push(send(`My payout for #${id}`, `What is my payout for booking ${id}?`));
	return chips;
}

/** Why limoagent couldn't do what was asked, from its fixed replies (prompts.py, booking/chat.py). */
export type Refusal = 'off_topic' | 'sign_in' | 'change_elsewhere' | 'book_elsewhere';

const REFUSALS: [RegExp, Refusal][] = [
	[/^Sorry, I can only help with 1800Limo questions/i, 'off_topic'],
	[/^Please sign in to (?:book a ride|edit a booking) from the chat/i, 'sign_in'],
	[/^I can[’']t change bookings in this chat|^Bookings can[’']t be changed from the chat|^Changing a booking from the chat isn[’']t available/i, 'change_elsewhere'],
	[/^Rides can[’']t be booked from the chat|^Booking from the chat isn[’']t available/i, 'book_elsewhere']
];

export function refusalOf(replyType: string | undefined, reply: string): Refusal | null {
	const text = reply.trim();
	const found = REFUSALS.find(([pattern]) => pattern.test(text));
	if (found) return found[1];
	return replyType === 'off_topic' ? 'off_topic' : null;
}

/** "cancel my ride", not "what is your cancellation policy?". */
const CANCEL_REQUEST = /\bcancel\w*/i;
const NOT_A_CANCEL_REQUEST = /\bpolic(?:y|ies)\b|\bfees?\b|\bcharges?\b|\brules?\b|\bterms\b/i;

/** Pages that do what the chat can't: after a refusal, or when the user asked to cancel a booking. */
export function replyLinks(type: UserType, refusal: Refusal | null, userText: string): SuggestionLink[] {
	const bookings = BOOKINGS_PAGES[type];
	if (refusal === 'sign_in') return type === 'guest' ? [{ label: 'Sign in', url: '/login' }] : [];
	if (refusal === 'change_elsewhere') return bookings ? [{ label: `Open ${bookings.label}`, url: bookings.url }] : [];
	if (refusal === 'book_elsewhere') {
		const page = NEW_BOOKING_PAGES[type];
		return page ? [{ label: 'Book on the website', url: page }] : [];
	}
	if (CANCEL_REQUEST.test(userText) && !NOT_A_CANCEL_REQUEST.test(userText)) {
		if (type === 'guest') return [{ label: 'Sign in to manage your bookings', url: '/login' }];
		if (bookings) return [{ label: `Cancel in ${bookings.label}`, url: bookings.url }];
	}
	return [];
}
