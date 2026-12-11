import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { AiAssistantService } from 'src/app/services/ai-assistant.service';
import { AFFILIATE_STEPS } from '../../ai-assistant/ai-assistant-suggestions';

/** Set once the user closes the tooltip or uses the button: it isn't shown again this session. */
const TIP_SEEN_KEY = 'ai_step_help_tip_seen';
/** The tooltip comes this long after the page is ready, and stays this long. */
const TIP_DELAY_MS = 3000;
const TIP_STAY_MS = 12000;
/** How often to check whether a popup covering the page has been closed. */
const POPUP_CHECK_MS = 500;

/**
 * "AI Assistance" in a registration step's header, beside Watch Tutorial: opens the assistant
 * wide and asks how to help with this step (fill the form, one field, or a question).
 *
 * On arrival it glows for a while (the animations run a set number of times), then a tooltip like
 * the launcher's balloon points at it. Both wait for popups covering the page to close.
 */
@Component({
	selector: 'app-ai-step-help',
	template: `
		<button type="button" class="ai-step-help-btn" [class.attention]="attention" (click)="open()"
			(mouseenter)="attention = false" (focus)="attention = false"
			[attr.title]="tip ? null : 'Get help with this step from the AI assistant'"
			aria-label="AI Assistance: get help with this step">
			<svg class="ai-step-help-btn__icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
				<path d="M10 2.5c.3 0 .55.2.63.48l.9 3.2a5 5 0 0 0 3.46 3.46l3.2.9a.66.66 0 0 1 0 1.27l-3.2.9a5 5 0 0 0-3.46 3.46l-.9 3.2a.66.66 0 0 1-1.26 0l-.9-3.2a5 5 0 0 0-3.46-3.46l-3.2-.9a.66.66 0 0 1 0-1.27l3.2-.9a5 5 0 0 0 3.46-3.46l.9-3.2A.66.66 0 0 1 10 2.5Z" />
				<path d="M18.5 1.5c.17 0 .32.11.37.28l.32 1.12c.17.6.64 1.07 1.24 1.24l1.12.32a.38.38 0 0 1 0 .74l-1.12.32c-.6.17-1.07.64-1.24 1.24l-.32 1.12a.38.38 0 0 1-.74 0l-.32-1.12a1.8 1.8 0 0 0-1.24-1.24l-1.12-.32a.38.38 0 0 1 0-.74l1.12-.32c.6-.17 1.07-.64 1.24-1.24l.32-1.12a.38.38 0 0 1 .37-.28Z" />
			</svg>
			<span>AI Assistance</span>
			<span class="ai-step-help-btn__shine" aria-hidden="true"></span>
		</button>

		<div *ngIf="tip" class="ai-step-tip" role="status">
			<button type="button" class="ai-step-tip__close" (click)="closeTip()" aria-label="Hide message">×</button>
			<button type="button" class="ai-step-tip__body" (click)="open()">
				<strong>Need help with {{ stepName }}?</strong>
				<span>I can guide you</span>
			</button>
		</div>
	`,
	styleUrls: ['./ai-step-help-button.component.scss']
})
export class AiStepHelpButtonComponent implements OnInit, OnDestroy {
	/** The registration step (0–6) this button is on. */
	@Input() step!: number;

	/** Glowing, until the user reaches the button. */
	attention = false;
	tip = false;
	private timer?: ReturnType<typeof setTimeout>;
	private chatOpen = new Subscription();

	constructor(private assistant: AiAssistantService) { }

	/** The step's name, as the sidebar and the assistant call it. */
	get stepName(): string {
		return AFFILIATE_STEPS[Number(this.step)] ?? '';
	}

	ngOnInit(): void {
		this.timer = setTimeout(() => this.whenUncovered(() => this.attract()), POPUP_CHECK_MS);
		this.chatOpen = this.assistant.isOpen$.subscribe(open => {
			if (open) this.tip = false;
		});
	}

	ngOnDestroy(): void {
		clearTimeout(this.timer);
		this.chatOpen.unsubscribe();
	}

	open(): void {
		this.closeTip();
		this.attention = false;
		this.assistant.askStepHelp(Number(this.step));
	}

	closeTip(): void {
		clearTimeout(this.timer);
		this.tip = false;
		try { sessionStorage.setItem(TIP_SEEN_KEY, '1'); } catch { }
	}

	private attract(): void {
		this.attention = !this.assistant.isOpen$.value;
		if (this.tipSeen()) return;
		this.timer = setTimeout(() => this.whenUncovered(() => {
			if (this.assistant.isOpen$.value || this.tipSeen()) return;
			this.tip = true;
			this.timer = setTimeout(() => this.tip = false, TIP_STAY_MS);
		}), TIP_DELAY_MS);
	}

	/** Runs `action` once no Bootstrap popup (step 1's instructions, say) covers the page. */
	private whenUncovered(action: () => void): void {
		if (!document.body.classList.contains('modal-open')) {
			action();
			return;
		}
		this.timer = setTimeout(() => this.whenUncovered(action), POPUP_CHECK_MS);
	}

	private tipSeen(): boolean {
		try { return sessionStorage.getItem(TIP_SEEN_KEY) === '1'; } catch { return false; }
	}
}
