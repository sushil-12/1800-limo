import { Component, HostListener, OnInit } from '@angular/core';

/** One floating button: "Scroll down" near the top of the page, "Back to top" once scrolled. */
@Component({
	selector: 'app-scroll-to-top',
	templateUrl: './scroll-to-top.component.html',
	styleUrls: ['./scroll-to-top.component.scss']
})
export class ScrollToTopComponent implements OnInit
{
	showScrollTop = false;
	showScrollDown = false;

	scrollTop(): void
	{
		window.scrollTo({ top: 0, behavior: this.behavior });
	}

	/** Down to the bottom of the page. */
	scrollDown(): void
	{
		const bottom = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
		window.scrollTo({ top: bottom, behavior: this.behavior });
	}

	private get behavior(): ScrollBehavior
	{
		return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
	}

	ngOnInit(): void
	{
		this.updateScrollButtons();
		// The page is often still short on init (content not rendered yet); re-check once it has grown
		setTimeout(() => this.updateScrollButtons(), 800);
	}

	@HostListener('window:scroll')
	@HostListener('window:resize')
	updateScrollButtons(): void
	{
		const scrollTop = window.pageYOffset || document.documentElement.scrollTop || 0;
		const pageHeight = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
		const canScroll = pageHeight - window.innerHeight > 300;
		// One button: down arrow near the top of the page, up arrow once scrolled past the threshold
		this.showScrollTop = scrollTop > 300;
		this.showScrollDown = !this.showScrollTop && canScroll;
	}
}
