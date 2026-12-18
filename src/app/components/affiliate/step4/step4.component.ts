import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AffiliateService } from '../../../services/affiliate.service';
import { Router, ActivatedRoute } from '@angular/router';
import { NgxSpinnerService } from "ngx-spinner";
import { StateManagementService } from '../../../services/statemanagement.service';
import { catchError } from 'rxjs/operators';
import { Subscription, throwError } from 'rxjs';
import { ThemePalette } from '@angular/material/core';
import { CommonService } from '../../../services/common.service';
import { ToastrService } from 'ngx-toastr';
import * as intlTelInput from 'intl-tel-input';
import { vehicleSettingsUrl } from '../../../utils/affiliate-driver';
declare var $: any;

@Component({
	selector: 'app-step4',
	templateUrl: './step4.component.html',
	styleUrls: ['../affiliate-registration-style.css', './step4.component.scss']
})
export class Step4Component implements OnInit, OnDestroy {

	public paramResponse: any;
	public accountId: string;
	public accountType: string;
	public driverId: string;
	public driverRes: any;
	public driverList: any;
	public affiliateId: any;
	public affiliateType: string;
	public alertMessage: string;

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
	public driverToDelete: number;
	public storeId: number;
	public storeStatus: string;
	message: any;
	eventId: any;

	// Invite driver popup
	@ViewChild('invitePhoneInput') invitePhoneInput: ElementRef<HTMLInputElement>;
	public inviteForm: FormGroup = this.fb.group({
		email: ['', [Validators.pattern(/^\s*[^\s@]+@[^\s@]+\.[^\s@]+\s*$/)]],
		phone_number: ['']
	});
	public inviteSubmitted = false;
	public inviteContactError = '';
	public inviteSending = false;
	public invitePhoneError = '';
	public inviteError = '';
	private inviteTelInput: any;
	private inviteRequest: Subscription;

	// Invited drivers list
	public invites: any[] = [];
	public invitePage = 1;
	public inviteLastPage = 1;
	public inviteListLoading = false;
	public inviteListError = '';
	private inviteListRequest: Subscription;
	public inviteBusyId: number | null = null;
	private inviteToDelete: number | null = null;
	private inviteActionRequest: Subscription;

	// Vehicles shown in the row under a driver
	public expandedDriverId: number | null = null;
	public driverVehicles: { [driverId: number]: { loading: boolean; error: string; vehicles: any[] } } = {};
	private driverVehiclesRequest: Subscription;
	private cssColorCache = new Map<string, boolean>();
	public amenityList: string[] = [];

	constructor(
		private affiliateService: AffiliateService,
		private router: Router,
		private spinner: NgxSpinnerService,
		private stateManagementService: StateManagementService,
		private activatedroute: ActivatedRoute,
		private fb: FormBuilder,
		private commonService: CommonService,
		private toastr: ToastrService) { }

	public tutorialVideoUrl = "https://1800limo.s3.us-east-2.amazonaws.com/tutorials/How+to+complete+step+4+to+register+as+affiliate.mp4";

	openTutorial(): void {
		window.open(this.tutorialVideoUrl, "_blank");
	}

	ngOnInit(): void {
		$('.HeadingH1').css({ display: "block" })
		const currentUser = JSON.parse(localStorage.getItem("currentUser"));
		this.affiliateId = currentUser.account_id;
		this.affiliateType = currentUser.affiliate_type;
		this.loadDriver();//load driver
		this.loadInvites();
	}

	// Suspend or continue driver
	accountStatus(accountStatus) {
		this.stateManagementService.setprogressBar(true);
		$('#suspendModal').modal('hide');
		console.log("value is", accountStatus)
		this.affiliateService.driverStatus(this.storeId, accountStatus)
			.pipe(
				catchError(err => {
					this.stateManagementService.setprogressBar(false);
					return throwError(err);
				})
			).subscribe(result => {
				this.stateManagementService.setprogressBar(false);
				// Keep the row colour, badge and buttons in step with the new status
				const driver = this.driverList?.find(d => d.id === this.storeId);
				if (driver) {
					driver.status = accountStatus == 'enable';
				}
				if (accountStatus == 'enable') {
					$('#Continue_' + this.storeId).addClass('checkedContinueLabel');
					$('#Suspend_' + this.storeId).removeClass('checkedSuspendLabel');
				} else if (accountStatus == 'suspend') {
					$('#Suspend_' + this.storeId).addClass('checkedSuspendLabel');
					$('#Continue_' + this.storeId).removeClass('checkedContinueLabel');
				}
			});

	}

	loadDriver() {
		this.spinner.show(); //show spinner
		// Load Our driver using API
		this.affiliateService.driverList(undefined).then(result => {
			this.driverRes = result;
			this.driverList = this.driverRes.data.data;
			this.spinner.hide(); //hide spinner
		}).
			catch(err => {
				this.spinner.hide(); //hide spinner
			});
	}

	addDriverClick(accountId) {
		this.router.navigate(['/affiliate/step4/add-driver']);
	}

	loadInvites(page = 1) {
		// Drop any older request so a slow response cannot replace a newer one.
		this.inviteListRequest?.unsubscribe();
		this.inviteListLoading = true;
		this.inviteListError = '';
		this.inviteListRequest = this.affiliateService.getDriverInvites(page).subscribe({
			next: res => {
				this.inviteListLoading = false;
				this.invites = res?.data?.data || [];
				this.invitePage = res?.data?.current_page || 1;
				this.inviteLastPage = res?.data?.last_page || 1;
			},
			error: err => {
				this.inviteListLoading = false;
				this.inviteListError = this.inviteErrorMessage(err, {
					429: 'Too many requests. Please wait a minute.',
					default: 'Invitations could not be loaded.'
				});
			}
		});
	}

	private showInviteResult(res: any) {
		const emailSent = res?.data?.email_sent;
		const smsSent = res?.data?.sms_sent;
		// false = attempted but failed, null = not requested
		if (emailSent === false) {
			this.toastr.warning('Invitation sent by SMS, but the email could not be delivered.');
		} else if (smsSent === false) {
			this.toastr.warning('Invitation sent by email, but the SMS could not be delivered.');
		} else {
			const channels = [emailSent && 'email', smsSent && 'SMS'].filter(Boolean).join(' and ');
			this.toastr.success(channels ? `Invitation sent by ${channels}.` : 'Invitation sent.');
		}
	}

	resendInvite(invite: any) {
		if (this.inviteBusyId !== null) {
			return;
		}
		this.inviteBusyId = invite.id;
		this.inviteActionRequest = this.affiliateService.resendDriverInvite(invite.id).subscribe({
			next: res => {
				this.inviteBusyId = null;
				this.showInviteResult(res);
				this.loadInvites(this.invitePage);
			},
			error: err => this.inviteActionFailed(err, 'Invitation could not be resent. Please try again.')
		});
	}

	deleteInviteClicked(id: number) {
		this.inviteToDelete = id;
		this.alertMessage = 'Are you sure you want to delete this invitation?';
	}

	private deleteInvite(id: number) {
		$('#deleteConfirmationModal').modal('hide');
		if (this.inviteBusyId !== null) {
			return;
		}
		this.inviteToDelete = null;
		this.inviteBusyId = id;
		this.inviteActionRequest = this.affiliateService.deleteDriverInvite(id).subscribe({
			next: () => {
				this.inviteBusyId = null;
				this.toastr.success('Invitation deleted.');
				this.loadInvites(this.invitePage);
			},
			error: err => this.inviteActionFailed(err, 'Invitation could not be deleted. Please try again.')
		});
	}

	private inviteActionFailed(err: any, message: string) {
		this.inviteBusyId = null;
		this.toastr.error(this.inviteErrorMessage(err, {
			429: 'Too many requests. Please wait a minute and try again.',
			default: message
		}));
		// The invite may have been accepted or cancelled since the list loaded.
		this.loadInvites(this.invitePage);
	}

	get inviteEmail() {
		return this.inviteForm.get('email');
	}

	openInviteDriver() {
		this.inviteError = '';
		this.resetInviteForm();
		if (!this.inviteTelInput) {
			const input = this.invitePhoneInput.nativeElement;
			this.inviteTelInput = intlTelInput(input, this.commonService.getTelInputOptions() as any);
			input.addEventListener('countrychange', () => this.invitePhoneError = '');
		}
		$('#inviteDriverModal').modal('show');
	}

	private resetInviteForm() {
		this.inviteForm.reset({ email: '', phone_number: '' });
		this.inviteSubmitted = false;
		this.invitePhoneError = '';
		this.inviteContactError = '';
	}

	sendDriverInvite() {
		if (this.inviteSending) {
			return;
		}
		this.inviteSubmitted = true;
		this.invitePhoneError = '';
		this.inviteContactError = '';
		this.inviteError = '';

		const payload: { email?: string; phone_number?: string; country_code?: string; phone_country?: string } = {};
		const email = (this.inviteEmail.value || '').trim();
		const phone = (this.inviteForm.value.phone_number || '').trim();
		if (!email && !phone) {
			this.inviteContactError = 'Please enter an email or a phone number';
			return;
		}
		if (email) {
			payload.email = email;
		}
		if (phone) {
			const country = this.inviteTelInput.getSelectedCountryData();
			if (!country?.dialCode) {
				this.invitePhoneError = 'Please select a country code';
			} else if (!/^[\d\s\-+()]+$/.test(phone) || this.inviteTelInput.isValidNumber() === false) {
				this.invitePhoneError = 'Please enter a valid phone number';
			} else {
				// E.164 from the plugin, minus the dial code, which is sent separately.
				const dialCode = '+' + country.dialCode;
				const fullNumber: string = this.inviteTelInput.getNumber() || '';
				payload.phone_number = fullNumber.startsWith(dialCode)
					? fullNumber.slice(dialCode.length)
					: phone.replace(/\D/g, '');
				payload.country_code = dialCode;
				payload.phone_country = country.iso2;
			}
		}
		if (this.inviteForm.invalid || this.invitePhoneError) {
			return;
		}

		this.inviteSending = true;
		this.inviteRequest = this.affiliateService.inviteDriver(payload).subscribe({
			next: res => {
				this.inviteSending = false;
				this.showInviteResult(res);
				this.resetInviteForm();
				$('#inviteDriverModal').modal('hide');
				this.loadInvites();
			},
			error: err => {
				this.inviteSending = false;
				this.inviteError = this.inviteErrorMessage(err, {
					429: 'Too many invitations sent. Please wait a minute and try again.',
					default: 'Invitation could not be sent. Please try again.'
				});
				// The backend saves the invite even when delivery fails.
				if (err?.error?.data?.otherParams?.id) {
					this.loadInvites();
				}
			}
		});
	}

	private inviteErrorMessage(err: any, messages: { 429: string; default: string }): string {
		if (err?.status === 401 || err?.status === 440) {
			return 'Session expired. Please log in again.';
		}
		if (err?.status === 429) {
			return messages[429];
		}
		// `reason` is a machine code, so it is not shown.
		const { reason, ...errors } = err?.error?.data?.errors || {} as any;
		return Object.values(errors).join(' ') || messages.default;
	}

	ngOnDestroy(): void {
		this.inviteRequest?.unsubscribe();
		this.inviteActionRequest?.unsubscribe();
		this.inviteListRequest?.unsubscribe();
		this.driverVehiclesRequest?.unsubscribe();
		this.inviteTelInput?.destroy();
		// Leaving the page with the popup open would otherwise strand its backdrop.
		$('#inviteDriverModal').removeClass('fade').modal('hide');
	}

	clickEditDriver(driverId) {
		this.router.navigate(['/affiliate/step4/add-driver'], { queryParams: { driverId: driverId } });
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
		this.driverVehiclesRequest = this.affiliateService.getDriverVehicles(driverId).subscribe({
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
		this.router.navigate([vehicleSettingsUrl() + '/edit-vehicle'], { queryParams: { vehicleId } });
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

	enableDisableClicked(id) {
		this.inviteToDelete = null;
		this.driverToDelete = id;
		this.alertMessage = "Are you sure you want to delete this Driver?"
	}

	driverAccountStatus(id, param) {
		this.storeId = id;
		this.storeStatus = param;
	}

	//Delete Driver
	delete() {
		// The confirmation popup is shared with the invited drivers list.
		if (this.inviteToDelete !== null) {
			this.deleteInvite(this.inviteToDelete);
			return;
		}
		this.stateManagementService.setprogressBar(true);
		var status = 'disable';
		$('#deleteConfirmationModal').modal('hide');

		this.affiliateService.driverStatus(this.driverToDelete, status)
			.pipe(
				catchError(err => {
					this.stateManagementService.setprogressBar(false);
					return throwError(err);
				})
			).subscribe(result => {
				this.router.navigateByUrl('/RefreshComponent', { skipLocationChange: true }).then(() => {
					this.router.navigate(['/affiliate/step4']);
				});
				this.stateManagementService.setprogressBar(false);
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
