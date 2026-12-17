import { AfterViewInit, Directive, ElementRef, Input } from '@angular/core';

/**
 * Puts the cursor in a page's search box when the page opens.
 * The HTML `autofocus` attribute only works on a full page load, not when the
 * router swaps pages, so this focuses the box itself.
 *
 * Usage: <input appFocusSearch ...>  or  [appFocusSearch]="false" to turn it off.
 */
@Directive({
	selector: '[appFocusSearch]',
	standalone: true
})
export class FocusSearchDirective implements AfterViewInit {
	@Input() appFocusSearch: boolean | '' = true;

	constructor(private elementRef: ElementRef<HTMLElement>) { }

	ngAfterViewInit(): void {
		// Present without a value (`<input appFocusSearch>`) means on.
		if (this.appFocusSearch === false) return;
		this.focus();
	}

	focus(): void {
		// Next tick, so focusing does not change the view while it is being checked.
		// preventScroll: a search box lower on the page should not jump the page down.
		setTimeout(() => this.elementRef.nativeElement.focus({ preventScroll: true }));
	}
}
