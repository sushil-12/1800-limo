import { Component, Input } from '@angular/core';
import { AiAssistantService } from 'src/app/services/ai-assistant.service';

/**
 * "AI Assistance" in a registration step's header, beside Watch Tutorial: opens the assistant
 * wide and asks how to help with this step (fill the form, one field, or a question).
 */
@Component({
	selector: 'app-ai-step-help',
	template: `
		<button type="button" class="ai-step-help-btn" (click)="open()"
			title="Get help with this step from the AI assistant"
			aria-label="AI Assistance: get help with this step">
			<svg class="ai-step-help-btn__icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
				<path d="M10 2.5c.3 0 .55.2.63.48l.9 3.2a5 5 0 0 0 3.46 3.46l3.2.9a.66.66 0 0 1 0 1.27l-3.2.9a5 5 0 0 0-3.46 3.46l-.9 3.2a.66.66 0 0 1-1.26 0l-.9-3.2a5 5 0 0 0-3.46-3.46l-3.2-.9a.66.66 0 0 1 0-1.27l3.2-.9a5 5 0 0 0 3.46-3.46l.9-3.2A.66.66 0 0 1 10 2.5Z" />
				<path d="M18.5 1.5c.17 0 .32.11.37.28l.32 1.12c.17.6.64 1.07 1.24 1.24l1.12.32a.38.38 0 0 1 0 .74l-1.12.32c-.6.17-1.07.64-1.24 1.24l-.32 1.12a.38.38 0 0 1-.74 0l-.32-1.12a1.8 1.8 0 0 0-1.24-1.24l-1.12-.32a.38.38 0 0 1 0-.74l1.12-.32c.6-.17 1.07-.64 1.24-1.24l.32-1.12a.38.38 0 0 1 .37-.28Z" />
			</svg>
			<span>AI Assistance</span>
		</button>
	`,
	styleUrls: ['./ai-step-help-button.component.scss']
})
export class AiStepHelpButtonComponent {
	/** The registration step (0–6) this button is on. */
	@Input() step!: number;

	constructor(private assistant: AiAssistantService) { }

	open(): void {
		this.assistant.askStepHelp(Number(this.step));
	}
}
