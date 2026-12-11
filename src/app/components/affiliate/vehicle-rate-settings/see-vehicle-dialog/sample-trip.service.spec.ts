import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';

import { AffiliateService } from '../../../../services/affiliate.service';
import { AirportIndexService } from '../../../../services/airport-index.service';
import { WebsiteService } from '../../../../services/website.service';
import { SampleTripService } from './sample-trip.service';

describe('SampleTripService', () => {
	const MDW = { id: 9, code: 'MDW', name: 'Chicago Midway Intl', city: 'Chicago', country: 'United States', lat: 41.785972, long: -87.752417 };
	const BROOKFIELD = { address: '4217 Oak Ave', latitude: '41.8139', longitude: '-87.8473' };

	let bank: jasmine.Spy;
	let pins: jasmine.Spy;

	function trip(roleName: string, bankinfo: any = BROOKFIELD) {
		bank = jasmine.createSpy().and.returnValue(of({ data: { bankinfo } }));
		pins = jasmine.createSpy().and.returnValue(of([{ ...BROOKFIELD, id: 5 }, { id: 4, latitude: '41.8139', longitude: '-87.8473' }]));
		spyOn(Storage.prototype, 'getItem').and.returnValue(JSON.stringify({ roleName }));
		// Google has no route here, so the distance is estimated.
		(window as any).google = { maps: { importLibrary: () => Promise.reject(new Error('offline')) } };
		TestBed.configureTestingModule({
			providers: [
				{ provide: AffiliateService, useValue: { getBankOfAffiliate: bank } },
				{ provide: WebsiteService, useValue: { getPublicAffiliatePins: pins } },
				{ provide: AirportIndexService, useValue: { findNearest: () => of(MDW) } },
			],
		});
		return firstValueFrom(TestBed.inject(SampleTripService).getTrip(4, 1));
	}

	afterEach(() => delete (window as any).google);

	it('goes from the company address to the nearest airport', async () => {
		const result = await trip('driver');

		expect(result.pickup).toEqual({ address: '4217 Oak Ave', latitude: 41.8139, longitude: -87.8473 });
		expect(result.airport).toEqual(MDW);
		expect(result.route.distance.value).toBeGreaterThan(8000);
		expect(result.route.distance.value).toBeLessThan(14000);
	});

	it('never loads the bank details for a driver', async () => {
		const result = await trip('affiliate_driver');

		expect(bank).not.toHaveBeenCalled();
		expect(result.pickup.latitude).toBe(41.8139);
	});

	it('has no trip without a saved address', async () => {
		expect(await trip('driver', { address: null, latitude: null, longitude: null })).toBeNull();
	});
});
