/**
 * What the assistant offers each kind of user: the welcome's sections, the pinned card, the admin
 * "/" commands and the teaser bubble. Data only; the component picks the set for the user and page.
 *
 * Every chip's `text` is sent to limoagent as a normal message, so it must be a phrase the agent
 * routes to something it can do (checked against limoagent's matchers: quote, booking, edit booking,
 * registration, profile update, data lookups). Don't add chips for what it can't do: cancelling a
 * booking, a live hand-off to a person, or affiliate sign-up for a visitor who isn't signed in.
 * For those, link to the page that does it (BOOKINGS_PAGES, replyLinks) or show the contact buttons.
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
}

/** A chip that opens a page instead of asking the assistant. */
export interface SuggestionLink {
	label: string;
	url: string;
}

export interface SuggestionSection {
	icon: string;
	title: string;
	chips: SuggestionChip[];
	link?: SuggestionLink;
	/** Show the Call / Email buttons (a person, not the assistant). */
	contact?: boolean;
}

export interface PinnedSuggestion {
	title: string;
	chip: SuggestionChip;
}

export interface RoleSuggestions {
	/** Under the greeting: what the assistant can do for this user. */
	subtitle: string;
	sections: SuggestionSection[];
	pinned?: PinnedSuggestion;
}

export interface PageSuggestion {
	/** Matched against the start of the route; the longest match wins. */
	prefix: string;
	/** Only for these users; every user when left out. */
	userTypes?: UserType[];
	/** Role sections (by title) to move to the top on this page. */
	promote?: string[];
	section?: SuggestionSection;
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

const send = (label: string, text = label): SuggestionChip => ({ label, text, mode: 'send' });
const prefill = (label: string, text: string): SuggestionChip => ({ label, text, mode: 'prefill' });

const QUOTE_CHIP = send('Get me a quote');
const QUOTE_TRIP_CHIP = prefill('Quote a trip: from … to …', 'Quote from ');
const BOOK_CHIP = send('Book a ride');
const BOOK_TRIP_CHIP = prefill('Book a ride from … to …', 'Book a ride from ');
const EDIT_CHIP = prefill('Change a booking', 'Edit booking ');
const CANCELLATION_CHIP = send('What is your cancellation policy?');

/** Reaching a person: the assistant has no live hand-off, so these call or email the team directly. */
const SUPPORT_SECTION: SuggestionSection = { icon: '💬', title: 'Talk to a person', chips: [], contact: true };

const HELP_SECTION: SuggestionSection = {
	icon: '💬',
	title: 'Questions & support',
	chips: [CANCELLATION_CHIP],
	contact: true
};

const PARTNER_SECTION: SuggestionSection = {
	icon: '🤝',
	title: 'Own a limo company?',
	chips: [send('How do I become a partner?')],
	link: { label: 'Sign up as a partner', url: '/login/driver' }
};

const REGISTRATION_SUBTITLE = 'I can finish your registration with you, step by step, right here in the chat.';

export const ROLE_SUGGESTIONS: Record<UserType, RoleSuggestions> = {
	guest: {
		subtitle: 'I can quote a trip in seconds and answer questions about our rides.',
		sections: [
			{ icon: '💲', title: 'Prices & quotes', chips: [QUOTE_CHIP, QUOTE_TRIP_CHIP] },
			{
				icon: '🚘',
				title: 'Vehicles & services',
				chips: [send('What vehicle is best for a group of 12?'), send('Do you do airport transfers?')]
			},
			HELP_SECTION,
			PARTNER_SECTION
		]
	},
	individual: {
		subtitle: 'I can book a ride, quote a trip, and find or change your bookings.',
		sections: [
			{ icon: '🚘', title: 'Book a ride', chips: [BOOK_CHIP, BOOK_TRIP_CHIP, QUOTE_CHIP] },
			{ icon: '🗓️', title: 'My rides', chips: [send('Show my upcoming rides'), send('Show my past rides'), EDIT_CHIP] },
			HELP_SECTION
		]
	},
	travel_agent: {
		subtitle: 'I can book rides for your clients, quote trips, and find or change their bookings.',
		sections: [
			{
				icon: '🚘',
				title: 'Book for a client',
				chips: [send('Book a ride for my client'), prefill('Book a client ride from … to …', 'Book a ride for my client from '), QUOTE_CHIP]
			},
			{ icon: '🗓️', title: 'Client trips', chips: [send('Show upcoming bookings for my clients'), EDIT_CHIP] },
			HELP_SECTION
		]
	},
	sub_travel_agent: {
		subtitle: 'I can book rides for your clients, quote trips and change bookings.',
		sections: [
			{ icon: '🚘', title: 'Book for a client', chips: [send('Book a ride for my client'), QUOTE_CHIP] },
			{ icon: '✏️', title: 'Change a booking', chips: [EDIT_CHIP] },
			HELP_SECTION
		]
	},
	affiliate_registering: {
		subtitle: REGISTRATION_SUBTITLE,
		pinned: { title: 'Continue registration with AI', chip: send('Continue my registration') },
		sections: [
			{ icon: '📋', title: 'Registration', chips: [send('What are my next steps?')] },
			SUPPORT_SECTION
		]
	},
	affiliate_review: {
		subtitle: 'Your registration is with our team for review. I can tell you where it stands.',
		pinned: { title: 'Check my application status', chip: send('What is my application status?') },
		sections: [SUPPORT_SECTION]
	},
	affiliate_rejected: {
		subtitle: 'I can tell you why your application wasn\'t approved and help you fix it.',
		pinned: { title: 'Why was my application rejected?', chip: send('Why was my application rejected?') },
		sections: [
			{ icon: '📋', title: 'Registration', chips: [send('Continue my registration')] },
			SUPPORT_SECTION
		]
	},
	affiliate: {
		subtitle: 'I can show your trips and earnings, and view or update your insurance policy.',
		sections: [
			{
				icon: '🛡️',
				title: 'Insurance & policy',
				chips: [
					send('What is my policy expiry?'),
					prefill('Update my policy expiry date', 'Update my policy expiry date to '),
					send('Update my insurance policy')
				]
			},
			{ icon: '🗓️', title: 'Trips & earnings', chips: [send('Show my upcoming trips'), send('Show my earnings this month')] },
			SUPPORT_SECTION
		]
	},
	affiliate_driver: {
		subtitle: 'I can show your trips and answer questions about driving with us.',
		sections: [
			{ icon: '🗓️', title: 'My trips', chips: [send('Show my upcoming trips'), send('Show my last trip')] },
			SUPPORT_SECTION
		]
	},
	admin: {
		subtitle: 'I can look up bookings, accounts and affiliates, and book rides for customers. Type / for shortcuts.',
		sections: [
			{ icon: '⏱️', title: 'Approvals', chips: [send('Show pending affiliate approvals')] },
			{
				icon: '🔎',
				title: 'Look up',
				chips: [prefill('Find a booking', 'Show booking '), prefill('Find an account by phone', 'Find an account with phone ')]
			},
			{
				icon: '🧭',
				title: 'Operations',
				chips: [
					send('Which bookings need work?'),
					send('Show upcoming bookings'),
					prefill('Affiliates near a place', 'Show affiliates near ')
				]
			},
			{ icon: '🚘', title: 'Book for a customer', chips: [send('Book a ride for a customer')] }
		]
	},
	other: {
		subtitle: 'I can quote a trip and answer questions about our rides.',
		sections: [{ icon: '💲', title: 'Prices & quotes', chips: [QUOTE_CHIP, QUOTE_TRIP_CHIP] }, HELP_SECTION]
	}
};

const STEP_PAGES: PageSuggestion[] = AFFILIATE_STEPS.map((label, step) => ({
	prefix: `/affiliate/step${step}`,
	userTypes: ['affiliate_registering', 'affiliate_rejected'],
	section: {
		icon: '📍',
		title: `This step: ${label}`,
		chips: [send(`Help me with the ${label.toLowerCase()} step of my registration`)]
	}
}));

export const PAGE_SUGGESTIONS: PageSuggestion[] = [
	...STEP_PAGES,
	{ prefix: '/quotebot', promote: ['Prices & quotes', 'Book a ride', 'Book for a client'] },
	{ prefix: '/driver-faq', userTypes: ['guest'], promote: [PARTNER_SECTION.title] }
];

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
	{ prefix: '', title: 'Hi! I\'m your AI assistant ✨', text: 'Get an instant quote or ask me anything.' },
	{ prefix: '/quotebot', title: 'Need a price? ✨', text: 'Tell me your trip and I\'ll quote it in seconds.' },
	{ prefix: '/driver-faq', title: 'Own a limo company? ✨', text: 'Ask me how to join as a partner.' }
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
	phone: '1-800-546-6266',
	tel: 'tel:+18005466266',
	email: 'info@1800limo.com'
};

/** A reply with the contact details in it: they become Call / Email buttons. */
export const CONTACT_PATTERN = /info@1800limo\.com|800[-.\s]?546[-.\s]?6266|800[-.\s]?5466[-.\s]?266/i;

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
export function bookingSection(type: UserType, id: string): SuggestionSection | null {
	const chips: SuggestionChip[] = [];
	if (EDIT_TYPES.includes(type)) chips.push(send('Change this booking', `Edit booking ${id}`));
	if (LOOKUP_TYPES.includes(type)) {
		chips.push(send('What is its status?', `What is the status of booking ${id}?`));
		chips.push(send('Who is the driver?', `Who is the driver of booking ${id}?`));
	}
	if (type === 'admin') chips.push(send('Affiliate payout', `What is the affiliate payout for booking ${id}?`));
	if (type === 'affiliate') chips.push(send('My payout', `What is my payout for booking ${id}?`));
	return chips.length ? { icon: '🧾', title: `This booking · #${id}`, chips } : null;
}

/** Why limoagent couldn't do what was asked, from its fixed replies (prompts.py, booking/chat.py). */
export type Refusal = 'off_topic' | 'sign_in' | 'change_elsewhere' | 'book_elsewhere';

const REFUSALS: [RegExp, Refusal][] = [
	[/^Sorry, I can only help with 1800Limo questions/i, 'off_topic'],
	[/^Please sign in to (?:book a ride|change a booking) from the chat/i, 'sign_in'],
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

/** The input's placeholder rotates through these: examples of what to ask (all routed like the chips). */
export const INPUT_HINTS: Record<UserType, string[]> = {
	guest: [
		'Ask me anything...',
		'Try: Quote O\'Hare to downtown Chicago, tomorrow 6pm',
		'Try: Do you do airport transfers?',
		'Try: What vehicle is best for a group of 12?'
	],
	individual: [
		'Ask me anything...',
		'Try: Book a ride from O\'Hare to Midway tomorrow at 9am',
		'Try: Show my upcoming rides',
		'Try: Get me a quote'
	],
	travel_agent: ['Ask me anything...', 'Try: Book a ride for my client', 'Try: Show upcoming bookings for my clients'],
	sub_travel_agent: ['Ask me anything...', 'Try: Book a ride for my client', 'Try: Get me a quote'],
	affiliate_registering: ['Ask me anything...', 'Try: Continue my registration', 'Try: What are my next steps?'],
	affiliate_review: ['Ask me anything...', 'Try: What is my application status?'],
	affiliate_rejected: ['Ask me anything...', 'Try: Why was my application rejected?'],
	affiliate: [
		'Ask me anything...',
		'Try: What is my policy expiry?',
		'Try: Show my upcoming trips',
		'Try: Show my earnings this month'
	],
	affiliate_driver: ['Ask me anything...', 'Try: Show my upcoming trips'],
	admin: [
		'Ask me anything, or type / for shortcuts',
		'Try: Show pending affiliate approvals',
		'Try: Which bookings need work?',
		'Try: Show affiliates near O\'Hare'
	],
	other: ['Ask me anything...', 'Try: Get me a quote']
};
