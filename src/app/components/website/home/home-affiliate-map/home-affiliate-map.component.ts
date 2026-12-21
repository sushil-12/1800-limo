import { Component, AfterViewInit, OnDestroy, ViewChild, ElementRef, NgZone, Input, Output, EventEmitter, ChangeDetectorRef, HostListener } from '@angular/core';
import { Subscription } from 'rxjs';
import { WebsiteService } from '../../../../services/website.service';
import { AiAssistantService } from '../../../../services/ai-assistant.service';
import { LocationContextService } from '../../../../services/location-context.service';
import {
	attachPlaceAutocompleteElement,
	clearPlaceAutocompleteDisplay,
	syncPlaceAutocompleteDisplay,
} from '../../../../utils/google-place-autocomplete';

/** Side-profile silhouettes for the vehicle class row (viewBox 0 0 80 30, ground at y=23). */
interface Silhouette { body: string; glass: string; wheels: { cx: number; r: number }[]; }

const SILHOUETTES: Record<string, Silhouette> = {
	sedan: {
		body: 'M5 23v-5.2c0-1.4 1-2.4 2.6-2.7l11.2-1.9 8.6-5.6c1.4-.9 3-1.4 4.7-1.4h12.4c2.2 0 4.2.8 5.8 2.3l5.4 5 9.6 1.5c2.1.4 3.4 1.8 3.4 3.8V23z',
		glass: 'M25.5 13.4l6-4c.9-.6 2-.9 3.1-.9h4.4v4.9zM42 8.5h3.4c1.6 0 3.1.6 4.3 1.7l3.1 3H42z',
		wheels: [{ cx: 19, r: 4.6 }, { cx: 61, r: 4.6 }],
	},
	suv: {
		body: 'M4 23v-8.4c0-1.3.9-2.3 2.2-2.6l9.8-2.2 6.4-5.6c.9-.8 2-1.2 3.2-1.2h28.8c1.3 0 2.4.6 3.1 1.7l4.9 7.3 9.8 1.7c1.7.3 2.8 1.6 2.8 3.3V23z',
		glass: 'M23 11.2l5-4.4c.5-.4 1.1-.6 1.7-.6H39v5zM42 6.2h12.4c.6 0 1.1.3 1.4.8l3.1 4.2H42z',
		wheels: [{ cx: 18, r: 5 }, { cx: 62, r: 5 }],
	},
	stretch: {
		body: 'M2 23v-4.6c0-1.3.9-2.2 2.3-2.4l7.7-1.2 5.4-4c.8-.6 1.8-.9 2.8-.9h38.6c1.5 0 2.9.5 4 1.4l4.4 3.5 8.6 1.2c1.7.3 2.2 1.3 2.2 2.8V23z',
		glass: 'M18.4 14.2l3.2-2.4c.5-.4 1.1-.5 1.7-.5H56v2.9z',
		wheels: [{ cx: 13, r: 4 }, { cx: 68, r: 4 }],
	},
	sprinter: {
		body: 'M4 23V7.6C4 5 5.8 3 8.4 3H55c1.6 0 3 .7 4 2l6.8 9.2 6.6 1.4c1.8.4 3 1.8 3 3.6V23z',
		glass: 'M9 7h9v6H9zM21 7h9v6h-9zM33 7h9v6h-9zM46 7h8.6c.7 0 1.3.3 1.7.9l3.7 5.1H46z',
		wheels: [{ cx: 18, r: 4.6 }, { cx: 62, r: 4.6 }],
	},
	party: {
		body: 'M3 23V5.4C3 4.1 4.1 3 5.4 3H60c1.3 0 2.4.9 2.7 2.1L64.6 12l7.8 1.8c1.8.4 3.1 2 3.1 3.9V23z',
		glass: 'M8 7h10v4.6H8zM21 7h10v4.6H21zM34 7h10v4.6H34zM47 7h10v4.6H47zM59.5 7h1l1.4 5.2h-2.4z',
		wheels: [{ cx: 15, r: 4.4 }, { cx: 63, r: 4.4 }],
	},
	coach: {
		body: 'M2 23V4.6C2 3.2 3.2 2 4.6 2h67.2c1.5 0 2.8 1.1 3 2.6L77 21v2z',
		glass: 'M6 6h64v6H6zM72 5.5h1.2l1.2 7H72z',
		wheels: [{ cx: 12, r: 4 }, { cx: 22, r: 4 }, { cx: 66, r: 4 }],
	},
};

/** Light monochrome base map: no POIs, no transit, muted labels, so only our orange pins and ring stand out. */
const MAP_STYLE: google.maps.MapTypeStyle[] = [
	{ elementType: 'geometry', stylers: [{ color: '#f2f2f2' }] },
	{ elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
	{ elementType: 'labels.text.fill', stylers: [{ color: '#7a7a7a' }] },
	{ elementType: 'labels.text.stroke', stylers: [{ color: '#f2f2f2' }] },
	{ featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#c9c9c9' }] },
	{ featureType: 'administrative.land_parcel', stylers: [{ visibility: 'off' }] },
	{ featureType: 'administrative.neighborhood', stylers: [{ visibility: 'off' }] },
	{ featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#4a4a4a' }] },
	{ featureType: 'poi', stylers: [{ visibility: 'off' }] },
	{ featureType: 'transit', stylers: [{ visibility: 'off' }] },
	{ featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
	{ featureType: 'road', elementType: 'labels', stylers: [{ visibility: 'off' }] },
	{ featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#e0e0e0' }] },
	{ featureType: 'road.highway', elementType: 'labels', stylers: [{ visibility: 'simplified' }] },
	{ featureType: 'road.highway', elementType: 'labels.text.fill', stylers: [{ color: '#9a9a9a' }] },
	{ featureType: 'water', elementType: 'geometry', stylers: [{ color: '#dcdcdc' }] },
	{ featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#a0a0a0' }] },
];

const ORANGE = '#F3933D';
const INK = '#1A1A1A';
export const PHONE_DISPLAY = '1-800-LIMO-COM';
export const PHONE_TEL = '+18005466266';

/**
 * Font Awesome 6 Free "location-dot" (solid), viewBox 0 0 384 512.
 * Icon by Font Awesome, https://fontawesome.com — CC BY 4.0.
 */
const FA_LOCATION_DOT = 'M215.7 499.2C267 435 384 279.4 384 192C384 86 298 0 192 0S0 86 0 192c0 87.4 117 243 168.3 307.2c12.3 15.3 35.1 15.3 47.4 0z';

/**
 * Partner pin: the classic map-marker shape in brand orange with a white centre dot,
 * thin white outline and a soft shadow. The active pin (hovered row / pin) turns dark and grows.
 */
function pinSvg(active: boolean): google.maps.Icon {
	const fill = active ? INK : ORANGE;
	const dot = active ? ORANGE : '#FFFFFF';
	const w = active ? 34 : 26;
	const h = Math.round(w * (560 / 432));
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="-24 -16 432 560">`
		+ '<defs><filter id="s" x="-30%" y="-20%" width="160%" height="150%">'
		+ '<feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#000" flood-opacity="0.3"/></filter></defs>'
		+ `<path d="${FA_LOCATION_DOT}" fill="${fill}" stroke="#FFFFFF" stroke-width="28" stroke-linejoin="round" filter="url(#s)"/>`
		+ `<circle cx="192" cy="192" r="70" fill="${dot}"/>`
		+ '</svg>';
	return {
		url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
		scaledSize: new google.maps.Size(w, h),
		// Tip of the marker sits on the location.
		anchor: new google.maps.Point(w / 2, Math.round(h * ((511 + 16) / 560))),
	};
}

function pickupSvg(): google.maps.Icon {
	const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20">'
		+ `<circle cx="10" cy="10" r="8" fill="${INK}" stroke="#FFFFFF" stroke-width="4"/></svg>`;
	return {
		url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
		scaledSize: new google.maps.Size(20, 20),
		anchor: new google.maps.Point(10, 10),
	};
}

export interface AffiliateRow {
	key: number;
	title: string;
	sub: string;
	distance: string | null;
	loc: any;
}

/**
 * Public, read-only affiliate coverage map for the website homepage.
 * Full-bleed dark map with one floating panel (desktop) or a bottom sheet (mobile).
 * The map (and its API calls) only initialise once the section scrolls near the viewport.
 */
@Component({
	selector: 'app-home-affiliate-map',
	templateUrl: './home-affiliate-map.component.html',
	styleUrls: ['./home-affiliate-map.component.scss']
})
export class HomeAffiliateMapComponent implements AfterViewInit, OnDestroy {
	@ViewChild('mapEl') mapEl!: ElementRef<HTMLDivElement>;
	@ViewChild('geoNearInput') geoNearInput!: ElementRef<HTMLInputElement>;
	@ViewChild('resultsList') resultsList?: ElementRef<HTMLElement>;
	@ViewChild('classesEl') classesEl?: ElementRef<HTMLElement>;

	/** Vehicle-class row scrolling: arrow visibility and mouse drag state. */
	canScrollPrev = false;
	canScrollNext = false;
	dragMoved = false;
	private dragStartX = 0;
	private dragStartScroll = 0;
	private dragging = false;

	/**
	 * 'public' (homepage): visitor-facing copy, "Get a quote" on each row.
	 * 'admin' (See All Affiliates On Map): affiliate names, full list without a pickup, and
	 * SMS / Call / Email actions on each row instead of the quote button.
	 */
	@Input() mode: 'public' | 'admin' = 'public';

	/** Optional vehicle-class source; defaults to the public vehicle types. The admin page passes its own listing. */
	@Input() vehiclesSource?: () => Promise<any>;

	/** Emitted from a row's "Get a quote" so the page can take the visitor to the quote form. */
	@Output() quoteRequested = new EventEmitter<{ affiliate: any; place: any; vehicleId: string }>();

	/** Admin mode: a row's SMS / Email action. 'Phone' means SMS, matching the admin contact modal. */
	@Output() contactRequested = new EventEmitter<{ affiliate: any; channel: 'Phone' | 'Email'; place: any }>();

	get isAdmin(): boolean {
		return this.mode === 'admin';
	}

	/** "partner" on the website, "affiliate" for admins. */
	get noun(): string {
		return this.isAdmin ? 'affiliate' : 'partner';
	}

	readonly phoneDisplay = PHONE_DISPLAY;
	readonly phoneTel = PHONE_TEL;

	map: google.maps.Map | null = null;
	private markers: google.maps.Marker[] = [];
	private pickupMarker: google.maps.Marker | null = null;
	private radiusCircle: google.maps.Circle | null = null;

	vehicles: any[] = [];
	selectedVehicleId: string = 'all';

	geoRadiusOptions: number[] = [25, 50, 100, 250];
	geoRadius: number = 50;
	geoPlace: any = null;
	geoMeta: any = null;
	rawLocations: any[] = [];
	rows: AffiliateRow[] = [];
	activeKey: number | null = null;

	/** "Use my location" in progress, and the message to show if it fails. */
	locating: boolean = false;
	locateError: string = '';

	loading: boolean = false;
	/** Shimmer states: map tiles, vehicle tiles, and the first pins response. */
	mapLoading: boolean = true;
	vehiclesLoading: boolean = true;
	pinsLoaded: boolean = false;
	private mapLoadingTimer: ReturnType<typeof setTimeout> | null = null;
	/** Pins API failed: there's nothing to show but the phone number. */
	dataError: boolean = false;
	/** Google Maps failed to load or render: the list still works. */
	mapError: boolean = false;

	private observer: IntersectionObserver | null = null;
	private viewObserver: IntersectionObserver | null = null;
	private initialised = false;
	private pinsSub: Subscription | null = null;
	private dropNext = true;
	/** Set when the pickup came from the visitor's location: pick the tightest radius that has partners. */
	private autoRadiusPending = false;
	private readonly reducedMotion = typeof window !== 'undefined'
		&& !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	constructor(
		private websiteService: WebsiteService,
		private assistant: AiAssistantService,
		private locationContext: LocationContextService,
		private ngZone: NgZone,
		private cdr: ChangeDetectorRef,
		private host: ElementRef<HTMLElement>,
	) { }

	ngAfterViewInit(): void {
		if (!this.isAdmin) {
			this.watchInView(); // Ask AI launcher only exists on the website
		}
		if (typeof IntersectionObserver === 'undefined') {
			this.init();
			return;
		}
		this.observer = new IntersectionObserver((entries) => {
			if (entries.some((e) => e.isIntersecting)) {
				this.observer?.disconnect();
				this.observer = null;
				this.ngZone.run(() => this.init());
			}
		}, { rootMargin: '300px 0px' });
		this.observer.observe(this.host.nativeElement);
	}

	ngOnDestroy(): void {
		this.observer?.disconnect();
		this.viewObserver?.disconnect();
		document.body.classList.remove('limo-map-in-view');
		this.pinsSub?.unsubscribe();
		this.clearOverlays();
		this.stopMapShimmer();
	}

	/**
	 * While this section is on screen, flag <body> so the floating Ask AI launcher steps aside
	 * on touch / narrow screens (where it would sit on top of the bottom sheet's controls).
	 * The sheet offers its own "Ask AI" link instead.
	 */
	private watchInView(): void {
		if (typeof IntersectionObserver === 'undefined' || typeof document === 'undefined') {
			return;
		}
		this.viewObserver = new IntersectionObserver((entries) => {
			const visible = entries.some((e) => e.isIntersecting);
			document.body.classList.toggle('limo-map-in-view', visible);
		}, { threshold: 0.15 });
		this.viewObserver.observe(this.host.nativeElement);
	}

	private async init(): Promise<void> {
		if (this.initialised) {
			return;
		}
		this.initialised = true;
		this.mapLoading = true;
		this.vehiclesLoading = !this.vehicles.length;

		(this.vehiclesSource ? this.vehiclesSource() : this.websiteService.getOurVehicles())
			.then((res: any) => {
				this.vehicles = res?.data || [];
				this.vehiclesLoading = false;
				// Measure once the tiles have rendered.
				setTimeout(() => this.updateClassScroll(), 0);
			})
			.catch((err) => {
				this.vehiclesLoading = false;
				console.error('Error loading vehicle types:', err);
			});

		// Pins load independently of Google Maps so the list survives a map failure.
		this.loadMarkers('all');

		const ready = await this.waitForGoogleMaps();
		if (!ready) {
			this.mapError = true;
			return;
		}
		try {
			this.createMap();
		} catch (e) {
			console.error('Affiliate map failed to render:', e);
			this.mapError = true;
		}
		this.initGeoAutocomplete();
		this.applyPinFilteringAndRender(true);
		if (!this.isAdmin) {
			void this.tryAutoLocate(); // admins search anywhere; don't pin them to where they sit
		}
	}

	// ----- Current location -----

	/**
	 * Opens the map on the visitor's area when the browser has already granted location
	 * (e.g. they used "current location" in the quote form). Never triggers a permission prompt.
	 */
	private async tryAutoLocate(): Promise<void> {
		const pos = await this.locationContext.getGrantedPosition();
		if (!pos || this.geoPlace) {
			return; // unknown, or the visitor already typed a pickup
		}
		await this.setPlaceFromPosition(pos.latitude, pos.longitude);
	}

	/** "Use my location" button: this one may prompt, because the visitor asked for it. */
	useMyLocation(): void {
		this.locateError = '';
		if (typeof navigator === 'undefined' || !navigator.geolocation) {
			this.locateError = "Your browser can't share its location. Type a city or address instead.";
			return;
		}
		this.locating = true;
		navigator.geolocation.getCurrentPosition(
			(pos) => this.ngZone.run(async () => {
				const { latitude, longitude } = pos.coords;
				this.locationContext.rememberPosition(latitude, longitude);
				await this.setPlaceFromPosition(latitude, longitude);
				this.locating = false;
			}),
			(err) => this.ngZone.run(() => {
				this.locating = false;
				this.locateError = err.code === err.PERMISSION_DENIED
					? 'Location is blocked for this site. Type a city or address instead.'
					: "We couldn't find your location. Type a city or address instead.";
			}),
			{ enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60 * 1000 }
		);
	}

	private async setPlaceFromPosition(lat: number, lng: number): Promise<void> {
		const geo = await this.reverseGeocodeCity(lat, lng);
		this.geoPlace = {
			label: geo.label || 'Your location',
			short: geo.city || 'you',
			lat,
			lng,
			bounds: null,
			isCurrent: true,
		};
		const input = this.geoNearInput?.nativeElement;
		if (input) {
			input.value = geo.label || 'Current location';
			syncPlaceAutocompleteDisplay(input);
		}
		this.autoRadiusPending = true;
		this.dropNext = true;
		if (this.rawLocations.length) {
			this.pickAutoRadius();
		}
		this.applyPinFilteringAndRender();
	}

	/** City-level label ("Chicago, IL") for the field and the copy, not the street address. */
	private reverseGeocodeCity(lat: number, lng: number): Promise<{ city: string; label: string }> {
		const empty = { city: '', label: '' };
		if (typeof google === 'undefined' || !google.maps?.Geocoder) {
			return Promise.resolve(empty);
		}
		return new Promise((resolve) => {
			new google.maps.Geocoder().geocode({ location: { lat, lng } }, (results, status) => {
				if (status !== 'OK' || !results?.length) {
					resolve(empty);
					return;
				}
				this.locationContext.rememberGeocodeResult(lat, lng, results[0]);
				const comps = results[0].address_components || [];
				const find = (type: string) => comps.find((c) => c.types.includes(type));
				const city = (find('locality') || find('postal_town') || find('administrative_area_level_2'))?.long_name || '';
				const region = find('administrative_area_level_1')?.short_name || '';
				resolve({ city, label: [city, region].filter(Boolean).join(', ') });
			});
		});
	}

	/** Smallest radius option that has at least one partner, so a located visitor never opens on an empty ring. */
	private pickAutoRadius(): void {
		this.autoRadiusPending = false;
		if (!this.geoPlace) {
			return;
		}
		const { lat, lng } = this.geoPlace;
		const distances = this.validLocations()
			.map((loc) => this.calculateDistanceInMiles(lat, lng, Number(loc.latitude), Number(loc.longitude)));
		const fit = this.geoRadiusOptions.find((r) => distances.some((d) => d <= r));
		this.geoRadius = fit ?? this.geoRadiusOptions[this.geoRadiusOptions.length - 1];
	}

	/** Maps script is loaded with loading=async, so google.maps.Map may not exist yet. */
	private async waitForGoogleMaps(retries = 50): Promise<boolean> {
		for (let i = 0; i < retries; i++) {
			if (typeof google !== 'undefined' && google.maps) {
				const gmaps = google.maps as any;
				if (typeof gmaps.importLibrary === 'function') {
					try {
						await gmaps.importLibrary('maps');
						await gmaps.importLibrary('marker');
					} catch (e) {
						console.error('Google Maps import failed:', e);
					}
				}
				if (typeof google.maps.Map === 'function') {
					return true;
				}
			}
			await new Promise((r) => setTimeout(r, 200));
		}
		return false;
	}

	private createMap(): void {
		this.map = new google.maps.Map(this.mapEl.nativeElement, {
			zoom: 4,
			center: new google.maps.LatLng(39.5, -98.35), // continental US
			styles: MAP_STYLE,
			backgroundColor: '#eeeeee',
			disableDefaultUI: true,
			zoomControl: true,
			zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_TOP }, // keep bottom-right clear for Ask AI
			clickableIcons: false,
			// Homepage: don't hijack page scroll. Admin: the map is the page, so zoom with the wheel.
			gestureHandling: this.isAdmin ? 'greedy' : 'cooperative',
		});
		google.maps.event.addListenerOnce(this.map, 'tilesloaded', () => this.ngZone.run(() => this.stopMapShimmer()));
		// Never leave the map covered if the tiles are slow or the event doesn't fire.
		this.mapLoadingTimer = setTimeout(() => this.stopMapShimmer(), 6000);
	}

	private stopMapShimmer(): void {
		this.mapLoading = false;
		if (this.mapLoadingTimer) {
			clearTimeout(this.mapLoadingTimer);
			this.mapLoadingTimer = null;
		}
	}

	retryMap(): void {
		this.mapError = false;
		this.initialised = false;
		this.clearOverlays();
		this.map = null;
		this.pinsSub?.unsubscribe();
		this.init();
	}

	private initGeoAutocomplete(): void {
		if (!this.geoNearInput?.nativeElement) {
			return;
		}
		void attachPlaceAutocompleteElement(
			this.geoNearInput.nativeElement,
			{},
			(place) => this.ngZone.run(() => this.onGeoPlaceSelected(place))
		);
	}

	// ----- Vehicle class row -----

	silhouetteFor(vehicle: any): Silhouette {
		const n = String(vehicle?.vehicle_name || '').toLowerCase();
		if (n.includes('party')) { return SILHOUETTES['party']; }
		if (n.includes('coach') || n.includes('motor') || n.includes('bus')) { return SILHOUETTES['coach']; }
		if (n.includes('sprinter') || n.includes('van') || n.includes('shuttle')) { return SILHOUETTES['sprinter']; }
		if (n.includes('stretch') || n.includes('limo')) { return SILHOUETTES['stretch']; }
		if (n.includes('suv') || n.includes('escalade') || n.includes('suburban')) { return SILHOUETTES['suv']; }
		return SILHOUETTES['sedan'];
	}

	// ----- Vehicle row scrolling (arrows, mouse wheel, drag) -----

	@HostListener('window:resize')
	updateClassScroll(): void {
		const el = this.classesEl?.nativeElement;
		if (!el) {
			this.canScrollPrev = this.canScrollNext = false;
			return;
		}
		this.canScrollPrev = el.scrollLeft > 4;
		this.canScrollNext = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
	}

	scrollClasses(direction: 1 | -1): void {
		const el = this.classesEl?.nativeElement;
		if (!el) {
			return;
		}
		el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: this.reducedMotion ? 'auto' : 'smooth' });
	}

	/** A vertical mouse wheel over the row scrolls it sideways (only while there's room to scroll). */
	onClassesWheel(event: WheelEvent): void {
		const el = this.classesEl?.nativeElement;
		if (!el || Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
			return; // trackpads already scroll horizontally
		}
		const atStart = el.scrollLeft <= 0 && event.deltaY < 0;
		const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 && event.deltaY > 0;
		if (atStart || atEnd) {
			return; // let the page scroll
		}
		event.preventDefault();
		el.scrollLeft += event.deltaY;
	}

	onDragStart(event: PointerEvent): void {
		if (event.pointerType !== 'mouse' || event.button !== 0 || !this.classesEl) {
			return; // touch scrolls natively
		}
		this.dragging = true;
		this.dragMoved = false;
		this.dragStartX = event.clientX;
		this.dragStartScroll = this.classesEl.nativeElement.scrollLeft;
	}

	onDragMove(event: PointerEvent): void {
		if (!this.dragging || !this.classesEl) {
			return;
		}
		const dx = event.clientX - this.dragStartX;
		if (!this.dragMoved && Math.abs(dx) > 5) {
			this.dragMoved = true;
		}
		if (this.dragMoved) {
			event.preventDefault();
			this.classesEl.nativeElement.scrollLeft = this.dragStartScroll - dx;
		}
	}

	onDragEnd(): void {
		this.dragging = false;
		// The click that ends a drag must not toggle a tile; clear the flag after it fires.
		setTimeout(() => (this.dragMoved = false), 0);
	}

	onClassClick(id: any): void {
		if (this.dragMoved) {
			return;
		}
		this.selectVehicle(id);
	}

	/** "Mid-Size Sedan X - Not in all cities" → "Mid-Size Sedan X" for the tiles and the copy. */
	shortVehicleName(vehicle: any): string {
		return String(vehicle?.vehicle_name || '').split(/\s+[-–(]\s*/)[0].trim();
	}

	get selectedVehicleName(): string {
		const v = this.vehicles.find((x) => String(x.ID) === String(this.selectedVehicleId));
		return v ? this.shortVehicleName(v) : '';
	}

	/** "a", "a Sedan", "an SUV": for the empty-state sentence. */
	get vehicleArticle(): string {
		const name = this.selectedVehicleName;
		if (!name) {
			return 'a';
		}
		const first = name.split(/\s+/)[0];
		const isAcronym = first.length > 1 && first === first.toUpperCase();
		const an = isAcronym ? 'AEFHILMNORSX'.includes(first[0]) : /^[aeiou]/i.test(first);
		return `${an ? 'an' : 'a'} ${name}`;
	}

	selectVehicle(id: any): void {
		const next = String(id) === String(this.selectedVehicleId) ? 'all' : String(id);
		this.selectedVehicleId = next;
		this.loadMarkers(next);
	}

	loadMarkers(vehicleId: string): void {
		this.pinsSub?.unsubscribe();
		this.loading = true;
		this.dataError = false;
		this.pinsSub = this.websiteService.getPublicAffiliatePins(vehicleId).subscribe({
			next: (res: any) => {
				this.loading = false;
				const data = Array.isArray(res) ? res : res?.data;
				if (!Array.isArray(data) || (res?.success === false && !data.length)) {
					// e.g. { success: false, message: 'User session has expired!' }
					this.dataError = true;
					this.rows = [];
					this.clearOverlays();
					return;
				}
				this.rawLocations = data;
				this.pinsLoaded = true;
				this.dropNext = true;
				if (this.autoRadiusPending) {
					this.pickAutoRadius();
				}
				this.applyPinFilteringAndRender(true);
			},
			error: (err) => {
				this.loading = false;
				this.dataError = true;
				this.rows = [];
				this.clearOverlays();
				console.error('Error fetching affiliate pins:', err);
			}
		});
	}

	// ----- Pickup search -----

	onGeoPlaceSelected(place: google.maps.places.PlaceResult): void {
		const location = place?.geometry?.location;
		if (!location) {
			if (this.geoPlace) {
				this.clearGeoSearch();
			}
			return;
		}
		this.autoRadiusPending = false;
		this.locateError = '';
		const viewport = place.geometry?.viewport;
		const label = place.formatted_address || place.name || '';
		this.geoPlace = {
			label,
			short: place.name || label.split(',')[0] || label,
			lat: location.lat(),
			lng: location.lng(),
			bounds: viewport
				? {
					ne_lat: viewport.getNorthEast().lat(),
					ne_lng: viewport.getNorthEast().lng(),
					sw_lat: viewport.getSouthWest().lat(),
					sw_lng: viewport.getSouthWest().lng(),
				}
				: null,
		};
		this.dropNext = true;
		this.applyPinFilteringAndRender();
	}

	setGeoRadius(radius: number): void {
		this.geoRadius = radius;
		if (this.geoPlace) {
			this.applyPinFilteringAndRender();
		}
	}

	/**
	 * The smallest wider radius that actually reaches the nearest partner, for the empty-state
	 * "Expand" action. Null when even 250 mi won't help, so we only offer the phone number.
	 */
	get expandRadius(): number | null {
		const nearest = this.rows[0]?.loc?._distance;
		if (nearest == null) {
			return null;
		}
		return this.geoRadiusOptions.find((r) => r > this.geoRadius && nearest <= r) ?? null;
	}

	clearGeoSearch(): void {
		this.geoPlace = null;
		this.geoMeta = null;
		this.autoRadiusPending = false;
		this.locateError = '';
		if (this.geoNearInput?.nativeElement) {
			clearPlaceAutocompleteDisplay(this.geoNearInput.nativeElement);
		}
		this.applyPinFilteringAndRender(true);
	}

	// ----- Results -----

	get totalPartners(): number {
		return this.validLocations().length;
	}

	get nearestRow(): AffiliateRow | null {
		return this.rows[0] || null;
	}

	contact(row: AffiliateRow, channel: 'Phone' | 'Email'): void {
		this.contactRequested.emit({ affiliate: row.loc, channel, place: this.geoPlace });
	}

	/** Digits for a tel: link; null when the affiliate has no phone saved. */
	telFor(row: AffiliateRow): string | null {
		const raw = String(row.loc?.mobile || row.loc?.phone || '').replace(/[^\d+]/g, '');
		return raw || null;
	}

	requestQuote(row: AffiliateRow): void {
		this.quoteRequested.emit({ affiliate: row.loc, place: this.geoPlace, vehicleId: this.selectedVehicleId });
	}

	openAssistant(): void {
		this.assistant.open();
	}

	setActive(key: number | null): void {
		if (this.activeKey === key) {
			return;
		}
		const prev = this.activeKey;
		this.activeKey = key;
		if (!this.map) {
			return;
		}
		if (prev != null && this.markers[prev]) {
			this.markers[prev].setIcon(pinSvg(false));
			this.markers[prev].setZIndex(1);
		}
		if (key != null && this.markers[key]) {
			this.markers[key].setIcon(pinSvg(true));
			this.markers[key].setZIndex(1000);
		}
	}

	focusRow(row: AffiliateRow): void {
		this.setActive(row.key);
		if (this.map && this.markers[row.key]) {
			this.map.panTo(this.markers[row.key].getPosition()!);
		}
	}

	private validLocations(): any[] {
		return (this.rawLocations || []).filter((loc) =>
			loc.latitude != null && loc.longitude != null &&
			!isNaN(Number(loc.latitude)) && !isNaN(Number(loc.longitude))
		);
	}

	private calculateDistanceInMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
		const toRad = (x: number) => (x * Math.PI) / 180;
		const R = 3958.8;
		const dLat = toRad(lat2 - lat1);
		const dLon = toRad(lon2 - lon1);
		const a = Math.sin(dLat / 2) ** 2 +
			Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
		return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
	}

	/** City first when the API sends it; the operator's name otherwise. */
	private rowTitle(loc: any): string {
		if (this.isAdmin) {
			const name = loc.affiliate_name || loc.company_name || 'Affiliate';
			return loc.affiliate_type ? `${name} (${loc.affiliate_type})` : name;
		}
		const city = [loc.city, loc.state].filter(Boolean).join(', ');
		return city || loc.affiliate_name || loc.company_name || 'Partner';
	}

	/** `vehicles` arrives as an array or a comma-separated string depending on the endpoint. */
	private vehicleTypes(loc: any): string[] {
		const v = loc?.vehicles;
		if (Array.isArray(v)) {
			return v.map((x) => String(x).trim()).filter(Boolean);
		}
		if (typeof v === 'string') {
			return v.split(',').map((x) => x.trim()).filter(Boolean);
		}
		return [];
	}

	private rowSub(loc: any): string {
		if (this.isAdmin) {
			const where = [loc.city, loc.state].filter(Boolean).join(', ');
			const source = loc.match_source === 'badge_city' ? 'By badge city'
				: loc.match_source === 'address' ? 'By address'
				: loc.match_source === 'both' ? 'Address & badge city' : '';
			const types = this.vehicleTypes(loc);
			const vehicles = types.length > 2 ? `${types.slice(0, 2).join(', ')} +${types.length - 2} more` : types.join(', ');
			return [where, source, vehicles || loc.mobile].filter(Boolean).join(' · ') || 'Affiliate';
		}
		const count = Number(loc.vehicle_count);
		const types = this.vehicleTypes(loc);
		if (count > 0) {
			return `${count} ${count === 1 ? 'vehicle' : 'vehicles'} available`;
		}
		if (types.length) {
			const shown = types.slice(0, 3).join(', ');
			return types.length > 3 ? `${shown} +${types.length - 3} more` : shown;
		}
		return loc.affiliate_type || 'Local operator';
	}

	private toRow(loc: any, i: number): AffiliateRow {
		return {
			key: i,
			title: this.rowTitle(loc),
			sub: this.rowSub(loc),
			distance: loc.distance_mi != null ? `${Math.round(loc.distance_mi).toLocaleString('en-US')} mi` : null,
			loc,
		};
	}

	private applyPinFilteringAndRender(fitToAll = false): void {
		const valid = this.validLocations();
		this.activeKey = null;

		if (!this.geoPlace) {
			this.geoMeta = null;
			this.rows = valid.map((loc, i) => this.toRow(loc, i));
			this.renderOverlays(valid, fitToAll);
			return;
		}

		const { lat: gLat, lng: gLng, bounds } = this.geoPlace;
		const inRegion: any[] = [];
		const nearby: any[] = [];
		const all: any[] = [];

		valid.forEach((loc) => {
			const lat = Number(loc.latitude);
			const lng = Number(loc.longitude);
			const dist = this.calculateDistanceInMiles(gLat, gLng, lat, lng);
			const isInRegion = bounds
				? (lat >= bounds.sw_lat && lat <= bounds.ne_lat && lng >= bounds.sw_lng && lng <= bounds.ne_lng)
				: dist <= this.geoRadius;
			const item = { ...loc, _distance: dist, distance_mi: Math.round(dist * 10) / 10, in_region: isInRegion };
			all.push(item);
			if (isInRegion) {
				inRegion.push(item);
			} else if (dist <= this.geoRadius) {
				nearby.push(item);
			}
		});

		let displayed: any[];
		if (inRegion.length + nearby.length > 0) {
			displayed = [...inRegion, ...nearby].sort((a, b) => a._distance - b._distance);
			this.geoMeta = { fallback: false, radius_mi: this.geoRadius, in_region_count: inRegion.length, nearby_count: nearby.length };
		} else {
			// Nothing in range: show the closest few so the visitor knows how far the gap is.
			displayed = all.sort((a, b) => a._distance - b._distance).slice(0, this.isAdmin ? 10 : 3);
			this.geoMeta = { fallback: true, radius_mi: this.geoRadius, in_region_count: 0, nearby_count: 0 };
		}

		this.rows = displayed.map((loc, i) => this.toRow(loc, i));
		this.renderOverlays(displayed, false);
		this.resultsList?.nativeElement.scrollTo?.({ top: 0 });
	}

	// ----- Map overlays -----

	private renderOverlays(locations: any[], fitToAll: boolean): void {
		this.clearOverlays();
		if (!this.map) {
			return;
		}
		const drop = this.dropNext && !this.reducedMotion && locations.length <= 40;
		this.dropNext = false;

		locations.forEach((loc, i) => {
			const marker = new google.maps.Marker({
				position: { lat: Number(loc.latitude), lng: Number(loc.longitude) },
				map: this.map!,
				title: this.rowTitle(loc),
				icon: pinSvg(false),
				zIndex: 1,
				animation: drop ? google.maps.Animation.DROP : undefined,
			});
			marker.addListener('mouseover', () => this.ngZone.run(() => this.setActive(i)));
			marker.addListener('mouseout', () => this.ngZone.run(() => this.setActive(null)));
			marker.addListener('click', () => this.ngZone.run(() => this.revealRow(i)));
			this.markers.push(marker);
		});

		if (this.geoPlace) {
			const center = new google.maps.LatLng(this.geoPlace.lat, this.geoPlace.lng);
			this.pickupMarker = new google.maps.Marker({
				position: center, map: this.map, icon: pickupSvg(), zIndex: 2000, clickable: false,
				title: this.geoPlace.label,
			});
			this.radiusCircle = new google.maps.Circle({
				map: this.map,
				center,
				radius: this.geoRadius * 1609.344,
				strokeColor: ORANGE,
				strokeOpacity: 1,
				strokeWeight: 1.5,
				fillColor: ORANGE,
				fillOpacity: 0.05,
				clickable: false,
			});
			// Zoom to the ring. When nothing is inside it, widen to the nearest partners only if they're
			// within reach (≤ 250 mi); otherwise stay on the pickup instead of zooming out to another continent.
			const b = this.radiusCircle.getBounds() || new google.maps.LatLngBounds(center, center);
			if (this.geoMeta?.fallback) {
				const maxRadius = this.geoRadiusOptions[this.geoRadiusOptions.length - 1];
				locations
					.filter((loc) => loc._distance <= maxRadius)
					.forEach((loc) => b.extend(new google.maps.LatLng(Number(loc.latitude), Number(loc.longitude))));
			}
			this.map.fitBounds(b, this.fitPadding());
			return;
		}

		if (fitToAll && locations.length) {
			const b = new google.maps.LatLngBounds();
			locations.forEach((loc) => b.extend(new google.maps.LatLng(Number(loc.latitude), Number(loc.longitude))));
			this.map.fitBounds(b, this.fitPadding());
			google.maps.event.addListenerOnce(this.map, 'idle', () => {
				if ((this.map?.getZoom() ?? 0) > 12) {
					this.map?.setZoom(12);
				}
			});
		}
	}

	/** Keep fitted content clear of the floating panel (desktop) or the sheet edge (mobile). */
	private fitPadding(): google.maps.Padding {
		const desktop = typeof window !== 'undefined' && window.innerWidth >= 992;
		return desktop
			? { top: 48, right: 72, bottom: 48, left: 520 }
			: { top: 24, right: 24, bottom: 40, left: 24 };
	}

	private revealRow(key: number): void {
		this.setActive(key);
		this.cdr.detectChanges();
		const el = this.host.nativeElement.querySelector(`[data-row="${key}"]`) as HTMLElement | null;
		el?.scrollIntoView({ block: 'nearest', behavior: this.reducedMotion ? 'auto' : 'smooth' });
	}

	private clearOverlays(): void {
		this.markers.forEach((m) => m.setMap(null));
		this.markers = [];
		this.pickupMarker?.setMap(null);
		this.pickupMarker = null;
		this.radiusCircle?.setMap(null);
		this.radiusCircle = null;
	}

	trackRow(_: number, row: AffiliateRow): number {
		return row.key;
	}
}
