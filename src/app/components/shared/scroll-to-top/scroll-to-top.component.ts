import { Component, HostListener, OnInit } from '@angular/core';

/** "Back to top": shown only once the visitor has scrolled down. (scrollDown is kept but not shown.) */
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
	}

	@HostListener('window:scroll')
	@HostListener('window:resize')
	updateScrollButtons(): void
	{
		const scrollTop = window.pageYOffset || document.documentElement.scrollTop || 0;
		// Back to top only once the visitor has started scrolling; nothing at the top of the page
		this.showScrollTop = scrollTop > 300;
		this.showScrollDown = false;
	}
}
