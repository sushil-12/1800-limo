import { Component, OnDestroy, OnInit } from '@angular/core';
import { AdminService } from '../../../services/admin.service';
import { NgxSpinnerService } from "ngx-spinner";
import { Router, ActivatedRoute } from '@angular/router';
import { catchError } from 'rxjs/operators';
import { Subscription, throwError } from 'rxjs';
import { ThemePalette } from '@angular/material/core';
import { StateManagementService } from '../../../services/statemanagement.service';
declare var $: any;

@Component({
	selector: 'app-affiliate-step4',
	templateUrl: './affiliate-step4.component.html',
	styleUrls: ['./affiliate-step4.component.scss']
})
export class AffiliateStep4Component implements OnInit, OnDestroy {

	color: ThemePalette = 'accent';
	checked = false;
	disabled = false;

	public paramResponse: any;
	public accountId: string;
	public affiliateType: string;
	public accountType: string;
	public driverId: string;
	public driverRes: any;
	public driverList: any;
	public affiliateId: any;
	public driverToDelete: number;
	public alertMessage: string;
	public storeId: number;
	public storeStatus: string;
	public isLoading: boolean = true;

	public firstPage: Number;
	public lastPage: Number;
	public totalPage: Number;
	public currentPage: Number;
	public from: Number;
	public to: Number;
	public path: string;
	public firstPageUrl: string;
	public lastPageUrl: string;
	public prevPageUrl: string;
	public nextPageUrl: string;

	// Vehicles shown in the row under a driver
	public expandedDriverId: number | null = null;
	public driverVehicles: { [driverId: number]: { loading: boolean; error: string; vehicles: any[] } } = {};
	private driverVehiclesRequest: Subscription;
	private cssColorCache = new Map<string, boolean>();
	public amenityList: string[] = [];

	constructor(
		private adminService: AdminService,
		private router: Router,
		private stateManagementService: StateManagementService,
		private spinner: NgxSpinnerService,
		private activatedroute: ActivatedRoute) { }

	ngOnInit(): void {

		/** spinner starts on init */
		this.affiliateType = sessionStorage.getItem("affiliateType");
		this.affiliateId = sessionStorage.getItem("affiliateId");
		this.loadDriver();//load driver
	}

	enableDisableClicked(id) {
		this.driverToDelete = id;
		this.alertMessage = "Are you sure you want to delete this Driver?"
	}
	loadDriver() {
		this.isLoading = true;
		this.spinner.show();
		// Load Our driver using API
		this.adminService.driverList(this.affiliateId).then(result => {
			this.driverRes = result;
			this.driverList = this.driverRes.data.data;
			this.isLoading = false;
			this.spinner.hide();
		}).catch(err => {
			this.isLoading = false;
			this.spinner.hide();
			console.error(err);
		});
	}
	driverAccountStatus(id, param) {
		this.storeId = id;
		this.storeStatus = param;
	}

	addDriverClick(accountId) {
		this.router.navigate(['/admin/affiliate/step4/add-driver']);
	}

	clickEditDriver(driverId) {
		this.router.navigate(['/admin/affiliate/step4/add-driver'], { queryParams: { driverId: driverId } });
	}

	// Opens the row of vehicles under a driver, or closes it if already open.
	toggleDriverVehicles(driverId: number) {
		if (this.expandedDriverId === driverId) {
			this.expandedDriverId = null;
			return;
		}
		this.expandedDriverId = driverId;
		const cached = this.driverVehicles[driverId];
		// A load cut short by opening another driver is still marked loading, so retry it.
		if (!cached || cached.error || cached.loading) {
			this.loadDriverVehicles(driverId);
		}
	}

	loadDriverVehicles(driverId: number) {
		this.driverVehiclesRequest?.unsubscribe();
		this.driverVehicles[driverId] = { loading: true, error: '', vehicles: [] };
		this.driverVehiclesRequest = this.adminService.getDriverVehicles(driverId).subscribe({
			next: res => {
				this.driverVehicles[driverId] = { loading: false, error: '', vehicles: res?.data?.vehicleList || [] };
			},
			error: err => {
				this.driverVehicles[driverId] = {
					loading: false,
					error: err?.status === 401 || err?.status === 440
						? 'Session expired. Please log in again.'
						: 'Vehicles could not be loaded.',
					vehicles: []
				};
			}
		});
	}

	showAmenities(amenities: string[]) {
		this.amenityList = amenities || [];
		$('#driverAmenityListModal').modal('show');
	}

	// Vehicle edit form; unassigning a driver is done there by clearing the driver.
	editVehicle(vehicleId: number) {
		this.router.navigate(['/admin/affiliate/step5/edit-vehicle'], { queryParams: { vehicleId } });
	}

	// "2022 Cadillac Escalade", falling back to the vehicle type.
	vehicleTitle(vehicle: any): string {
		const title = [vehicle?.year, vehicle?.make, vehicle?.model].filter(Boolean).join(' ');
		return title || vehicle?.vehicleType || 'Vehicle';
	}

	// Colour names like "Pearl White" are not CSS colours, so no dot is drawn for them.
	isCssColor(color: string): boolean {
		if (!this.cssColorCache.has(color)) {
			this.cssColorCache.set(color, typeof CSS !== 'undefined' && CSS.supports('color', color));
		}
		return this.cssColorCache.get(color);
	}

	ngOnDestroy(): void {
		this.driverVehiclesRequest?.unsubscribe();
	}
	// Suspend or continue driver
	accountStatus(accountStatus) {
		this.spinner.show();
		$('#suspendModal').modal('hide');
		console.log("value is", accountStatus)
		this.adminService.driverStatus(this.storeId, accountStatus)
			.pipe(
				catchError(err => {
					this.spinner.hide();
					return throwError(err);
				})
			).subscribe(result => {
				this.spinner.hide();
				// Keep the row colour in step with the new status
				const driver = this.driverList?.find(d => d.id === this.storeId);
				if (driver) {
					driver.status = accountStatus == 'enable';
				}
			});
		if (accountStatus == 'enable') {
			$('#Continue_' + this.storeId).addClass('checkedContinueLabel');
			$('#Suspend_' + this.storeId).removeClass('checkedSuspendLabel');
		} else if (accountStatus == 'suspend') {
			$('#Suspend_' + this.storeId).addClass('checkedSuspendLabel');
			$('#Continue_' + this.storeId).removeClass('checkedContinueLabel');
		}
	}
	//Delete Driver
	delete() {
		this.spinner.show();
		var status = 'disable';
		$('#deleteConfirmationModal').modal('hide');

		this.adminService.driverStatus(this.driverToDelete, status)
			.pipe(
				catchError(err => {
					this.spinner.hide();
					return throwError(err);
				})
			).subscribe(result => {
				this.router.navigateByUrl('/RefreshComponent', { skipLocationChange: true }).then(() => {
					this.router.navigate(['/admin/affiliate/step4']);
					this.spinner.hide();
				});
			});
	}

	//for paginator
	counter() {
		var currentPage;
		var startFrom;
		var endTo;

		if (this.currentPage as number < 5) {
			startFrom = 0;
			endTo = 5;
		}
		else if (this.currentPage < this.totalPage) {
			currentPage = this.currentPage
			endTo = currentPage + 1;
			startFrom = endTo - 5;
		}
		else {
			endTo = this.totalPage;
			startFrom = endTo - 5;
		}

		var i;
		var udpArr = new Array();
		for (i = startFrom; i < endTo; i++) {
			udpArr.push(i + 1);
		}
		return udpArr;
	}
}
