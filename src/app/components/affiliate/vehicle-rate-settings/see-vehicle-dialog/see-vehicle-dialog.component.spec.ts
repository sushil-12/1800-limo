import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';

import { QuotebotService } from '../../../../services/quotebot.service';
import { SampleTrip, SampleTripService } from './sample-trip.service';
import { SeeVehicleDialogComponent } from './see-vehicle-dialog.component';

describe('SeeVehicleDialogComponent', () => {
	const vehicle = (id: number, affiliate_id: any, grand_total: number | null = 3610.43) => ({
		id, affiliate_id, name: `Vehicle ${id}`, passenger: 4, luggage: 2, is_master_vehicle: !affiliate_id,
		vehicle_images: [], rate_breakdown_one_way: { grand_total },
	});

	let fixture: ComponentFixture<SeeVehicleDialogComponent>;
	let quotebot: jasmine.SpyObj<QuotebotService>;

	const TRIP: SampleTrip = {
		pickup: { address: '4217 Oak Ave, Brookfield, IL 60513, USA', latitude: 41.81, longitude: -87.84 },
		airport: { id: 9, code: 'MDW', name: 'Chicago Midway Intl', city: 'Chicago', country: 'United States', lat: 41.78, long: -87.75 },
		route: { distance: { text: '8.1 mi', value: 13036 }, duration: { text: '20 mins', value: 1200 } },
	};

	function open(response: any, user: any = { id: 3323, account_id: 924 }, trip: SampleTrip | null = TRIP): HTMLElement {
		quotebot = jasmine.createSpyObj('QuotebotService', ['getVehicleDetails']);
		quotebot.getVehicleDetails.and.returnValue(response);
		spyOn(Storage.prototype, 'getItem').and.returnValue(JSON.stringify(user));
		TestBed.configureTestingModule({
			imports: [MatDialogModule],
			declarations: [SeeVehicleDialogComponent],
			providers: [
				{ provide: MAT_DIALOG_DATA, useValue: { vehicleId: '330', vehicleTypeId: 11 } },
				{ provide: QuotebotService, useValue: quotebot },
				{ provide: SampleTripService, useValue: { getTrip: () => of(trip) } },
			],
		});
		fixture = TestBed.createComponent(SeeVehicleDialogComponent);
		fixture.detectChanges();
		return fixture.nativeElement;
	}

	it('searches from the affiliate address and highlights the edited vehicle', () => {
		const element = open(of({ data: [vehicle(330, 924), vehicle(1, 5)], currency: { symbol: '£' } }));

		const payload = quotebot.getVehicleDetails.calls.mostRecent().args[0];
		expect(payload.filters).toEqual({ 'vehicle-type': [11] });
		expect(payload.user_id).toBe(3323);
		expect(payload.pickup_address).toBe(TRIP.pickup.address);
		expect(payload.pickup_address_lat).toBe(41.81);
		expect(payload.dropoff_address).toBe('Chicago Midway Intl (MDW), Chicago, United States');
		expect(payload.dropoff_airport_lat).toBe(41.78);
		expect(payload.location_info).toEqual([TRIP.route]);

		const cards = element.querySelectorAll('.vehicle-card');
		expect(cards.length).toBe(2);
		expect(cards[0].textContent).toContain('Vehicle 330');
		expect(cards[0].textContent).toContain('£3,610.43');
		expect(cards[0].classList).toContain('vehicle-card--selected');
		expect(cards[1].classList).not.toContain('vehicle-card--selected');
	});

	it('sorts by price and tells the position of the edited vehicle', () => {
		const element = open(of({ data: [vehicle(4, 8, null), vehicle(3, 7, 125), vehicle(330, 924, 72.75), vehicle(2, 6, 62.5)] }));

		const names = Array.from(element.querySelectorAll('.vehicle-card__name')).map((name) => name.textContent);
		expect(names).toEqual(['Vehicle 2', 'Vehicle 330', 'Vehicle 3', 'Vehicle 4']);
		expect(element.querySelector('.vehicle-card--selected .vehicle-card__rank').textContent).toBe('#2');
	});

	it('highlights only the edited vehicle when the affiliate has several', () => {
		const element = open(of({ data: [vehicle(232, 924), vehicle(330, 924), vehicle(221, 543)] }));

		const selected = element.querySelectorAll('.vehicle-card--selected');
		expect(selected.length).toBe(1);
		expect(selected[0].textContent).toContain('Vehicle 330');
		expect(element.querySelectorAll('.vehicle-card__badge').length).toBe(1);
		expect(element.querySelectorAll('.vehicle-card').length).toBe(3);
	});

	it('never treats a placeholder vehicle as the own one', () => {
		const element = open(of({ data: [vehicle(330, '')] }));

		expect(element.querySelector('.vehicle-card--selected')).toBeNull();
		expect(element.querySelector('.see-vehicle__notice')).not.toBeNull();
	});

	it('does not send the profile id of a driver as user id', () => {
		open(of({ data: [] }), { id: 275, account_id: 924, roleName: 'affiliate_driver' });

		expect(quotebot.getVehicleDetails.calls.mostRecent().args[0].user_id).toBeNull();
	});

	it('explains when the affiliate has no saved address', () => {
		const element = open(of({ data: [] }), undefined, null);

		expect(quotebot.getVehicleDetails).not.toHaveBeenCalled();
		expect(element.textContent).toContain('could not find your company address');
		expect(element.textContent).not.toContain('Loading');
	});

	it('shows an error when the request fails', () => {
		const element = open(throwError(() => new Error('down')));

		expect(element.textContent).toContain('Unable to load vehicles');
		expect(element.textContent).not.toContain('Loading');
	});
});
