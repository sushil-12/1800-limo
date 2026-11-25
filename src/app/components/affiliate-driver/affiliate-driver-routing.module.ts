import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
// import { AffiliateDriverGuard } from '../../guards/affiliate-driver.guard'
import { MyBookingsComponent } from '../affiliate-driver/my-bookings/my-bookings.component'
import { AffiliateBookingHostComponent } from '../affiliate/create-new-booking-v2/affiliate-booking-host.component';
import { AffiliateFinalizeComponent } from '../affiliate/affiliate-finalize/affiliate-finalize.component';
import { InvoiceSummaryComponent } from '../affiliate/invoice-summary/invoice-summary.component';
import { AddDriverFromAffiliateComponent } from '../affiliate/add-driver-from-affiliate/add-driver-from-affiliate.component';
import { Step5Component } from '../affiliate/step5/step5.component';
import { AddVehicleFromAffiliateComponent } from '../affiliate/add-vehicle-from-affiliate/add-vehicle-from-affiliate.component';
import { VehicleRateSettingsComponent } from '../affiliate/vehicle-rate-settings/vehicle-rate-settings.component';

const routes: Routes = [
	{
		path: '',
		redirectTo: '/home',
		pathMatch: 'full'
	},
	{
		path: 'my-bookings',
		// canActivate: [AffiliateDriverGuard],
		component: MyBookingsComponent
	},
	{
		// Edit/Rate — shared booking form in affiliate mode
		path: 'create-new-booking-v2',
		component: AffiliateBookingHostComponent
	},
	{
		path: 'finalize-booking',
		component: AffiliateFinalizeComponent
	},
	{
		// finalize redirects here after a successful payment
		path: 'invoice-summary',
		component: InvoiceSummaryComponent
	},
	// Same screens as the affiliate side; they adapt to the driver via isAffiliateDriver()
	{
		path: 'account-settings',
		component: AddDriverFromAffiliateComponent
	},
	{
		path: 'vehicle-settings',
		component: Step5Component
	},
	{
		path: 'vehicle-settings/add-vehicle',
		component: AddVehicleFromAffiliateComponent
	},
	{
		path: 'vehicle-settings/edit-vehicle',
		component: AddVehicleFromAffiliateComponent
	},
	{
		path: 'vehicle-settings/add-vehicle-rates',
		component: VehicleRateSettingsComponent
	},
	{
		path: 'vehicle-settings/edit-vehicle-rates',
		component: VehicleRateSettingsComponent
	},
];

@NgModule({
	imports: [RouterModule.forChild(routes)],
	exports: [RouterModule]
})
export class AffiliateDriverRoutingModule { }
