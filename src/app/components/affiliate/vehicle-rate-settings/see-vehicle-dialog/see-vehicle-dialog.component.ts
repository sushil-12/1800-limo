import { Component, ElementRef, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { EMPTY } from 'rxjs';
import { finalize, switchMap } from 'rxjs/operators';

import { QuotebotService } from '../../../../services/quotebot.service';
import { isAffiliateDriver } from '../../../../utils/affiliate-driver';
import { airportLabel, sampleQuotePayload } from './sample-quote';
import { SampleTrip, SampleTripService } from './sample-trip.service';

export interface SeeVehicleDialogData {
	/** Vehicle whose rates are being edited. */
	vehicleId: number | string;
	/** `vehicle_type_id` of the get-vehicle-info API. */
	vehicleTypeId?: number;
}

/** Shows how the affiliate's vehicle is listed to customers, next to similar vehicles. */
@Component({
	selector: 'app-see-vehicle-dialog',
	templateUrl: './see-vehicle-dialog.component.html',
	styleUrls: ['./see-vehicle-dialog.component.scss']
})
export class SeeVehicleDialogComponent implements OnInit {
	readonly airportLabel = airportLabel;
	trip: SampleTrip | null = null;
	vehicles: any[] = [];
	/** The vehicle being edited, as listed to customers. */
	selectedVehicle: any = null;
	currencySymbol = '$';
	isLoading = false;
	error: string | null = null;

	private currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');

	constructor(
		@Inject(MAT_DIALOG_DATA) private data: SeeVehicleDialogData,
		private quotebotService: QuotebotService,
		private sampleTripService: SampleTripService,
		private host: ElementRef<HTMLElement>
	) { }

	ngOnInit(): void {
		const vehicleTypeId = this.data.vehicleTypeId;
		if (!vehicleTypeId) {
			this.error = 'We could not find the type of this vehicle, so it cannot be previewed.';
			return;
		}

		// A driver's id is a driver profile id, not the user id the API expects.
		const userId = isAffiliateDriver() ? null : this.currentUser?.id ?? null;
		this.isLoading = true;
		this.sampleTripService.getTrip(this.currentUser?.account_id, vehicleTypeId).pipe(
			switchMap((trip) => {
				if (!trip) {
					this.error = 'We could not find your company address. Check that it is saved in the Stripe Banking step.';
					return EMPTY;
				}
				this.trip = trip;
				return this.quotebotService.getVehicleDetails(sampleQuotePayload(vehicleTypeId, trip, userId));
			}),
			finalize(() => (this.isLoading = false))
		).subscribe({
			next: (response: any) => {
				const vehicles: any[] = response?.data || [];
				this.currencySymbol = response?.currency?.symbol || '$';
				this.selectedVehicle = vehicles.find((vehicle) => this.isSelected(vehicle)) || null;
				// Cheapest first, the default order customers see. The API can list the same vehicle twice.
				this.vehicles = vehicles
					.filter((vehicle) => vehicle === this.selectedVehicle || !this.isSelected(vehicle))
					.sort((a, b) => this.price(a) - this.price(b));
				// The selected vehicle can be far down the list: show it once the cards are rendered.
				setTimeout(() => this.host.nativeElement.querySelector('.vehicle-card--selected')?.scrollIntoView({ block: 'nearest' }));
			},
			error: () => (this.error = 'Unable to load vehicles. Please try again.')
		});
	}

	/** Place of the selected vehicle in the list, starting at 1. */
	get position(): number {
		return this.vehicles.indexOf(this.selectedVehicle) + 1;
	}

	/** Vehicles without a price go last. */
	private price(vehicle: any): number {
		return Number(vehicle.rate_breakdown_one_way?.grand_total) || Number.MAX_VALUE;
	}

	/** An affiliate can have several vehicles in the list, so the vehicle id has to match too. */
	private isSelected(vehicle: any): boolean {
		// Placeholder (master) vehicles have an empty affiliate_id.
		return !!vehicle.affiliate_id
			&& Number(vehicle.affiliate_id) === Number(this.currentUser?.account_id)
			&& Number(vehicle.id) === Number(this.data.vehicleId);
	}
}
