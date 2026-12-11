/**
 * "Help me with this step": the menu the assistant shows from a registration step's AI Assistance
 * button (affiliate step0..step6), and the turns that follow it. Everything here is answered in the
 * chat itself, except "Help me fill out the form", which starts limoagent's registration flow for
 * the step, and free questions typed after "I have a question about registration".
 *
 * Each local answer carries `replyType` "step_<kind>:<step>", so its buttons come back when the
 * chat is reopened and later answers know which step the user was on.
 */
import { bankRules } from '../affiliate/step2/bank-country-rules';
import { AFFILIATE_STEPS, SuggestionChip } from './ai-assistant-suggestions';

export const STEP_HELP_QUESTION = 'Help me with this step';

const BANKING_STEP = 2;
/** The steps with a form to fill in; 0 and 6 only have a button to accept. */
const FORM_STEPS = [1, 2, 3, 4, 5];
const OPTION_FILL = 'Help me fill out the form';
const OPTION_FIELD = 'Help me with a particular field';
const OPTION_QUESTION = 'I have a question about registration';
const OPTION_UPDATE = 'Fill in or change it here';
const OPTIONS = [OPTION_FILL, OPTION_FIELD, OPTION_QUESTION];

interface StepField {
	name: string;
	/** What to enter, and how; a sentence or two. */
	help: string;
	/**
	 * Finds the field on the step's page, for fields that come and go with answers not saved yet
	 * (step 1's business cards, step 2's bank country). While the page is open, this decides.
	 */
	on?: string;
	/** Affiliate types whose form doesn't have the field / the only ones whose form does. */
	notFor?: AffiliateType[];
	onlyFor?: AffiliateType[];
	/**
	 * The limoagent questions (registration_flow.py `Question.label`) that fill this field in. With them
	 * picking the field asks for it right away: the chat shows the saved value and its options, then saves.
	 */
	ask?: string[];
}

/** users.affiliate_type, as step 1 saves it. "gig_operator" is the Rideshare driver card. */
type AffiliateType = 'gig_operator' | 'black_limo_operator' | 'taxi_operator' | 'fleet_operator';

const control = (name: string) => `[formcontrolname="${name}"]`;
const marked = (name: string) => `[data-help-field="${name}"]`;

/** The fields of each step's form, as its page labels them (index = step number). */
const STEP_FIELDS: StepField[][] = [
	// 0 · Agreement
	[
		{ name: 'I AGREE checkbox', help: 'Tick it to accept the affiliate agreement. Read the page above it first: it explains how the 1-800-LIMO network works.' },
		{ name: 'AGREE button', help: 'Saves your agreement and opens step 1 (Affiliate Settings). Tick the **I AGREE** box first, or it won\'t go through.' }
	],
	// 1 · Affiliate Settings
	[
		// { name: 'Business type', help: 'Pick the card that fits you best (e.g. **I drive my own vehicle** or **I run a transportation company**). It decides which questions follow.', on: '.choice-card' },
		{ name: 'How do you operate?', help: 'Pick **Black car / limo owner-operator** or **Rideshare driver**, whichever is how you work. Rideshare drivers skip the company and dispatch questions.', on: marked('operate'), onlyFor: ['gig_operator', 'black_limo_operator'], ask: ['Operator type'] },
		{ name: 'Owner name', help: 'The legal first and last name of the owner or main admin. Middle name is optional.', on: control('FirstName'), ask: ['Name'] },
		{ name: 'Owner / Admin e-mail', help: 'The email for your login and account messages. Type it twice; both must match. We send a verification link to it.', on: control('Email'), ask: ['Email'] },
		// { name: 'Cell number', help: 'The owner\'s mobile number, with the country code. Used for account and trip alerts.', on: control('CellNumber') },
		{ name: 'Gender', help: 'Choose the owner\'s gender from the list.', on: control('Gender'), ask: ['Gender'] },
		{ name: 'Start Business Years - Pro Driver', help: 'The year you started driving professionally or opened the business.', on: control('FirstYearBusiness'), ask: ['First year in business'] },
		{ name: 'Company name & DBA', help: 'Your registered company name. **Doing Business As** is the trade name customers see, if it differs.', on: control('CompanyName'), notFor: ['gig_operator'], ask: ['Company name', 'DBA'] },
		{ name: 'Business telephone & fax', help: 'Your company\'s main phone number, and its fax number if you have one.', on: control('CompanyCellNumber'), notFor: ['gig_operator'], ask: ['Business telephone', 'Fax'] },
		{ name: 'City/State/Permit/License #', help: 'The operating permit or license number your city or state issued you (e.g. TCP, CPCN or livery permit).', on: control('cpcn_tpc'), notFor: ['gig_operator'], ask: ['City/State/Permit/License #'] },
		{ name: '24 Hr dispatch e-mail & cell', help: 'Where new trip requests go at any hour. Use an inbox and phone someone watches 24/7. Type the email twice.', on: control('dispatchEmail'), notFor: ['gig_operator'], ask: ['24-hour dispatch phone', 'Dispatch email'] },
		{ name: 'Languages', help: 'Tick every language you or your drivers speak with passengers.', on: '#LanguagesSpoken', ask: ['Languages'] },
		{ name: 'Business card photos', help: 'Upload clear photos of the front and back of your business card. Blurry or cropped photos slow approval down.', on: marked('business-card'), notFor: ['gig_operator'], ask: ['Business card (front)', 'Business card (back)'] }
	],
	// 2 · Stripe Banking
	[
		// { name: 'Bank country', help: 'The country your bank account is in. The form then asks only for what Stripe needs there.', on: control('country') },
		{ name: 'Bank name & address', help: 'The name of your bank and the address of your branch.', on: control('BankName') },
		{ name: 'Account holder name', help: 'First and last name exactly as they appear on the bank account.', on: control('AccountHolderFirstName') },
		{ name: 'Account number', help: 'Copy it from a cheque or your online banking, exactly as your bank shows it.', on: control('AccountNumber') },
		{ name: 'Routing number', help: 'The number that identifies your bank, from a cheque or your online banking. In the US it has 9 digits.', on: control('Routing') },
		{ name: 'Account type', help: 'Choose **Personal** or **Business**, whichever the bank account is.', on: control('AccountType') },
		{ name: 'Date of birth', help: 'The account holder\'s date of birth (MM / DD / YY). Stripe uses it to verify identity.', on: control('dobMonth') },
		{ name: 'Currency', help: 'The currency of the bank account; usually your country\'s currency.', on: control('currency') },
		{ name: 'ID number (SSN)', help: 'The personal ID number the label asks for (in the US, your SSN). It goes to Stripe to verify you.', on: control('ssn') },
		{ name: 'EIN / Business ID', help: 'Choose whether you have an EIN or business tax ID. If you do, enter it (a US EIN has 9 digits).', on: marked('ein') },
		{ name: 'Owner ID photos', help: 'Upload clear photos of the ID. The name on it must match the bank account holder\'s first and last name.', on: marked('owner-id') },
		{ name: 'Company address', help: 'Search your business/base address and pick it from the list; then check the state, unit and ZIP code.', on: control('address') },
		{ name: 'Badge city', help: 'Pick the largest city you mainly service from the list. It appears once you choose your business address.', on: control('badge_city_name') },
		{ name: 'Farm-out payment card', help: 'Optional, you can add it later. A card for paying farm-out bookings you send to other affiliates: cardholder name, card number and the 3–4 digit CVV.', on: control('primaryCardNumber') }
	],
	// 3 · Insurance Settings
	[
		{ name: 'Name of Insurance Company', help: 'The insurer that issued your commercial auto policy, as printed on your certificate.', ask: ['Insurance company'] },
		{ name: 'Agency Name', help: 'The agency or broker that sold you the policy. Use the insurer\'s name if you bought it directly.', ask: ['Agent name'] },
		{ name: 'Agency telephone & e-mail', help: 'Your agent\'s phone and email, so the team can confirm your coverage.', ask: ['Agent phone', 'Agent email'] },
		{ name: 'Policy Expire Date', help: 'The expiry date on your certificate of insurance. Pick it from the calendar.', ask: ['Policy expires'] },
		{ name: 'Insurance limits', help: 'Choose the option closest to your liability limit. **$300,000** is the minimum.', ask: ['Insurance limits'] },
		{ name: 'Policy Number', help: 'The policy number exactly as it appears on your certificate.', ask: ['Policy number'] },
		{ name: 'Proof of insurance', help: 'Upload a clear photo or scan of your certificate. Add **1-800-LIMO.COM** as Additionally Insured (the address is on the page).', ask: ['Certificate of insurance'] },
		{ name: 'In-Vehicle Insurance Card', help: 'Optional. Upload a clear photo of the insurance card you keep in the vehicle.', notFor: ['fleet_operator'], ask: ['Insurance card'] }
	],
	// 4 · Driver Settings
	[
		{ name: 'Driver name', help: 'The driver\'s legal first and last name, as on their driver\'s license.', ask: ['Driver name'] },
		{ name: 'Gender & dress', help: 'The driver\'s gender, and what they wear on trips (e.g. suit or business casual).', ask: ['Driver gender', 'Dress'] },
		{ name: 'Years of experience', help: 'How many years the driver has driven professionally.', ask: ['Experience'] },
		{ name: 'Driver cell & e-mail', help: 'The driver\'s own mobile number and email; trip details are sent to them.', ask: ['Driver mobile', 'Driver email'] },
		{ name: 'Languages', help: 'Tick every language the driver speaks with passengers.', ask: ['Languages'] },
		{ name: 'Star rating', help: 'Choose the driver\'s rideshare rating and upload a screenshot of it. It must be **4.5 or higher**.', onlyFor: ['gig_operator'] },
		// { name: 'Certifications', help: 'Tick only what applies (Veteran, DoD clearance, FOID card, child/school bus, background certified, ex-police). You may be asked for proof.' },
		{ name: 'Driver photo & documents', help: 'A clear, professional photo of the driver and their license/documents. Only one driver is needed to finish steps 4 and 5.', ask: ['Driver photo', 'Driver license'] }
	],
	// 5 · Vehicle Settings/Rates
	[
		// { name: 'Vehicle Type', help: 'The category the vehicle fits (e.g. sedan, SUV, van, bus). Rates are set per type.', ask: ['Vehicle type'] },
		{ name: 'Make, model, year & color', help: 'As on the vehicle registration, e.g. Cadillac Escalade 2023, black.', ask: ['Make', 'Model', 'Year', 'Color'] },
		{ name: 'Number of vehicles', help: 'How many identical vehicles of this make and model you have. Rideshare and taxi operators can have 1 vehicle, black car/limo operators 2 in total, transportation companies any number.', ask: ['Number of vehicles'] },
		{ name: 'Seats & luggage', help: 'Passenger seats with seat belts (not counting the driver), and how many suitcases fit.', ask: ['Seats', 'Luggage'] },
		// { name: 'Cancel policies', help: 'How long before pickup a customer can cancel free: one for airport/city/cruise trips, one for hourly charters.' },
		{ name: 'License plate', help: 'The vehicle\'s plate number, as registered.', ask: ['License plate'] },
		{ name: 'Assign Driver', help: 'Pick the driver (from step 4) who usually drives this vehicle.' },
		{ name: 'Service types & amenities', help: 'Tick the services this vehicle offers, and any amenities: chargeable ones get a price, special ones are free extras.', ask: ['Service', 'Amenities'] },
		{ name: 'Vehicle photos', help: 'Clear outside and inside photos in good light. Good photos win more bookings.', ask: ['Outside photo', 'Inside photo', 'Another photo'] },
		{ name: 'Plate photo & permits', help: 'Upload clear photos of the rear license plate and the vehicle\'s permits (window permit, USDOT, MC) that apply to you.', notFor: ['fleet_operator'], ask: ['Rear plate photo', 'Window permit', 'Second window permit', 'USDOT permit', 'MC permit'] },
		{ name: 'Rates', help: 'Your prices for this vehicle, in the rate fields the form shows. Later you can duplicate a vehicle to copy its rates.', ask: ['Hourly rate', 'Per mile', 'Up to miles', 'Per mile after', 'Minimum in-town fare', 'Minimum airport pickup', 'Minimum airport drop-off'] }
	],
	// 6 · Terms & Condition
	[
		{ name: 'Affiliate agreement', help: 'The terms of working with 1-800-LIMO. Read each clause; ask me if one isn\'t clear.' },
		{ name: 'ACCEPT button', help: 'Accepts the terms and sends your registration to our team for review. You\'ll be notified once it\'s approved.' }
	]
];

/**
 * A step's fields (same order as STEP_FIELDS). On Stripe Banking the account, routing and ID fields
 * have the bank country's own names, as on the page: IFSC code and PAN in India, sort code in the UK.
 */
function stepFieldsFor(step: number, country: string): StepField[] {
	if (step !== BANKING_STEP) return STEP_FIELDS[step];
	const rules = bankRules(country);
	const local: Record<string, Partial<StepField>> = {
		'Account number': { name: rules.accountLabel, help: rules.accountHint },
		'Routing number': { name: rules.routingLabel, help: rules.routingHint },
		'ID number (SSN)': { name: rules.idLabel, help: rules.idHint }
	};
	return STEP_FIELDS[step].map(field => ({ ...field, ...local[field.name] }));
}

/** Banking fields the country doesn't have, when the page isn't there to show it. */
function bankFieldHidden(field: StepField, country: string): boolean {
	const rules = bankRules(country);
	return (field.on === control('Routing') && !rules.showRouting)
		|| (field.on === control('ssn') && !rules.showId)
		|| (field.on === marked('ein') && !rules.showEin);
}

/**
 * The bank's country: the one chosen on the Stripe Banking page while it is open (its address
 * section's 2-letter box), else the phone number's, which the page starts with.
 */
export function bankCountry(phoneCountry: string | null | undefined, page: ParentNode | null): string {
	const chosen = page?.querySelector<HTMLInputElement>(`input${control('country')}`)?.value ?? '';
	return (/^[a-z]{2}$/i.test(chosen) ? chosen : phoneCountry || 'US').toUpperCase();
}

/**
 * The names of the fields a step's form has for this affiliate. `page` is the document while that
 * step is on screen: fields with `on` are then listed only if the page shows them. Elsewhere (the
 * chat moved to another page) the saved affiliate type decides; with no type yet, all are listed.
 */
export function visibleStepFields(step: number, affiliateType: string, page: ParentNode | null, country = 'US'): string[] {
	const type = affiliateType as AffiliateType;
	const shown = (field: StepField) => !!field.on && !!page?.querySelector(field.on);
	const fields = stepFieldsFor(step, country);
	const formOnPage = fields.some(shown);
	return fields
		.filter(field => field.on && formOnPage
			? shown(field)
			: !(step === BANKING_STEP && bankFieldHidden(field, country))
				&& !field.notFor?.includes(type) && (!field.onlyFor || !type || field.onlyFor.includes(type)))
		.map(field => field.name);
}

const send = (label: string, text = label): SuggestionChip => ({ label, text, mode: 'send' });

/** The registration step a page shows (/affiliate/step4 → 4), or null. */
export function stepFromUrl(url: string): number | null {
	const match = /^\/affiliate\/step(\d)(?:[/?#]|$)/.exec(url);
	const step = match ? Number(match[1]) : NaN;
	return step >= 0 && step < AFFILIATE_STEPS.length ? step : null;
}

type StepKind = 'help' | 'fields' | 'field' | 'question';

/** "step_fields:4" → { kind: 'fields', step: 4 }, "step_field:5:1" also has the field's index; null for other answers. */
export function parseStepReply(replyType: string | undefined): { kind: StepKind; step: number; field?: number } | null {
	const match = /^step_(help|fields|field|question):(\d)(?::(\d+))?$/.exec(replyType ?? '');
	return match ? { kind: match[1] as StepKind, step: Number(match[2]), field: match[3] ? Number(match[3]) : undefined } : null;
}

/** What to do with a message: answer it here, or send `text` to the assistant showing `display`. */
export type StepHelpTurn =
	/** `question` replaces what they typed, in the chat and in the history sent to the assistant later. */
	| { kind: 'local'; reply: string; replyType: string; focusInput?: boolean; question?: string }
	| { kind: 'send'; text: string; display: string };

/** The menu "How would you like me to help you?" for a step. */
export function stepHelpMenu(step: number): StepHelpTurn & { kind: 'local' } {
	return {
		kind: 'local',
		reply: `How would you like me to help you with **${AFFILIATE_STEPS[step]}**?\nPlease select an option below:`,
		replyType: `step_help:${step}`
	};
}

const normalize = (text: string) => text.trim().toLowerCase().replace(/^\d\.\s*/, '').replace(/[?.!\s]+$/, '');

/**
 * The step-help turn for `text`, or null when it isn't one (it then goes to the assistant as usual).
 * `step` is the step the conversation is about; `lastReplyType` is the latest answer's, so "2"
 * typed under the menu picks its second option. The menu itself is for `pageStep`, the step on screen.
 */
export function stepHelpTurn(
	text: string, step: number | null, lastReplyType?: string, pageStep: number | null = step, country = 'US'
): StepHelpTurn | null {
	let said = normalize(text);
	if (said === normalize(STEP_HELP_QUESTION) && (pageStep ?? step) !== null) return stepHelpMenu((pageStep ?? step)!);
	if (step === null) return null;
	const last = parseStepReply(lastReplyType);
	if (last?.kind === 'help' && /^[1-3]$/.test(said)) said = normalize(OPTIONS[Number(said) - 1]);

	if (said === normalize(OPTION_FILL)) {
		return {
			kind: 'send',
			text: `Help me with the ${AFFILIATE_STEPS[step].toLowerCase()} step of my registration`,
			display: OPTION_FILL
		};
	}
	if (said === normalize(OPTION_FIELD)) {
		return {
			kind: 'local',
			reply: 'Sure! Which field do you need help with? Pick one below, or type your question if it isn\'t listed.',
			replyType: `step_fields:${step}`,
			focusInput: true
		};
	}
	if (said === normalize(OPTION_QUESTION)) {
		return {
			kind: 'local',
			reply: 'Of course! Type your question about registration below and I\'ll answer it.',
			replyType: `step_question:${step}`,
			focusInput: true
		};
	}
	// Under a field's help, what they type is its value: it must reach the form's own save, not the
	// chatbot, which would say "Got it" and save nothing.
	if (last?.kind === 'field' && last.field !== undefined) {
		const value = text.trim();
		const current = stepFieldsFor(last.step, country)[last.field];
		if (current && !stepFieldsFor(last.step, country).some(f => said === normalize(f.name)) && !NOT_A_VALUE.test(value)) {
			if (current.ask) {
				return { kind: 'send', text: `${fillRequest(last.step, current.ask)}: ${value}`, display: value };
			}
			return {
				kind: 'local',
				reply: `I can't save **${current.name}** from the chat, so nothing was changed. Please enter it on the `
					+ `[${AFFILIATE_STEPS[last.step]}](/affiliate/step${last.step}) page.`,
				replyType: `step_field:${last.step}:${last.field}`,
				// Bank and ID numbers never go to the assistant, not even as history.
				question: last.step === BANKING_STEP ? '••••••' : undefined
			};
		}
	}
	// A field's name only means "this field" in the step help: in the middle of the registration's
	// own questions ("Which one do you want to change?") it is an answer.
	const fields = stepFieldsFor(step, country);
	const named = last ? fields.find(f => said === normalize(f.name)) : undefined;
	if (named?.ask) return { kind: 'send', text: fillRequest(step, named.ask), display: named.name };
	const field = named ?? fields.find(f => said === normalize(fieldQuestion(f)));
	if (field) {
		return {
			kind: 'local',
			// Said up front, so they don't type a value here that can't be saved.
			reply: `**${field.name}**\n${field.help}${field.ask || !FORM_STEPS.includes(step) ? '' : '\n\nThis one can only be filled in on the page, not here in the chat.'}`,
			replyType: `step_field:${step}:${fields.indexOf(field)}`
		};
	}
	return null;
}

function fieldQuestion(field: StepField): string {
	return `How do I fill in "${field.name}"?`;
}

/** Typed under a field's help, but not its value: a question, a command or small talk. */
const NOT_A_VALUE = /\?\s*$|^\s*(?:(?:how|what|why|where|when|which|who|can|could|do|does|did|is|are|am|should|would|will|i|i'm|im|it|need|want|let|please|help|tell|show|explain|change|update|edit|fix|correct|fill in|hi|hello|hey)\b|(?:ok(?:ay)?|yes|no|thanks?|thank you|stop|cancel|done|skip)\W*$)/i;

/** Starts limoagent on fields: "Fill in Seats, Luggage on Vehicle Settings/Rates" (registration.py field_request). */
function fillRequest(step: number, ask: string[]): string {
	return `Fill in ${ask.join(', ')} on ${AFFILIATE_STEPS[step]}`;
}

function updateChip(step: number, field: number | undefined): SuggestionChip[] {
	const ask = field === undefined ? undefined : STEP_FIELDS[step][field]?.ask;
	return ask ? [send(OPTION_UPDATE, fillRequest(step, ask))] : [];
}

/**
 * The buttons under a step-help answer; undefined when `replyType` isn't one, null when the answer
 * has none (after "I have a question", the user types). `fields` are the visible ones' names.
 */
export function stepHelpButtons(replyType: string | undefined, fields: string[]): { heading?: string; chips: SuggestionChip[] } | null | undefined {
	const reply = parseStepReply(replyType);
	if (!reply) return undefined;
	switch (reply.kind) {
		case 'help':
			return { chips: OPTIONS.map((option, i) => send(`${i + 1}. ${option}`, option)) };
		case 'fields':
			return {
				heading: reply.step === 1 && !fields.includes('Owner name')
					? 'More fields appear here once you choose your business type'
					: `Fields in ${AFFILIATE_STEPS[reply.step]}`,
				chips: fields.map(name => send(name))
			};
		case 'field':
			return { chips: [...updateChip(reply.step, reply.field), send('Another field', OPTION_FIELD), send(OPTION_FILL)] };
		default:
			return null;
	}
}
