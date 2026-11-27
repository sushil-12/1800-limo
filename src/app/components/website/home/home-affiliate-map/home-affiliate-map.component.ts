import { Component, AfterViewInit, OnDestroy, ViewChild, ElementRef, NgZone } from '@angular/core';
import { Subscription } from 'rxjs';
import { WebsiteService } from '../../../../services/website.service';
import { attachPlaceAutocompleteElement, clearPlaceAutocompleteDisplay } from '../../../../utils/google-place-autocomplete';

/**
 * Public, read-only affiliate map for the website homepage.
 * Based on the admin AffiliateMapPinsComponent, minus contact details / SMS / email actions.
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

	map: google.maps.Map;
	infoWindow: google.maps.InfoWindow;
	markers: google.maps.Marker[] = [];

	vehicles: any[] = [];
	selectedVehicleId: string = 'all';

	geoRadiusOptions: number[] = [25, 50, 100, 250];
	geoRadius: number = 50;
	geoPlace: any = null;
	geoMeta: any = null;
	displayedLocationsCount: number = 0;
	rawLocations: any[] = [];

	loading: boolean = false;
	loadError: boolean = false;

	private observer: IntersectionObserver | null = null;
	private initialised = false;
	private pinsSub: Subscription | null = null;

	constructor(
		private websiteService: WebsiteService,
		private ngZone: NgZone,
		private host: ElementRef<HTMLElement>,
	) { }

	ngAfterViewInit(): void {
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
		this.pinsSub?.unsubscribe();
		this.clearMarkers();
	}

	private async init(): Promise<void> {
		if (this.initialised) {
			return;
		}
		this.initialised = true;

		this.websiteService.getOurVehicles()
			.then((res: any) => { this.vehicles = res?.data || []; })
			.catch((err) => console.error('Error loading vehicle types:', err));

		const ready = await this.waitForGoogleMaps();
		if (!ready) {
			this.loadError = true;
			return;
		}
		this.createMap();
		this.initGeoAutocomplete();
		this.loadMarkers('all');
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
			scaleControl: true,
			streetViewControl: false,
			mapTypeControl: false,
			gestureHandling: 'cooperative', // don't hijack page scroll on the homepage
		});
		this.infoWindow = new google.maps.InfoWindow();
		this.map.addListener('click', () => this.infoWindow?.close());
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

	onVehicleChange(event: any): void {
		this.loadMarkers(event.value);
	}

	loadMarkers(vehicleId: string): void {
		this.pinsSub?.unsubscribe();
		this.loading = true;
		this.loadError = false;
		this.pinsSub = this.websiteService.getPublicAffiliatePins(vehicleId).subscribe({
			next: (data: any) => {
				this.loading = false;
				this.rawLocations = Array.isArray(data) ? data : [];
				this.applyPinFilteringAndRender(true);
			},
			error: (err) => {
				this.loading = false;
				this.loadError = true;
				console.error('Error fetching affiliate pins:', err);
			}
		});
	}

	onGeoPlaceSelected(place: google.maps.places.PlaceResult): void {
		const location = place?.geometry?.location;
		if (!location) {
			if (this.geoPlace) {
				this.clearGeoSearch();
			}
			return;
		}
		const viewport = place.geometry?.viewport;
		this.geoPlace = {
			label: place.formatted_address || place.name || '',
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
		this.applyPinFilteringAndRender();
	}

	setGeoRadius(radius: number): void {
		this.geoRadius = radius;
		if (this.geoPlace) {
			this.applyPinFilteringAndRender();
		}
	}

	clearGeoSearch(): void {
		this.geoPlace = null;
		this.geoMeta = null;
		if (this.geoNearInput?.nativeElement) {
			clearPlaceAutocompleteDisplay(this.geoNearInput.nativeElement);
		}
		this.applyPinFilteringAndRender(true);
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

	private applyPinFilteringAndRender(fitToAll = false): void {
		this.clearMarkers();
		if (!this.map) {
			return;
		}

		const valid = (this.rawLocations || []).filter((loc) =>
			loc.latitude != null && loc.longitude != null &&
			!isNaN(Number(loc.latitude)) && !isNaN(Number(loc.longitude))
		);

		if (!this.geoPlace) {
			this.displayedLocationsCount = valid.length;
			this.renderMarkers(valid);
			if (fitToAll) {
				this.fitTo(valid);
			}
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
			displayed = all.sort((a, b) => a._distance - b._distance).slice(0, 10);
			this.geoMeta = { fallback: true, radius_mi: this.geoRadius, in_region_count: 0, nearby_count: 0 };
		}

		this.displayedLocationsCount = displayed.length;
		this.renderMarkers(displayed);
		this.fitTo(displayed, new google.maps.LatLng(gLat, gLng));
	}

	private fitTo(locations: any[], extra?: google.maps.LatLng): void {
		if (!this.map || (!locations.length && !extra)) {
			return;
		}
		const b = new google.maps.LatLngBounds();
		if (extra) {
			b.extend(extra);
		}
		locations.forEach((loc) => b.extend(new google.maps.LatLng(Number(loc.latitude), Number(loc.longitude))));
		this.map.fitBounds(b);
		google.maps.event.addListenerOnce(this.map, 'idle', () => {
			if (this.map.getZoom() > 12) {
				this.map.setZoom(12);
			}
		});
	}

	private renderMarkers(locations: any[]): void {
		locations.forEach((location) => {
			const marker = new google.maps.Marker({
				position: { lat: Number(location.latitude), lng: Number(location.longitude) },
				map: this.map,
				title: location.company_name || 'Affiliate',
			});
			marker.addListener('click', () => {
				this.infoWindow.setContent(this.buildInfoContent(location));
				this.infoWindow.open(this.map, marker);
			});
			this.markers.push(marker);
		});
	}

	/** Affiliate-entered text is shown publicly here, so everything is escaped. */
	private buildInfoContent(loc: any): string {
		const esc = (v: any) => String(v ?? '').replace(/[&<>"']/g, (c) =>
			({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as any)[c]);
		const vehicles: string[] = Array.isArray(loc.vehicles) ? loc.vehicles : [];
		const distance = this.geoPlace && loc.distance_mi != null
			? `<span style="display:inline-block;background:#eef1f5;color:#333;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:600;margin-bottom:6px;">${esc(loc.distance_mi)} mi away</span>`
			: '';
		const chips = vehicles.map((v) =>
			`<span style="display:inline-block;background:#fff1e3;color:#8a4a0c;border-radius:999px;padding:2px 10px;font-size:12px;margin:2px;">${esc(v)}</span>`
		).join('');
		return `
			<div style="min-width:220px;max-width:280px;text-align:center;padding:2px 4px 6px;">
				${distance}
				<div style="font-size:15px;font-weight:700;color:#1a1a1a;margin-bottom:2px;">${esc(loc.company_name || 'Affiliate')}</div>
				<div style="font-size:12px;color:#666;margin-bottom:8px;">${esc(loc.affiliate_type || 'Affiliate')}</div>
				<div>${chips}</div>
			</div>`;
	}

	private clearMarkers(): void {
		this.infoWindow?.close();
		this.markers.forEach((m) => m.setMap(null));
		this.markers = [];
	}
}
