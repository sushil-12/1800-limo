import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { of, Subject, throwError } from 'rxjs';

import { VehicleMarketRates } from '../../../interfaces/ai-rate-score.interface';
import { AffiliateService } from '../../../services/affiliate.service';
import { AiRateScoreService } from '../../../services/ai-rate-score.service';
import { StateManagementService } from '../../../services/statemanagement.service';
import { VehicleRateSettingsComponent } from './vehicle-rate-settings.component';

describe('VehicleRateSettingsComponent AI rates', () => {
	const MASTER = {
		id: 6, currency: 'US', km_mile: 'mile', hourly_rate: 35, hourly_rate_after_five_hours: 35, hours_day_rate: 8, minimum_charter_hours: '2',
		milage_rate: 2.5, upto_miles: 12, after_mileage_rate: 2.5, kilometer_rate: 2.25, upto_km: 12, after_kilometer_rate: 2.25,
		minimum_airport_departure_rate: 50, minimum_airport_arrival_rate: 45, minimum_city_rate: 45,
		minimum_cruise_port_arrival_rate: 50, minimum_cruise_port_departure_rate: 50, gratuity: 20, is_gratuity: 'no',
		isMasterVehicleRate: 'yes',
	};
	const AI: VehicleMarketRates = {
		rates: { hourly_rate: 120, hourly_rate_after_five_hours: 110, milage_rate: 4.81, after_mileage_rate: 2.78, kilometer_rate: 2.99, after_kilometer_rate: 1.73, minimum_airport_arrival_rate: 90, minimum_city_rate: 120 },
		notes: {}, summary: '', sources: [{ operator: 'Op', price: '$130/hr', url: 'https://op.example/rates' }],
	};

	const GB = { currency: 'GBP', currencyCountry: 'GB', symbol: '£' };

	let fixture: ComponentFixture<VehicleRateSettingsComponent>;
	let component: VehicleRateSettingsComponent;
	let ai: jasmine.SpyObj<AiRateScoreService>;
	let api: jasmine.SpyObj<AffiliateService>;

	function open(vehicleRates: any, currency?: any): void {
		ai = jasmine.createSpyObj('AiRateScoreService', ['getVehicleMarketRates']);
		api = jasmine.createSpyObj('AffiliateService', ['getCurrencies', 'getVehicleRates', 'getVehicleInfo', 'editVehicleRates']);
		api.getCurrencies.and.returnValue(of({ US: { currency: 'USD', currencyCountry: 'US', symbol: '$' }, GB }) as any);
		api.getVehicleInfo.and.returnValue(of({ data: {} }) as any);
		api.getVehicleRates.and.returnValue(of({ data: vehicleRates, currency }) as any);
		TestBed.configureTestingModule({
			imports: [ReactiveFormsModule],
			declarations: [VehicleRateSettingsComponent],
			schemas: [NO_ERRORS_SCHEMA],
			providers: [
				{ provide: AffiliateService, useValue: api },
				{ provide: AiRateScoreService, useValue: ai },
				{ provide: ActivatedRoute, useValue: { queryParams: of({ vehicleId: '327' }) } },
				{ provide: Router, useValue: {} },
				{ provide: NgxSpinnerService, useValue: { show() {}, hide() {} } },
				{ provide: MatDialog, useValue: {} },
				{ provide: StateManagementService, useValue: {} },
			],
		});
		// Only the class is under test; the template needs the whole Material setup.
		TestBed.overrideTemplate(VehicleRateSettingsComponent, '');
		spyOn(Storage.prototype, 'getItem').and.returnValue('{"phoneCountry":"us"}');
		fixture = TestBed.createComponent(VehicleRateSettingsComponent);
		component = fixture.componentInstance;
	}

	const value = (field: string) => component.VehicleRateSettingsForm.get(field).value;

	it('fills a new vehicle with AI rates, never showing the master ones', fakeAsync(() => {
		open(MASTER);
		const response = new Subject<VehicleMarketRates>();
		ai.getVehicleMarketRates.and.returnValue(response);
		component.ngOnInit();
		tick(1500);

		expect(component.aiPrefilling).toBeTrue();
		expect(value('hourly_rate')).toBeNull();
		expect(component.form.hourly_rate.disabled).toBeTrue();
		component.submitForm();
		expect(api.editVehicleRates).not.toHaveBeenCalled();
		expect(ai.getVehicleMarketRates).toHaveBeenCalledOnceWith('327', 'USD');

		response.next(AI);
		response.complete();
		tick(1500);

		expect(component.aiPrefilling).toBeFalse();
		expect(component.aiSources).toEqual(AI.sources);
		expect(component.aiLoading).toBeFalse();
		expect(value('hourly_rate')).toBe(120);
		expect(value('hourly_rate_after_five_hours')).toBe(110);
		expect(value('day_rate')).toBe(120 * 5 + 110 * 3);
		// Rounded down to a dropdown option, or the lowest option when below all of them.
		expect(value('milage_rate')).toBe(4.75);
		expect(value('after_mileage_rate')).toBe(2.75);
		expect(value('kilometer_rate')).toBe(2.75);
		expect(value('after_kilometer_rate')).toBe(2.5);
		['milage_rate', 'after_mileage_rate', 'kilometer_rate', 'after_kilometer_rate'].forEach((field) =>
			expect(component.isUnlistedDistanceRate(value(field))).toBeFalse());
		// Not provided by the AI: falls back to the master rate.
		expect(value('minimum_airport_departure_rate')).toBe(50);
		expect(component.VehicleRateSettingsForm.valid).toBeTrue();
	}));

	it('also uses AI rates when the vehicle type has no master rates', fakeAsync(() => {
		open(null);
		ai.getVehicleMarketRates.and.returnValue(of(AI));
		component.ngOnInit();
		tick(1500);

		expect(value('hourly_rate')).toBe(120);
	}));

	it('falls back to the master rates when the AI fails', fakeAsync(() => {
		open(MASTER);
		ai.getVehicleMarketRates.and.returnValue(throwError(() => new Error('AI is down.')));
		component.ngOnInit();
		tick(1500);

		expect(value('hourly_rate')).toBe(35);
		expect(component.form.hourly_rate.enabled).toBeTrue();
		expect(component.aiError).toContain('Default rates');
	}));

	it('keeps saved rates on edit and suggests AI rates only on click', fakeAsync(() => {
		open({ ...MASTER, minimum_city_rate: 120, isMasterVehicleRate: 'no' });
		ai.getVehicleMarketRates.and.returnValue(of(AI));
		component.ngOnInit();
		tick(1500);
		expect(ai.getVehicleMarketRates).not.toHaveBeenCalled();

		component.getAiRates();
		tick(1500);
		expect(value('hourly_rate')).toBe(35);
		// Matching rates and the hidden km fields are not suggested.
		expect(component.aiSuggestions).toEqual({
			hourly_rate: 120, hourly_rate_after_five_hours: 110, minimum_airport_arrival_rate: 90,
			milage_rate: 4.75, after_mileage_rate: 2.75,
		});

		component.applyAiRate('minimum_airport_arrival_rate');
		expect(value('minimum_airport_arrival_rate')).toBe(90);
		expect(component.aiSuggestions['minimum_airport_arrival_rate']).toBeUndefined();

		component.acceptAiRates();
		tick(1500);
		expect(value('hourly_rate')).toBe(120);
		expect(value('hourly_rate_after_five_hours')).toBe(110);
		expect(value('milage_rate')).toBe(4.75);
		expect(value('after_mileage_rate')).toBe(2.75);
		expect(component.aiSuggestions).toBeNull();
		expect(component.aiSources).toEqual([]);
	}));

	it('uses the currency of the response for a new vehicle', fakeAsync(() => {
		open(MASTER, GB);
		ai.getVehicleMarketRates.and.returnValue(of(AI));
		component.ngOnInit();
		tick(1500);

		expect(value('currency')).toBe('GB');
		expect(component.currency_symbol).toBe('£');
		expect(ai.getVehicleMarketRates).toHaveBeenCalledOnceWith('327', 'GBP');
	}));

	it('keeps the currency the rates were saved in', fakeAsync(() => {
		open({ ...MASTER, isMasterVehicleRate: 'no' }, GB);
		component.ngOnInit();
		tick(1500);

		expect(value('currency')).toBe('US');
		expect(component.currency_symbol).toBe('$');
	}));
});
