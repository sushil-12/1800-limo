import { Injectable } from '@angular/core';
import { combineLatest, from, Observable, of } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';

import { AffiliateService } from '../../../../services/affiliate.service';
import { AirportIndexService, AirportRecord, distanceInMeters } from '../../../../services/airport-index.service';
import { WebsiteService } from '../../../../services/website.service';
import { isAffiliateDriver } from '../../../../utils/affiliate-driver';

export interface TripPickup {
	address: string;
	latitude: number;
	longitude: number;
}

/** `value` is in meters / seconds, as the quote API expects. */
export interface TripRoute {
	distance: { text: string; value: number };
	duration: { text: string; value: number };
}

/** One way trip from the company address to the nearest airport. */
export interface SampleTrip {
	pickup: TripPickup;
	airport: AirportRecord;
	route: TripRoute;
}

const METERS_PER_MILE = 1609.344;
/** Roads are longer than the straight line; used only when Google has no route. */
const ROAD_FACTOR = 1.3;
const FALLBACK_METERS_PER_SECOND = 13;

@Injectable({ providedIn: 'root' })
export class SampleTripService {
	constructor(
		private affiliateService: AffiliateService,
		private websiteService: WebsiteService,
		private airportIndex: AirportIndexService
	) { }

	/** Null when the company has no saved address. */
	getTrip(accountId: number, vehicleTypeId: number): Observable<SampleTrip | null> {
		// The bank detail API also returns the owner's bank account and SSN: never load it for a driver.
		const pickup$ = isAffiliateDriver()
			? this.pickupFromMapPins(accountId, vehicleTypeId)
			: this.pickupFromCompanyAddress(accountId);

		return pickup$.pipe(
			switchMap((pickup) => {
				if (!pickup) return of(null);
				return this.airportIndex.findNearest(pickup.latitude, pickup.longitude).pipe(
					switchMap((airport) => airport
						? combineLatest([of(airport), from(this.drivingRoute(pickup, airport))])
						: of(null)),
					map((result) => result && { pickup, airport: result[0], route: result[1] })
				);
			})
		);
	}

	/** Company address of the Stripe Banking step. */
	private pickupFromCompanyAddress(accountId: number): Observable<TripPickup | null> {
		return this.affiliateService.getBankOfAffiliate(accountId).pipe(
			map((response: any) => toPickup(response?.data?.bankinfo))
		);
	}

	private pickupFromMapPins(accountId: number, vehicleTypeId: number): Observable<TripPickup | null> {
		return this.websiteService.getPublicAffiliatePins(vehicleTypeId).pipe(
			map((response: any) => {
				const pins: any[] = Array.isArray(response) ? response : response?.data || [];
				return toPickup(pins.find(({ id }) => !!id && Number(id) === Number(accountId)));
			}),
			switchMap((pickup) => pickup
				? from(this.addressOf(pickup)).pipe(map((address) => ({ ...pickup, address })))
				: of(null))
		);
	}

	/** The pins have coordinates only. */
	private async addressOf({ latitude, longitude }: TripPickup): Promise<string> {
		try {
			const { Geocoder } = await google.maps.importLibrary('geocoding') as google.maps.GeocodingLibrary;
			const { results } = await new Geocoder().geocode({ location: { lat: latitude, lng: longitude } });
			return results[0]?.formatted_address || '';
		} catch {
			return '';
		}
	}

	private async drivingRoute(pickup: TripPickup, airport: AirportRecord): Promise<TripRoute> {
		try {
			const { DistanceMatrixService } = await google.maps.importLibrary('routes') as google.maps.RoutesLibrary;
			const response = await new DistanceMatrixService().getDistanceMatrix({
				origins: [{ lat: pickup.latitude, lng: pickup.longitude }],
				destinations: [{ lat: airport.lat, lng: airport.long }],
				travelMode: google.maps.TravelMode.DRIVING,
				unitSystem: google.maps.UnitSystem.IMPERIAL
			});
			const element = response.rows[0]?.elements[0];
			if (element?.status === 'OK') {
				return { distance: element.distance, duration: element.duration };
			}
		} catch (error) {
			console.error('No driving route for the sample trip', error);
		}
		return estimatedRoute(pickup, airport);
	}
}

function toPickup(location: any): TripPickup | null {
	const latitude = Number(location?.latitude);
	const longitude = Number(location?.longitude);
	return latitude && longitude ? { address: location.address || '', latitude, longitude } : null;
}

function estimatedRoute(pickup: TripPickup, airport: AirportRecord): TripRoute {
	const meters = Math.round(distanceInMeters(pickup.latitude, pickup.longitude, airport.lat, airport.long) * ROAD_FACTOR);
	const seconds = Math.round(meters / FALLBACK_METERS_PER_SECOND);
	return {
		distance: { text: `${(meters / METERS_PER_MILE).toFixed(1)} mi`, value: meters },
		duration: { text: `${Math.round(seconds / 60)} mins`, value: seconds }
	};
}
