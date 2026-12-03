import {
	AfterViewChecked, Component, ElementRef, HostListener, NgZone, OnDestroy, OnInit, ViewChild
} from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';
import { AiAssistantService, AiBookingCard, AiBookingOption, AiCardRequest, AiChatMessage } from 'src/app/services/ai-assistant.service';
import { AuthService } from 'src/app/services/auth.service';
import { processingSummary } from 'src/app/services/voice/voice-mic';
import { VoicePhase, VoiceSessionService, VoiceState } from 'src/app/services/voice/voice-session.service';
import { CardDetails } from '../shared/new-card-form/new-card-form.component';
import {
	ADMIN_COMMANDS, AdminCommand, AFFILIATE_STEPS, bookingSection, CONTACT, CONTACT_PATTERN, EDIT_TYPES,
	INPUT_HINTS, longestPrefix, PAGE_SUGGESTIONS, refusalOf, replyLinks, ROLE_SUGGESTIONS, SuggestionChip, SuggestionLink,
	SuggestionSection, Teaser, TEASERS, UserType
} from './ai-assistant-suggestions';

/** Routes that already have their own chat panel in the same corner. */
const HIDDEN_ROUTE_PREFIXES = ['/live-ride-tracking'];
const TEASER_DISMISSED_KEY = 'ai_assistant_teaser_dismissed';
const TEASER_DELAY_MS = 3000;
/** How often the input's example question changes. */
const HINT_INTERVAL_MS = 4000;
/** Next steps shown under an answer, at most. */
const MAX_FOLLOW_UPS = 3;
/** The booking's pickup button (limoagent booking/flow.py CURRENT_LOCATION_REPLY). */
const CURRENT_LOCATION_REPLY = '📍 Use my current location';
const VOICE_LABELS: Record<VoicePhase, string> = {
	'idle': '',
	'requesting-mic': 'Allow the microphone to start…',
	'connecting': 'Connecting…',
	'listening': 'Listening',
	'thinking': 'Thinking…',
	'speaking': 'Speaking · talk to interrupt',
	'reconnecting': 'Reconnecting…',
	'ending': 'Saving the conversation…'
};
const WAVE_BARS = 32;
/** Names limoapi fills in when an account has none (AuthController login): not worth greeting. */
const PLACEHOLDER_NAMES = ['driver', 'sub admin', 'travel agent', 'sub travel agent', 'sub affiliate', 'admin'];

/** The welcome: greeting, what the assistant can do for this user, and where to start. */
export interface AssistantWelcome {
	greeting: string;
	subtitle: string;
	pinned?: { title: string; subtitle: string; progress: number | null; chip: SuggestionChip };
	sections: SuggestionSection[];
	/** On the launcher while the chat is closed, e.g. "4/7" registration steps; `badgeTitle` explains it. */
	badge?: string;
	badgeTitle?: string;
}

/** Next steps under the latest answer: suggestions, pages that do what the chat can't, a person. */
export interface FollowUps {
	/** Shown above the chips, e.g. after the assistant couldn't help. */
	heading?: string;
	chips: SuggestionChip[];
	links: SuggestionLink[];
	/** The answer gave the contact details: Call / Email buttons. */
	contact: boolean;
	/** A "More…" button that opens everything ("What can I do?"). */
	more: boolean;
}

/**
 * Site-wide AI assistant: a floating launcher plus chat panel mounted once in AppComponent,
 * so it is available on every page to logged-in and anonymous visitors alike.
 */
@Component({
	selector: 'app-ai-assistant',
	templateUrl: './ai-assistant.component.html',
	styleUrls: ['./ai-assistant.component.scss']
})
export class AiAssistantComponent implements OnInit, AfterViewChecked, OnDestroy {
	@ViewChild('messagesList') messagesList?: ElementRef<HTMLElement>;
	@ViewChild('inputBox') inputBox?: ElementRef<HTMLTextAreaElement>;
	@ViewChild('waveform') waveform?: ElementRef<HTMLCanvasElement>;

	/** Voice conversation: phase, captions and what the browser does to the microphone. */
	voiceState: VoiceState = this.voice.state;
	voiceAvailable = false;
	micNote = { ok: true, text: '' };
	/** User messages whose own words (before they were tidied) are shown. */
	originalShown = new Set<string>();

	messages: AiChatMessage[] = [];
	isOpen = false;
	/** Wide drawer docked to the right edge instead of the small panel; remembered per browser. */
	expanded = AiAssistantComponent.readExpanded();
	isStreaming = false;
	locating = false; // waiting for the browser's location (the booking's pickup button)
	locationError = '';
	uploading = false; // a registration photo on its way to the 1800limo API
	uploadError = '';
	/** The toggled options of a pick-several question, for the message `pickedFor`. */
	picked = new Set<number>();
	private pickedFor = '';
	hidden = false;
	/** A text field elsewhere on the page has focus (on phones: the keyboard is up). */
	pageFieldFocused = false;
	newMessageText = '';
	showTeaser = false;

	/** The "What can I do?" panel, which shows the welcome's suggestions once the chat has started. */
	showCapabilities = false;
	/** The highlighted admin "/" command. */
	commandIndex = 0;
	/** Replies that finished while the chat was closed: a count on the launcher. */
	unread = 0;
	/** Which of the user's example questions the input shows (INPUT_HINTS). */
	hintIndex = 0;
	readonly contact = CONTACT;
	private currentUrl = '';
	private welcomeKey = '';
	private welcomeCache?: AssistantWelcome;
	private followUpsKey = '';
	private followUpsCache: FollowUps | null = null;
	private hintTimer?: ReturnType<typeof setInterval>;
	/** localStorage.currentUser as last read, and parsed: the launcher reads it on every check. */
	private userRaw?: string | null;
	private userParsed: any = null;

	private shouldScroll = false;
	private subs = new Subscription();
	/** Which photo each booking card shows, keyed by message id + card number. */
	private photoIndexes = new Map<string, number>();
	private brokenPhotos = new Set<string>();
	private teaserTimer?: ReturnType<typeof setTimeout>;
	private waveFrame = 0;

	constructor(
		public assistant: AiAssistantService,
		private authService: AuthService,
		private router: Router,
		public voice: VoiceSessionService,
		private zone: NgZone,
		private host: ElementRef<HTMLElement>
	) { }

	ngOnInit(): void {
		this.subs.add(this.voice.available$.subscribe(available => this.voiceAvailable = available));
		this.subs.add(this.voice.state$.subscribe(state => {
			this.voiceState = state;
			this.micNote = processingSummary(state.processing);
			this.shouldScroll = true;
			if (state.phase !== 'idle') this.startWave();
		}));

		this.updateVisibility(this.router.url);
		this.subs.add(this.router.events
			.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
			.subscribe(e => this.updateVisibility(e.urlAfterRedirects)));

		this.subs.add(this.assistant.messages$.subscribe(msgs => {
			this.messages = msgs;
			this.shouldScroll = true;
		}));
		this.subs.add(this.assistant.isStreaming$.subscribe(v => {
			if (this.isStreaming && !v && !this.isOpen) this.unread++; // answered while the chat was closed
			this.isStreaming = v;
		}));
		this.subs.add(this.assistant.prefill$.subscribe(text => this.prefillInput(text)));
		this.subs.add(this.assistant.isOpen$.subscribe(open => {
			this.isOpen = open;
			if (open) {
				this.unread = 0;
				this.shouldScroll = true;
				setTimeout(() => this.inputBox?.nativeElement.focus(), 200);
			}
		}));

		if (this.userType === 'guest' && !this.teaserDismissed() && !this.assistant.messages.length) {
			this.teaserTimer = setTimeout(() => this.showTeaser = true, TEASER_DELAY_MS);
		}

		// The input's example question changes every few seconds while the chat is open and empty.
		// Outside Angular, so the timer only runs change detection when the text actually changes.
		this.zone.runOutsideAngular(() => {
			this.hintTimer = setInterval(() => {
				if (!this.isOpen || this.newMessageText || this.voiceState.phase !== 'idle' || document.hidden) return;
				this.zone.run(() => this.hintIndex++);
			}, HINT_INTERVAL_MS);
		});
	}

	ngAfterViewChecked(): void {
		if (this.shouldScroll && this.messagesList) {
			const el = this.messagesList.nativeElement;
			el.scrollTop = el.scrollHeight;
			this.shouldScroll = false;
		}
	}

	ngOnDestroy(): void {
		this.subs.unsubscribe();
		clearTimeout(this.teaserTimer);
		clearInterval(this.hintTimer);
		cancelAnimationFrame(this.waveFrame);
		this.waveFrame = 0;
		void this.voice.stop();
	}

	// --- Voice ------------------------------------------------------------------------

	get voiceLabel(): string {
		if (this.voiceState.phase === 'listening' && this.voiceState.muted) return 'Muted';
		return VOICE_LABELS[this.voiceState.phase];
	}

	/** "4:05" of this voice session left. */
	get voiceTimeLeft(): string {
		const seconds = this.voiceState.secondsLeft;
		if (seconds === null) return '';
		return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
	}

	get voiceButtonTitle(): string {
		if (!this.voice.hasTime) return 'You have used your voice time for now';
		return this.isStreaming ? 'Wait for the reply to finish' : 'Talk to the assistant';
	}

	startVoice(): void {
		this.locationError = '';
		this.uploadError = '';
		void this.voice.start();
	}

	toggleOriginal(m: AiChatMessage): void {
		if (!this.originalShown.delete(m.id)) this.originalShown.add(m.id);
	}

	/** The waveform is drawn outside Angular: sixty frames a second must not run change detection. */
	private startWave(): void {
		if (this.waveFrame) return;
		this.zone.runOutsideAngular(() => {
			const frame = () => {
				if (this.voice.state.phase === 'idle') {
					this.waveFrame = 0;
					return;
				}
				this.drawWave();
				this.waveFrame = requestAnimationFrame(frame);
			};
			this.waveFrame = requestAnimationFrame(frame);
		});
	}

	private drawWave(): void {
		const canvas = this.waveform?.nativeElement;
		const context = canvas?.getContext('2d');
		if (!canvas || !context) return;
		const ratio = window.devicePixelRatio || 1;
		const width = Math.round(canvas.clientWidth * ratio);
		const height = Math.round(canvas.clientHeight * ratio);
		if (!width || !height) return;
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
		context.clearRect(0, 0, width, height);
		const levels = this.voice.levels();
		const speaking = this.voice.state.phase === 'speaking';
		context.fillStyle = speaking ? '#111827' : '#f97316';
		const slot = width / WAVE_BARS;
		const bar = Math.max(2 * ratio, slot * 0.55);
		for (let i = 0; i < WAVE_BARS; i++) {
			// Mirror the spectrum around the middle so the loudest (low) bands are in the centre.
			const distance = Math.abs(i - (WAVE_BARS - 1) / 2) / (WAVE_BARS / 2);
			const level = levels?.length ? levels[Math.min(levels.length - 1, Math.floor(distance * levels.length))] / 255 : 0;
			const barHeight = Math.max(2 * ratio, level * height);
			context.fillRect(i * slot + (slot - bar) / 2, (height - barHeight) / 2, bar, barHeight);
		}
	}

	toggle(): void {
		if (!this.isOpen) this.dismissTeaser();
		this.assistant.toggle();
	}

	private static readonly EXPANDED_KEY = 'ai_assistant_expanded';

	private static readExpanded(): boolean {
		try {
			return localStorage.getItem(AiAssistantComponent.EXPANDED_KEY) === '1';
		} catch {
			return false;
		}
	}

	toggleExpanded(): void {
		this.expanded = !this.expanded;
		this.shouldScroll = true;
		try {
			localStorage.setItem(AiAssistantComponent.EXPANDED_KEY, this.expanded ? '1' : '0');
		} catch { /* storage blocked: the choice just isn't remembered */ }
	}

	openFromTeaser(): void {
		this.dismissTeaser();
		this.assistant.open();
	}

	/** Teaser shows at most once per browser session. */
	dismissTeaser(): void {
		clearTimeout(this.teaserTimer);
		this.showTeaser = false;
		try { sessionStorage.setItem(TEASER_DISMISSED_KEY, '1'); } catch { }
	}

	private teaserDismissed(): boolean {
		try { return sessionStorage.getItem(TEASER_DISMISSED_KEY) === '1'; } catch { return false; }
	}

	/* Hide the launcher while the user types in a page field, so it doesn't
	   float on top of the on-screen keyboard. Fields inside the assistant
	   itself don't count. */
	@HostListener('document:focusin', ['$event'])
	onDocFocusIn(e: FocusEvent): void {
		this.pageFieldFocused = this.isPageTextField(e.target);
	}

	@HostListener('document:focusout', ['$event'])
	onDocFocusOut(e: FocusEvent): void {
		// relatedTarget is the element receiving focus (null when focus leaves to nothing)
		this.pageFieldFocused = this.isPageTextField(e.relatedTarget);
	}

	private isPageTextField(target: EventTarget | null): boolean {
		const el = target as HTMLElement | null;
		if (!el || !el.tagName || this.host.nativeElement.contains(el)) return false;
		if (el.isContentEditable || el.tagName === 'TEXTAREA') return true;
		if (el.tagName !== 'INPUT') return false;
		const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
		return !['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'range', 'color', 'image', 'hidden'].includes(type);
	}

	@HostListener('document:keydown.escape')
	onEscape(): void {
		if (this.isOpen) this.assistant.close();
	}

	sendMessage(text?: string): void {
		const content = (text ?? this.newMessageText).trim();
		if (!content || this.isStreaming) return;
		const commands = text === undefined ? this.commandMatches : [];
		const command = commands.find(c => c.cmd === content.split(/\s/)[0].toLowerCase())
			?? (commands.length === 1 ? commands[0] : undefined);
		if (command) {
			// An admin shortcut typed out, e.g. "/booking 2096": the command with what follows it.
			this.runCommand(command, content.replace(/^\S+\s*/, ''));
			return;
		}
		this.showCapabilities = false;
		this.locationError = '';
		this.uploadError = '';
		this.assistant.send(content);
		if (text === undefined) {
			this.newMessageText = '';
			this.resizeInput();
		}
	}

	onInputKeydown(event: KeyboardEvent): void {
		if (event.isComposing) return;
		const commands = this.commandMatches;
		if (commands.length && !/\s/.test(this.newMessageText)) {
			// The "/" list is open: arrows move, Enter or Tab picks.
			if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
				event.preventDefault();
				const step = event.key === 'ArrowDown' ? 1 : -1;
				this.commandIndex = (this.commandIndex + step + commands.length) % commands.length;
				return;
			}
			if ((event.key === 'Enter' && !event.shiftKey) || event.key === 'Tab') {
				event.preventDefault();
				this.runCommand(commands[Math.min(this.commandIndex, commands.length - 1)]);
				return;
			}
		}
		if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault();
			this.sendMessage();
		}
	}

	resizeInput(): void {
		const el = this.inputBox?.nativeElement;
		if (!el) return;
		el.style.height = 'auto';
		el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
	}

	/** Booking cards and replies only answer the latest message of a booking in progress. */
	isLive(m: AiChatMessage): boolean {
		return !!m.booking?.active && this.messages[this.messages.length - 1] === m;
	}

	/** Sends the card's number (what the booking expects) and shows its title in the bubble. */
	pickCard(card: AiBookingCard): void {
		if (this.isStreaming) return;
		this.assistant.send(String(card.number), card.title);
	}

	pickOption(option: AiBookingOption): void {
		if (this.isStreaming) return;
		this.assistant.send(String(option.number), option.label);
	}

	/** A pick-several question (registration languages, amenities): options toggle, Done sends them. */
	toggleOption(m: AiChatMessage, option: AiBookingOption): void {
		if (this.pickedFor !== m.id) { this.pickedFor = m.id; this.picked.clear(); }
		if (this.picked.has(option.number)) this.picked.delete(option.number); else this.picked.add(option.number);
	}

	isPicked(m: AiChatMessage, option: AiBookingOption): boolean {
		return this.pickedFor === m.id && this.picked.has(option.number);
	}

	pickedCount(m: AiChatMessage): number {
		return this.pickedFor === m.id ? this.picked.size : 0;
	}

	sendPicked(m: AiChatMessage): void {
		if (this.isStreaming || !this.pickedCount(m)) return;
		const options = (m.booking?.options || []).filter(o => this.picked.has(o.number));
		this.picked.clear();
		this.assistant.send(options.map(o => o.number).join(', '), options.map(o => o.label).join(', '));
	}

	/** Suggested answers; the booking's location button sends the browser's coordinates instead. */
	pickReply(reply: string): void {
		if (reply === CURRENT_LOCATION_REPLY) {
			this.sendCurrentLocation();
			return;
		}
		this.sendMessage(reply);
	}

	/**
	 * The assistant turns "(lat, lng)" into the street address there (limoagent flow.py). Only the
	 * coordinates are sent, and only when the user taps the button and the browser allows it.
	 */
	private sendCurrentLocation(): void {
		this.locationError = '';
		if (!navigator.geolocation) {
			this.locationError = 'Your browser can\'t share a location. Please type the pickup address.';
			return;
		}
		this.locating = true;
		navigator.geolocation.getCurrentPosition(
			position => {
				this.locating = false;
				const lat = position.coords.latitude.toFixed(6);
				const lng = position.coords.longitude.toFixed(6);
				this.assistant.send(`📍 My current location (${lat}, ${lng})`, '📍 My current location');
			},
			error => {
				this.locating = false;
				this.locationError = error.code === error.PERMISSION_DENIED
					? 'Location access is blocked. Please type the pickup address.'
					: 'Couldn\'t get your location. Please type the pickup address.';
			},
			{ enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
		);
	}

	/** A registration photo goes straight to the 1800limo API; the chat only gets its id. */
	async pickPhoto(event: Event): Promise<void> {
		const input = event.target as HTMLInputElement;
		const file = input.files?.[0];
		input.value = ''; // picking the same file again still fires (change)
		if (!file || this.isStreaming || this.uploading) return;
		this.uploading = true;
		this.uploadError = '';
		try {
			this.uploadError = (await this.assistant.uploadPhoto(file)) ?? '';
		} finally {
			this.uploading = false;
		}
	}

	/** The new customer's card goes straight to the 1800limo API, never to the assistant. */
	sendCard(request: AiCardRequest, card: CardDetails): void {
		if (this.isStreaming) return;
		this.assistant.submitCard(request, card);
	}

	trackByNumber(_: number, card: AiBookingCard): number {
		return card.number;
	}

	photoCount(card: AiBookingCard): number {
		return this.photos(card).length;
	}

	photoIndex(m: AiChatMessage, card: AiBookingCard): number {
		const count = this.photoCount(card);
		return count ? (this.photoIndexes.get(`${m.id}:${card.number}`) ?? 0) % count : 0;
	}

	photo(m: AiChatMessage, card: AiBookingCard): string | null {
		return this.photos(card)[this.photoIndex(m, card)] ?? null;
	}

	stepPhoto(m: AiChatMessage, card: AiBookingCard, step: number): void {
		const count = this.photoCount(card);
		if (count < 2) return;
		this.photoIndexes.set(`${m.id}:${card.number}`, (this.photoIndex(m, card) + step + count) % count);
	}

	/** A photo that fails to load is skipped; with none left the card shows a car icon. */
	photoFailed(src: string): void {
		this.brokenPhotos.add(src);
	}

	/** The booking preview's vehicle photo: shown while it is an http(s) URL that loads. */
	photoOk(src: string | null): boolean {
		return !!src && /^https?:\/\//.test(src) && !this.brokenPhotos.has(src);
	}

	private photos(card: AiBookingCard): string[] {
		return (card.images || []).filter(src => /^https?:\/\//.test(src) && !this.brokenPhotos.has(src));
	}

	// --- Suggestions -------------------------------------------------------------------

	/**
	 * Who is chatting, the way limoagent tells users apart: by users.role (Passport token). Subscribers
	 * sign in with roleName "admin" but role 9, and the assistant treats them as a regular visitor.
	 */
	get userType(): UserType {
		const user = this.currentUser();
		if (!user) return 'guest';
		if (Number(user.role) === 9 || user.roleName === 'subscriber') return 'other';
		switch (user.roleName) {
			case 'admin':
			case 'sub_admin':
				return 'admin';
			case 'driver':
				return this.affiliateType();
			case 'affiliate_driver':
				return 'affiliate_driver';
			case 'individual':
				return 'individual';
			case 'travel_agent':
				return 'travel_agent';
			case 'sub_travel_agent':
				return 'sub_travel_agent';
			default:
				return 'other';
		}
	}

	/**
	 * The signed-in user (AuthService.currentUserValue, which is localStorage.currentUser), or null.
	 * Parsed again only when the stored value changes: the launcher asks on every change detection.
	 */
	private currentUser(): any {
		let raw: string | null;
		try {
			if (!this.authService.getAccessToken()) return null;
			raw = localStorage.getItem('currentUser');
		} catch {
			return null;
		}
		if (raw !== this.userRaw) {
			this.userRaw = raw;
			try {
				this.userParsed = raw ? JSON.parse(raw) : null;
			} catch {
				this.userParsed = null;
			}
		}
		return this.userParsed;
	}

	/** An affiliate owner, by how far their registration is (localStorage, kept by the affiliate portal). */
	private affiliateType(): UserType {
		switch (this.storage('account_approval')) {
			case 'accepted': return 'affiliate';
			case 'completed': return 'affiliate_review';
			case 'rejected': return 'affiliate_rejected';
			default: return 'affiliate_registering'; // in-progress, stripe_error, or not known yet
		}
	}

	/** The welcome for this user and page; rebuilt only when one of those changes. */
	get welcome(): AssistantWelcome {
		const type = this.userType;
		const registering = type === 'affiliate_registering' || type === 'affiliate_rejected';
		const steps = registering ? this.storage('stepCompleted') ?? '' : '';
		const name = this.firstName;
		const part = this.dayPart();
		const key = [type, this.currentUrl, steps, name, part].join('|');
		if (key !== this.welcomeKey || !this.welcomeCache) {
			this.welcomeKey = key;
			this.welcomeCache = this.buildWelcome(type, steps, name, part);
		}
		return this.welcomeCache;
	}

	private buildWelcome(type: UserType, steps: string, name: string, part: string): AssistantWelcome {
		const role = ROLE_SUGGESTIONS[type];
		const page = longestPrefix(
			PAGE_SUGGESTIONS.filter(p => !p.userTypes || p.userTypes.includes(type)),
			this.currentUrl
		);
		const promoted = page?.promote ?? [];
		// A page about one booking (`?bookingId=`): questions about that booking come first.
		const bookingId = new URLSearchParams(this.currentUrl.split('?')[1]?.split('#')[0] ?? '').get('bookingId');
		const booking = bookingId && /^\d+$/.test(bookingId) ? bookingSection(type, bookingId) : null;
		const sections = [
			...(booking ? [booking] : []),
			...(page?.section ? [page.section] : []),
			...role.sections.filter(s => promoted.includes(s.title)),
			...role.sections.filter(s => !promoted.includes(s.title))
		];

		let pinned: AssistantWelcome['pinned'];
		let badge: string | undefined;
		let badgeTitle: string | undefined;
		if (role.pinned) {
			let subtitle = '';
			let progress: number | null = null;
			if (type === 'affiliate_registering') {
				const total = AFFILIATE_STEPS.length;
				const done = new Set(steps.split(',').map(s => parseInt(s, 10)).filter(n => n >= 0 && n < total));
				const next = AFFILIATE_STEPS.findIndex((_, i) => !done.has(i));
				progress = done.size / total;
				subtitle = `${done.size} of ${total} steps done` + (next >= 0 ? ` · Next: ${AFFILIATE_STEPS[next]}` : '');
				// A reminder on the launcher, on every page, until the registration is finished.
				badge = `${done.size}/${total}`;
				badgeTitle = `Registration: ${done.size} of ${total} steps done. Ask me to finish it with you.`;
			}
			pinned = { title: role.pinned.title, subtitle, progress, chip: role.pinned.chip };
		}

		const hello = type === 'guest' ? 'Hi there' : `Good ${part}`;
		return {
			greeting: name ? `${hello}, ${name} 👋` : `${hello} 👋`,
			subtitle: role.subtitle,
			pinned,
			sections,
			badge,
			badgeTitle
		};
	}

	/** The signed-in user's first name, or '' when there is none worth using. */
	private get firstName(): string {
		const user = this.currentUser();
		const name = String(user?.first_name || user?.name || '').trim();
		if (!name || PLACEHOLDER_NAMES.includes(name.toLowerCase())) return '';
		return name.split(/\s+/)[0];
	}

	private dayPart(): string {
		const hour = new Date().getHours();
		return hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
	}

	/** The teaser for this page (visitors who aren't signed in only). */
	get teaser(): Teaser | undefined {
		return longestPrefix(TEASERS, this.currentUrl);
	}

	/** The input's placeholder: an example question for this user, changing every few seconds. */
	get placeholder(): string {
		if (this.voiceState.phase !== 'idle') return 'Or type to go back to text...';
		const hints = INPUT_HINTS[this.userType];
		return hints[this.hintIndex % hints.length];
	}

	/** The launcher's label for screen readers: new replies, or the registration reminder. */
	get launcherLabel(): string {
		if (this.isOpen) return 'Close assistant';
		if (this.unread) return `Ask our AI assistant (${this.unread} new ${this.unread === 1 ? 'reply' : 'replies'})`;
		return this.welcome.badgeTitle ? `Ask our AI assistant. ${this.welcome.badgeTitle}` : 'Ask our AI assistant';
	}

	/**
	 * Next steps under the latest answer: more of what the assistant can do, the page that does what
	 * it can't, and the contact buttons when it gave them. Not while a booking or registration asks
	 * something (the next message answers it) or when the answer has buttons of its own.
	 */
	get followUps(): FollowUps | null {
		const last = this.messages[this.messages.length - 1];
		if (!last || last.role !== 'assistant' || last.streaming || last.failed || this.isStreaming) return null;
		if (this.voiceState.phase !== 'idle' || !last.content.trim()) return null;
		const welcome = this.welcome; // also brings welcomeKey up to date
		const key = [last.id, last.content.length, last.replyType, this.messages.length, this.welcomeKey].join('|');
		if (key !== this.followUpsKey) {
			this.followUpsKey = key;
			this.followUpsCache = this.buildFollowUps(last, this.userType, welcome);
		}
		return this.followUpsCache;
	}

	private buildFollowUps(m: AiChatMessage, type: UserType, welcome: AssistantWelcome): FollowUps | null {
		if (m.replyType === 'teach') return null;
		const b = m.booking;
		const contact = CONTACT_PATTERN.test(m.content);
		// Data answers come with active=true too, but only to say their buttons are live.
		const inFlow = !!b?.active && m.replyType !== 'data';
		const ownButtons = !!(b?.replies?.length || b?.options?.length || b?.cards?.length
			|| b?.upload || b?.card_request || b?.preview);
		if (inFlow || ownButtons) return contact ? { chips: [], links: [], contact, more: false } : null;

		const at = this.messages.lastIndexOf(m);
		const question = this.messages.slice(0, at).reverse().find(x => x.role === 'user');
		const refusal = refusalOf(m.replyType, m.content);
		const links = replyLinks(type, refusal, question?.content ?? '');

		// Chips already asked in this chat aren't offered again (prefill ones are templates, so they stay).
		const normalize = (text: string) => text.trim().toLowerCase().replace(/[?.!\s]+$/, '');
		const asked = new Set(this.messages.filter(x => x.role === 'user').map(x => normalize(x.content)));
		const fresh = (chip: SuggestionChip) => chip.mode === 'prefill' || !asked.has(normalize(chip.text));
		const pool = [...(welcome.pinned ? [welcome.pinned.chip] : []), ...welcome.sections.flatMap(s => s.chips)];

		if (refusal === 'off_topic') {
			// Turn "I can only help with…" into choices: the first unused chip of each section.
			const firsts = welcome.sections.map(s => s.chips.find(fresh)).filter((c): c is SuggestionChip => !!c);
			const chips = [...(welcome.pinned && fresh(welcome.pinned.chip) ? [welcome.pinned.chip] : []), ...firsts];
			return { heading: 'Here\'s what I can help with:', chips: chips.slice(0, 4), links, contact, more: true };
		}

		// A booking just made in the chat can be changed from here. (Lookup answers get their own
		// "Edit booking N" button from the agent, which leaves it out for bookings that can't change.)
		const context: SuggestionChip[] = [];
		const booking = b?.booked?.reservation_id;
		if (booking && EDIT_TYPES.includes(type)) {
			const edit: SuggestionChip = { label: `Change booking #${booking}`, text: `Edit booking ${booking}`, mode: 'send' };
			if (fresh(edit)) context.push(edit);
		}
		const chips = [...context, ...pool.filter(c => fresh(c) && !context.some(x => x.text === c.text))]
			.slice(0, MAX_FOLLOW_UPS);
		return { chips, links, contact, more: true };
	}

	/** A suggestion: asked straight away, or put in the input for the user to finish. */
	onChip(chip: SuggestionChip): void {
		if (chip.mode === 'prefill') {
			this.prefillInput(chip.text);
			return;
		}
		this.sendMessage(chip.text);
	}

	/** A suggestion that opens a page (e.g. partner sign-up); the chat stays open. */
	openLink(url: string): void {
		this.showCapabilities = false;
		this.router.navigateByUrl(url);
	}

	toggleCapabilities(): void {
		this.showCapabilities = !this.showCapabilities;
		this.shouldScroll = true;
	}

	/** Puts `text` in the input with the cursor at the end, ready to finish and send. */
	prefillInput(text: string): void {
		this.showCapabilities = false;
		this.newMessageText = text;
		this.commandIndex = 0;
		setTimeout(() => {
			this.resizeInput();
			const el = this.inputBox?.nativeElement;
			if (!el) return;
			el.focus();
			el.setSelectionRange(text.length, text.length);
		});
	}

	/** Admin "/" commands matching what is typed: while typing the command, or the one command before its argument. */
	get commandMatches(): AdminCommand[] {
		const text = this.newMessageText;
		if (!text.startsWith('/') || this.userType !== 'admin') return [];
		const word = text.split(/\s/)[0].toLowerCase();
		if (/\s/.test(text)) return ADMIN_COMMANDS.filter(c => c.cmd === word);
		// The exact command first: "/book" picks /book, not /booking.
		return ADMIN_COMMANDS.filter(c => c.cmd.startsWith(word)).sort((a, b) => +(b.cmd === word) - +(a.cmd === word));
	}

	/** Whether the "/" list shows: only while the command itself is being typed. */
	get showCommands(): boolean {
		return !/\s/.test(this.newMessageText) && this.commandMatches.length > 0;
	}

	onInputChange(): void {
		this.commandIndex = 0;
		this.resizeInput();
	}

	/** Runs an admin command; `argument` (a booking number, phone, place) is added to its text. */
	runCommand(command: AdminCommand, argument = ''): void {
		const arg = argument.trim();
		if (command.mode === 'prefill' && !arg) {
			this.prefillInput(command.text);
			return;
		}
		const text = arg ? `${command.text.trimEnd()} ${arg}` : command.text;
		if (this.isStreaming) return;
		this.newMessageText = '';
		this.resizeInput();
		this.sendMessage(text);
	}

	private storage(key: string): string | null {
		try {
			return localStorage.getItem(key);
		} catch {
			return null;
		}
	}

	trackByTitle(_: number, section: SuggestionSection): string {
		return section.title;
	}

	trackByLabel(_: number, item: { label: string }): string {
		return item.label;
	}

	newChat(): void {
		this.showCapabilities = false;
		this.photoIndexes.clear();
		this.originalShown.clear();
		this.assistant.clear();
		this.newMessageText = '';
		this.resizeInput();
	}

	trackById(_: number, m: AiChatMessage): string {
		return m.id;
	}

	formatTime(date: Date): string {
		return new Date(date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
	}

	/**
	 * Minimal markdown for assistant replies. HTML is escaped first, so only the tags
	 * produced here reach [innerHTML] (which Angular sanitizes again).
	 */
	renderMarkdown(text: string): string {
		const escaped = text
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;');

		const inline = (s: string) => s
			.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
			.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
			// In-app pages (e.g. an account the admin looked up) open in this tab, see onMessageClick.
			.replace(/\[([^\]]+)\]\((\/(?!\/)[^\s)]*)\)/g, '<a href="$2" class="in-app-link">$1</a>')
			.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');

		// Numbered items keep their numbers: booking menus are answered by typing the number.
		const out: string[] = [];
		let list: 'ul' | 'ol' | null = null;
		for (const line of escaped.split('\n')) {
			const item = /^\s*(?:([-*•])|(\d+)\.)\s+(.*)$/.exec(line);
			if (item) {
				const kind = item[2] ? 'ol' : 'ul';
				if (list !== kind) {
					if (list) out.push(`</${list}>`);
					out.push(`<${kind}>`);
					list = kind;
				}
				out.push(item[2] ? `<li value="${item[2]}">${inline(item[3])}</li>` : `<li>${inline(item[3])}</li>`);
				continue;
			}
			if (list) { out.push(`</${list}>`); list = null; }
			out.push(line.trim() ? `${inline(line)}<br>` : '<br>');
		}
		if (list) out.push(`</${list}>`);
		return out.join('').replace(/(<br>)+$/, '');
	}

	/** In-app links go through the router, so the page changes without reloading the app or the chat. */
	onMessageClick(event: MouseEvent): void {
		const link = (event.target as HTMLElement | null)?.closest('a');
		const href = link?.getAttribute('href');
		if (!href || !href.startsWith('/') || href.startsWith('//')) return;
		if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return; // new tab/window
		event.preventDefault();
		this.router.navigateByUrl(href);
	}

	private updateVisibility(url: string): void {
		this.currentUrl = url;
		this.hidden = HIDDEN_ROUTE_PREFIXES.some(p => url.startsWith(p));
		if (this.hidden && this.isOpen) this.assistant.close();
	}
}
