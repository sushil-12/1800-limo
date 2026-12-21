import { Component, OnInit, ElementRef, ViewChild, AfterViewInit, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormGroup, FormBuilder, Validators, AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { AuthService } from '../../../services/auth.service';
import { catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { CustomvalidationService } from 'src/app/services/customvalidation.service';
import { ErrorDialogService } from 'src/app/services/error-dialog/errordialog.service';
import { clearDriverInviteSession, saveDriverInviteSession } from '../../../utils/driver-invite-session';
import { ReCaptchaService } from '../../../services/re-captcha.service';

import { environment } from 'src/environments/environment';
import { Location } from '@angular/common';
import { CommonService } from 'src/app/services/common.service';
import * as intlTelInput from 'intl-tel-input';

@Component({
	selector: 'app-login',
	templateUrl: './login.component.html',
	styleUrls: ['./login.component.scss']
})
export class LoginComponent implements OnInit, AfterViewInit {
	@ViewChild('phoneInput') phoneInput!: ElementRef;

	public loginForm: FormGroup;
	public submitted = false;
	public countryCode = "+1";
	public phoneCountry = "us";
	public response: any;
	public showProgressBar: boolean = false;
	public disableSubmit: boolean = false;
	Role: string;
	countryChangeObject: any;
	roleSelected: string;
	alert_individual: boolean = false;
	alert_corporate: boolean = false;
	alert_travel_agent: boolean = false;
	referralCode: string = null;
	// multiple accounts linked to one phone number (login-otp returns select_account)
	selectAccount: boolean = false;
	associatedAccounts: any[] = [];
	loggingInAccount: any = null;
	private baseLoginPayload: any = null;
	// invite code from /login/driver/<inviteCode>
	private inviteCode: string = null;
	private readonly existRoles = ['admin', 'driver', 'sub_admin', 'travel_agent', 'master_user', 'sub_travel_agent', 'individual', 'sub_affiliate', 'subscriber'];

	// Phones only: step 1 picks the account type, step 2 asks for the number.
	// From 768px up both steps show on one screen.
	mobileStep: 1 | 2 = 1;

	// Role picker cards. Sub roles highlight their parent card.
	readonly roleCards = [
		{ role: 'individual', title: 'Individual', sub: 'Book rides for yourself' },
		{ role: 'driver', title: 'Fleet or driver', sub: 'Manage vehicles and drivers' },
		{ role: 'travel_agent', title: 'Travel Advisor', sub: 'Book rides for your clients' },
	];

	private readonly parentRole: { [role: string]: string } = {
		sub_travel_agent: 'travel_agent',
		sub_affiliate: 'driver',
	};

	private static readonly phonePoint = 'Sign in with your phone — no password to remember';

	// eyebrow + headline + points fill the navy brand panel; lead is the mobile step 2 summary.
	private readonly roleCopyMap: { [role: string]: { eyebrow: string; headline: string; lead: string; points: string[] } } = {
		individual: {
			eyebrow: 'For travelers', headline: 'Chauffeured rides for you, your family and friends.',
			lead: 'Book rides for yourself.',
			points: ['Airport, city and long-distance transfers', 'All your bookings in one place', LoginComponent.phonePoint],
		},
		driver: {
			eyebrow: 'For affiliates', headline: 'Get more bookings for your vehicles and drivers.',
			lead: 'Manage vehicles and drivers.',
			points: ['Receive ride requests in your area', 'Manage your fleet, drivers and trips', LoginComponent.phonePoint],
		},
		sub_affiliate: {
			eyebrow: 'For sub affiliates', headline: 'Drive under your main affiliate account.',
			lead: 'Working under a main affiliate.',
			points: ['See the trips assigned to you', LoginComponent.phonePoint],
		},
		travel_agent: {
			eyebrow: 'For travel advisors', headline: 'Chauffeured rides for every client, booked in one place.',
			lead: 'Book chauffeured rides for your clients.',
			points: ['Airport, city and long-distance transfers', 'Every client booking tracked in one dashboard', LoginComponent.phonePoint],
		},
		sub_travel_agent: {
			eyebrow: 'For sub advisors', headline: 'Book rides for your clients under your main agency.',
			lead: 'Booking under a main agency.',
			points: ['Airport, city and long-distance transfers', 'Bookings shared with your main agency', LoginComponent.phonePoint],
		},
		admin: {
			eyebrow: 'Admin', headline: 'Sign in to manage\n 1-800-LIMO.COM.',
			lead: 'Sign in to manage\n1-800-LIMO.COM.', points: [LoginComponent.phonePoint],
		},
		sub_admin: {
			eyebrow: 'Sub admin', headline: 'Sign in to manage\n 1-800-LIMO.COM.',
			lead: 'Sign in to manage\n1-800-LIMO.COM.', points: [LoginComponent.phonePoint],
		},
	};

	constructor(private formBuilder: FormBuilder,
		private recaptchaService: ReCaptchaService,
		private router: Router,
		private authService: AuthService,
		private changeDetectorRef: ChangeDetectorRef,
		private errorDialogService: ErrorDialogService,
		private customValidator: CustomvalidationService,
		private commonServices: CommonService,
		private location: Location,
		private route: ActivatedRoute) {
			    console.log('constructor');

			if (this.authService.currentUserValue) {
			switch (this.authService.currentUserValue.roleName) {
				case 'admin': {
					this.router.navigateByUrl('/admin');
					break;
				}
				case 'sub_admin': {
					this.router.navigateByUrl('/admin');
					break;
				}
				case 'individual': {
					this.router.navigateByUrl('/individual');
					break;
				}
				case 'driver': {
					console.log('driver login')
					switch (localStorage.getItem("account_approval")) {
						case 'accepted': {
							this.router.navigateByUrl('/affiliate/my-bookings');
							break;
						}
						case 'completed': {
							this.router.navigateByUrl('/affiliate/account-status');
							break;
						}
						case 'rejected': {
							this.router.navigateByUrl('/affiliate/account-status');
							break;
						}
						case 'in-progress': {
							var nextStep = localStorage.getItem("step_completed") + 1;
							this.router.navigateByUrl('/affiliate/step' + nextStep);
							break;
						}
						default: {
							this.router.navigateByUrl('/affiliate');
							break;
						}
					}
					break;
				}
				case 'corporate': {
					this.router.navigateByUrl('/user');
					break;
				}
				case 'travel_agent': {
					this.router.navigateByUrl('/travel_agent');
					break;
				}
				case 'sub_travel_agent': {
					this.router.navigateByUrl('/sub_travel_agent')
					break;
				}
				default: {
					break;
				}
			}
		}
	}
	ngAfterViewInit() {
		if (this.countryChangeObject) {
			this.countryChangeObject.destroy();
		}
		if (this.phoneInput) {
			const telOptions: any = this.commonServices.getTelInputOptions();
			this.countryChangeObject = intlTelInput(this.phoneInput.nativeElement, telOptions);
			this.syncPhonePadding();
		}


		this.addCustomCountrySearch(this.phoneInput.nativeElement);

		this.phoneInput.nativeElement.addEventListener('countrychange', () => {
			const countryData = this.countryChangeObject.getSelectedCountryData();
			console.log("in country change", countryData)
			this.onCountryChange(countryData)
			this.syncPhonePadding();
			this.loginForm?.get('phone')?.updateValueAndValidity();
			this.validatePhone();
		});

		// get login user details
		let loginData = JSON.parse(localStorage.getItem('userData'))
		if (loginData) {
			this.loginForm.patchValue({
				phone: loginData.Phone,
				role: loginData.RoleName
			})
			this.countryChangeObject.setCountry(loginData.PhoneCountry);
			this.changeDetectorRef.detectChanges();
			this.validatePhone(); // Check validation on initial load
		}

		if (this.inviteCode) {
			this.loadDriverInvite();
		}
	}

	ngOnInit(): void {
    console.log('ngonInit');

		this.loginForm = this.formBuilder.group({
			phone: ['', [
				Validators.required,
				Validators.minLength(4),
				Validators.maxLength(15),
				Validators.pattern("^[0-9+]*$"),
				this.customValidator.dashValidator(),
				this.customValidator.plusValidator(),
				this.leadingOneValidator()
			]],
			role: ['', Validators.required],
			invite_code: [''],
		});

		if (this.router.url === '/admin-login') {
			sessionStorage.setItem('clicked_login_role', 'admin');
		}
		else if (this.router.url === '/sub-admin-login') {
			sessionStorage.setItem('clicked_login_role', 'sub_admin');
		}
		// else if (!sessionStorage.getItem('clicked_login_role')) {
		//   sessionStorage.setItem('clicked_login_role', 'individual');
		// }

		this.route.queryParams.subscribe((params: any) => {
			if (params?.agency_name) {
				localStorage.setItem('agency_name', params.agency_name)
			}
			if (!params?.refferal_code) {
				return;
			}
			this.referralCode = this.decodeReferralCode(params.refferal_code)
			localStorage.setItem('invite_code', this.referralCode)
			console.log('Referral code->:', this.referralCode);
			this.loginForm.patchValue({
				invite_code: this.referralCode
			})
		})

		// The role is not part of the url anymore, '/login' is the only login route.
		// Old '/login/:role' links keep working: the role is picked up and the url is cleaned up.
		const urlRole = this.route.snapshot.params['role'];
		if (urlRole) {
			if (this.existRoles.includes(urlRole)) {
				sessionStorage.setItem('clicked_login_role', urlRole);
			}
			// Keep invite links intact so the code survives a page refresh.
			this.inviteCode = urlRole === 'driver' ? this.route.snapshot.params['inviteCode'] || null : null;
			if (!this.inviteCode) {
				this.location.replaceState('/login', window.location.search.replace('?', ''));
			} else {
				// the invite already picked the role: phones go straight to the number
				this.mobileStep = 2;
			}
		}

		const storedRole = sessionStorage.getItem('clicked_login_role') || '';
		this.setRole(this.existRoles.includes(storedRole) ? storedRole : 'driver');

		console.log('LOGIN fORM VALUE->:', this.loginForm.value);
	}

	// Prefill the phone the invite was sent to (an email-only invite has none).
	private loadDriverInvite() {
		this.showProgressBar = true;
		this.changeDetectorRef.detectChanges();
		this.authService.getDriverInvite(this.inviteCode).subscribe({
			next: (response: any) => {
				this.showProgressBar = false;
				const invite = response?.data ?? response;
				if (!invite?.phone) {
					return;
				}
				// setNumber also selects the flag; phone_country settles shared dial codes (+1)
				this.countryChangeObject.setNumber(`${invite.phone_isd || ''}${invite.phone}`);
				if (invite.phone_country) {
					this.countryChangeObject.setCountry(invite.phone_country);
				}
				this.loginForm.patchValue({ phone: String(invite.phone) });
				this.countryCode = invite.phone_isd || this.countryCode;
				this.phoneCountry = invite.phone_country || this.phoneCountry;
				this.validatePhone();
			},
			error: (err) => {
				// The interceptor shows the message.
				this.showProgressBar = false;
				this.leaveAcceptedInvite(err);
			}
		});
	}

	// Already accepted: the next Sign In is a normal login.
	private leaveAcceptedInvite(err: any) {
		if (err?.reason === 'accepted') {
			this.inviteCode = null;
			this.location.replaceState('/login');
		}
	}

	// referral codes arrive base64-encoded; tolerate '+' turned into spaces by url parsing,
	// url-safe base64, missing padding, and plain (non-encoded) codes
	private decodeReferralCode(raw: string): string {
		let value = String(raw).trim().replace(/ /g, '+').replace(/-/g, '+').replace(/_/g, '/');
		while (value.length % 4 !== 0) {
			value += '=';
		}
		try {
			return atob(value);
		} catch {
			return String(raw).trim();
		}
	}

	get roleCopy() {
		return this.roleCopyMap[this.Role]
			|| { eyebrow: `Welcome, ${this.format(this.Role)}`, headline: 'Sign in with your cell phone number.', lead: 'Sign in with your cell phone number.', points: [LoginComponent.phonePoint] };
	}

	get pageTitle(): string {
		switch (this.Role) {
			case 'admin': return 'Sign in as Admin';
			case 'sub_admin': return 'Sign in as Sub-admin';
			default: return 'Sign in or create an account';
		}
	}

	// Title of the highlighted card (a sub role shows its parent card's title).
	get selectedCardTitle(): string {
		return this.roleCards.find(card => this.isCardSelected(card.role))?.title || '';
	}

	goToPhoneStep() {
		this.mobileStep = 2;
		window.scrollTo(0, 0);
		// the phone input was hidden on step 1, so the dial-code width is measured now
		this.syncPhonePadding();
		setTimeout(() => this.phoneInput?.nativeElement?.focus());
	}

	// Mobile "Back": step 2 goes to the account types, otherwise leave the page.
	goBack() {
		if (this.showRoleCards && this.mobileStep === 2) {
			this.mobileStep = 1;
			window.scrollTo(0, 0);
			return;
		}
		this.router.navigateByUrl('/');
	}

	get showRoleCards(): boolean {
		return this.Role !== 'admin' && this.Role !== 'sub_admin';
	}

	get isSubRole(): boolean {
		return !!this.parentRole[this.Role];
	}

	isCardSelected(role: string): boolean {
		return this.Role === role || this.parentRole[this.Role] === role;
	}

	// The outlined button under "or": switch to the sub role, or back to the main one.
	get subRoleToggle(): { role: string; label: string; hint: string; icon: string } | null {
		switch (this.Role) {
			case 'travel_agent':
				return { role: 'sub_travel_agent', label: 'Sign in as Sub Advisor', hint: 'Associated with a Travel Advisor? Use this.', icon: 'bi-people' };
			case 'sub_travel_agent':
				return { role: 'travel_agent', label: 'Sign in as Travel Advisor', hint: 'Sign in with your Travel Advisor account.', icon: 'bi-person' };
			case 'driver':
				return { role: 'sub_affiliate', label: 'Sign in as Sub Affiliate', hint: 'Associated with a main Affiliate? Use this', icon: 'bi-people' };
			case 'sub_affiliate':
				return { role: 'driver', label: 'Sign in as Affiliate', hint: 'Sign in with your main affiliate account', icon: 'bi-person' };
			default:
				return null;
		}
	}

	get phoneInvalid(): boolean {
		const phone = this.f?.phone;
		return !!(phone?.errors && (phone.touched || phone.dirty || this.submitted));
	}

	// The number must start after the dial-code button, whose width depends on the
	// country (+1 vs +971). A global rule in styles.scss forces 90px !important on
	// these inputs, and intl-tel-input rewrites the inline padding on every country
	// change, so the measured width goes into a CSS variable on the wrapper instead
	// (login.component.scss applies it). The divider spacing lives in the scss.
	private syncPhonePadding() {
		requestAnimationFrame(() => {
			const input: HTMLElement = this.phoneInput?.nativeElement;
			const wrapper = input?.closest('.phone-field') as HTMLElement;
			const flag = wrapper?.querySelector('.iti__selected-flag') as HTMLElement;
			if (wrapper && flag && flag.offsetWidth) {
				wrapper.style.setProperty('--dial-code-width', `${flag.offsetWidth}px`);
			}
		});
	}

	loginSubTravelAgent() {
		this.setRole('sub_travel_agent');
	}
	loginSubAffiliate() {
		this.setRole('sub_affiliate');
	}
	onRoleChange(role: string) {
		this.setRole(role);
	}

	// keeps the selected role in the component/session only, never in the url
	private setRole(role: string) {
		this.Role = role;
		sessionStorage.setItem('clicked_login_role', role);
		this.loginForm.patchValue({
			role: role
		});
	}

	// loginbuttons
	loginButtons(role: string) {
		if (role != 'driver' && role != 'sub_admin') {
			this.errorDialogService.openDialog({
				errors: {
					error: 'Oops! Currently only Drivers are allowed to Sign In.User accounts coming soon! Recruiting quality vetted drivers, and chauffeurs, only at this time. Refer a trusted driver/ chauffeur to 1-800 - LIMO.COM now! You deserve the best.'
				}
			})
			return
		}
		//navigate to login screen
		this.setRole(role);
	}
	telInputObjectCell(obj) {
		this.countryChangeObject = obj;
	}

	customValidationFunction(group): any {
		if (!group.controls['phone'].value) {
			return null;
		}
		// Allow + symbol now
		return null;
	}
	format(value) {
		if (value === 'travel_agent') {
			return 'travel advisor';
		}
		if (value === 'sub_travel_agent') {
			return 'sub travel advisor';
		}
		return value ? value.replaceAll('_', ' ') : ''
	}

	onCountryChange(event) {
		this.countryCode = '+' + event.dialCode;
		this.phoneCountry = event.iso2;
	}

	get f() { return this.loginForm.controls; }
	clearAlert() {
		setTimeout(() => {
			this.alert_corporate = false;
			this.alert_individual = false;
			this.alert_travel_agent = false;
		}, 3000)
	}
	loginCheck() {
		this.submitted = true;
		this.loginForm?.get('phone')?.updateValueAndValidity();
		this.validatePhone();
		// stop here if form is invalid

		if (this.roleSelected == null || this.roleSelected == "") {
			this.loginForm.patchValue({
				role: this.Role
			})
		} else {
			this.loginForm.patchValue({
				role: this.roleSelected
			})
		}
		if (this.loginForm.invalid) {
			return;
		}
		if (this.loginForm?.get('invite_code').value) {
			localStorage.setItem('invite_code', this.loginForm?.get('invite_code').value)
		}
		this.disableSubmit = true; //disable submit button
		this.showProgressBar = true; //show progressbar

		this.loginForm.value.countryCode = this.countryCode
		this.loginForm.value.phoneCountry = this.phoneCountry;

		// Strip country code from phone number if present (to avoid duplication like +91+91...)
		if (this.loginForm.value.phone && this.countryCode && this.loginForm.value.phone.startsWith(this.countryCode)) {
			this.loginForm.value.phone = this.loginForm.value.phone.substring(this.countryCode.length);
		}

		// shown on the OTP page: "We sent a 6-digit code to +1 5551234567"
		sessionStorage.setItem('otp_phone', `${this.countryCode} ${this.loginForm.value.phone}`);

		// keep the base payload so the selected account can be sent with the same phone/role data
		this.baseLoginPayload = { ...this.loginForm.value };
		// Invites only apply to the Driver role.
		if (this.inviteCode && this.Role === 'driver') {
			this.baseLoginPayload.role = 'driver';
			this.baseLoginPayload.invite_token = this.inviteCode;
		}
		this.sendLoginOtp(this.baseLoginPayload);
	}

	// login-otp call shared by the normal Sign In and the "Associated accounts" selection
	private sendLoginOtp(payload: any, account?: any) {
		this.recaptchaService.execute('login').then(recaptchaToken => {
			const requestPayload = { ...payload, recaptchaToken };
			console.log("login form", requestPayload)
			this.authService.login(requestPayload)
			.pipe(
				catchError(err => {
					this.disableSubmit = false; //enable submit button
					this.showProgressBar = false; //hide progressbar
					this.loggingInAccount = null;
					if (payload.invite_token) {
						this.leaveAcceptedInvite(err);
					}
					return throwError(err);
				})
			)
			.subscribe((result: any) => {
				// multiple accounts linked to this phone number -> let the user pick one
				if (!account && result?.data?.select_account) {
					this.associatedAccounts = result.data.accounts || [];
					this.selectAccount = true;
					this.disableSubmit = false;
					this.showProgressBar = false;
					return;
				}
				// The driver account is created only after the OTP is verified, so there is no user id yet.
				if (result?.data?.is_invite) {
					saveDriverInviteSession({ inviteToken: payload.invite_token, loginPayload: payload });
					sessionStorage.setItem('isDriver', 'Driver');
					sessionStorage.removeItem('userId');
					sessionStorage.removeItem('family_id');
					const otp = result.data.user?.otp;
					const queryParams: any = { role: this.Role };
					if (otp && environment['environmentName'] !== 'Production') {
						queryParams.otp = otp;
					}
					this.router.navigate(['/otp'], { queryParams });
					return;
				}
				clearDriverInviteSession();
				this.response = result;
				var userId;
				var email;
				const selectedRole = Number(this.response?.data?.user?.role);
				if (account && (selectedRole === 10 || selectedRole === 2)) {
					// account picked from "Associated accounts": verify-otp needs
					// driver_id for role 10, userId for role 2 (handled in otp component via isDriver)
					userId = this.response?.data?.user?.id;
					email = this.response?.data?.user?.email;
					sessionStorage.setItem("isDriver", selectedRole === 10 ? 'Driver' : '');
				}
				else if (this.response?.data?.is_driver) {
					userId = this.response?.data?.user?.id
					email = this.response?.data?.user?.email
					sessionStorage.setItem("isDriver", 'Driver')
				}
				else {
					userId = this.response?.data?.id;
					email = this.response?.data?.email
					sessionStorage.setItem("isDriver", '')
				}
				sessionStorage.setItem('userId', '' + userId);
				if (this.response.data.family_data?.id) {
					sessionStorage.setItem('family_id', this.response.data.family_data.id)
				} else {
					sessionStorage.removeItem('family_id');
				}

				if (environment['environmentName'] !== 'Production') {

					console.log('role', this.Role)
					this.router.navigateByUrl('/otp' + `?otp=${result.data.otp}` + `&role=${this.Role}` + `&email=${email}`);
				} else {
					this.router.navigateByUrl('/otp' + `?role=${this.Role}`);
				}
			});
		}).catch(() => {
			this.disableSubmit = false;
			this.showProgressBar = false;
			this.loggingInAccount = null;
		});
	}

	// "Login" on one of the associated account cards
	loginWithAccount(account: any) {
		if (this.loggingInAccount) {
			return;
		}
		const payload: any = {
			...this.baseLoginPayload,
			account_type: account.account_type,
			invite_code: this.baseLoginPayload?.invite_code || '',
		};
		if (account.account_type === 'driver') {
			payload.driver_id = account.driver_id;
		}
		this.loggingInAccount = account;
		this.showProgressBar = true;
		this.sendLoginOtp(payload, account);
	}

	// go back to the phone number form
	backToPhoneLogin() {
		this.selectAccount = false;
		this.associatedAccounts = [];
		this.loggingInAccount = null;
		this.showProgressBar = false;
		this.syncPhonePadding();
	}

	accountTitle(account: any): string {
		return account?.account_type === 'driver' ? 'Driver account' : 'Company account';
	}

	accountDescription(account: any): string {
		return account?.account_type === 'driver'
			? 'View your assigned trips and driving activity.'
			: 'Manage your company, fleet and bookings.';
	}
	numberOnly(event: any): boolean {
		const charCode = (event.which) ? event.which : event.keyCode;
		// Allow: backspace, delete, tab, escape, enter, + symbol (43)
		if (charCode === 43) {
			return true;
		}
		if (charCode > 31 && (charCode < 48 || charCode > 57)) {
			return false;
		}
		return true;
	}

	isFlagPlusOne(): boolean {
		if (this.countryChangeObject) {
			const countryData = this.countryChangeObject.getSelectedCountryData();
			if (countryData && countryData.dialCode) {
				return String(countryData.dialCode) === '1';
			}
		}
		return this.countryCode === '+1' || this.countryCode === '1';
	}

	hasLeadingOneError(phoneVal: any): boolean {
		if (!this.isFlagPlusOne()) {
			return false;
		}
		if (!phoneVal) {
			return false;
		}
		let str = String(phoneVal).trim();
		if (str.startsWith('+1')) {
			str = str.substring(2).trim();
		} else if (str.startsWith('+')) {
			str = str.substring(1).trim();
		}
		const firstDigit = str.replace(/\D/g, '').charAt(0);
		return firstDigit === '1';
	}

	leadingOneValidator(): ValidatorFn {
		return (control: AbstractControl): ValidationErrors | null => {
			if (!control.value) {
				return null;
			}
			if (this.hasLeadingOneError(control.value)) {
				return { invalidLeadingOne: '1st digit of phone number should not be 1' };
			}
			return null;
		};
	}

	validatePhone() {
		const value = this.loginForm?.get('phone')?.value;
		if (!value) {
			// If empty, let required validator handle it. Remove our intl / leading-one errors if present.
			if (this.f.phone.errors) {
				const { invalidIntl, invalidLeadingOne, ...otherErrors } = this.f.phone.errors;
				this.f.phone.setErrors(Object.keys(otherErrors).length > 0 ? otherErrors : null);
			}
			return;
		}

		if (this.hasLeadingOneError(value)) {
			const currentErrors = this.f.phone.errors || {};
			const { invalidIntl, ...remainingErrors } = currentErrors;
			this.f.phone.setErrors({
				...remainingErrors,
				invalidLeadingOne: '1st digit of phone number should not be 1',
				invalidIntl: '1st digit of phone number should not be 1'
			});
			return;
		}

		// Remove invalidLeadingOne error if exists
		if (this.f.phone.errors?.invalidLeadingOne) {
			const { invalidLeadingOne, ...otherErrors } = this.f.phone.errors;
			this.f.phone.setErrors(Object.keys(otherErrors).length > 0 ? otherErrors : null);
		}

		if (this.countryChangeObject) {
			const isValid = this.countryChangeObject.isValidNumber();
			// If valid, clears this specific error. Note: other validators might still run.
			// But since we are manually setting errors, we need to be careful not to clear others if we use setErrors(null).
			// However, setErrors({...}) overwrites.
			// Better strategy: If invalid, add to errors. If valid, remove from errors.

			if (!isValid) {
				const errorCode = this.countryChangeObject.getValidationError();
				// standard 1:1 mapping for intl-tel-input error codes [0-4]
				const errorMsg = ["Invalid phone number", "Invalid country code", "Invalid phone number", "Invalid phone number", "Invalid phone number"][errorCode] || "Invalid phone number";

				const currentErrors = this.f.phone.errors || {};
				this.f.phone.setErrors({ ...currentErrors, 'invalidIntl': errorMsg });
			} else {
				// Remove invalidIntl error if exists
				if (this.f.phone.errors) {
					const { invalidIntl, ...otherErrors } = this.f.phone.errors;
					// If no other errors, set to null
					this.f.phone.setErrors(Object.keys(otherErrors).length > 0 ? otherErrors : null);
				}
			}
		}
	}

	private addCustomCountrySearch(element: HTMLElement) {
		element.addEventListener('open:countrydropdown', () => {
			const container = element.closest('.iti');
			const dropdown = container?.querySelector('.iti__country-list');
			if (!dropdown) return;

			// Check if search already exists
			if (dropdown.querySelector('.iti-search-input')) return;

			// Create search container
			const searchContainer = document.createElement('div');
			searchContainer.className = 'iti-search-container';

			// Create search input
			const searchInput = document.createElement('input');
			searchInput.type = 'text';
			searchInput.className = 'iti-search-input';
			searchInput.placeholder = 'Search country...';

			searchContainer.appendChild(searchInput);

			// Prevent dropdown from closing when interacting with search
			searchInput.addEventListener('click', (e) => e.stopPropagation());
			searchInput.addEventListener('keydown', (e) => e.stopPropagation());

			// Insert at top of dropdown
			dropdown.insertBefore(searchContainer, dropdown.firstChild);

			// Focus on search
			setTimeout(() => searchInput.focus(), 100);

			// Filter countries on input
			searchInput.addEventListener('input', (e: any) => {
				e.stopPropagation();
				const searchTerm = e.target.value.toLowerCase();
				const countries = dropdown.querySelectorAll('.iti__country');
				let hasVisible = false;

				countries.forEach((country: any) => {
					// Search in the full text (Name + Dial Code)
					const text = country.textContent?.toLowerCase() || '';

					if (text.includes(searchTerm)) {
						country.classList.remove('iti__hide');
						country.style.display = 'block'; // Force show
						hasVisible = true;
					} else {
						country.classList.add('iti__hide');
						country.style.display = 'none'; // Force hide
					}
				});

				// Handle No Results
				let noResults = dropdown.querySelector('.iti-no-results');
				if (!noResults) {
					noResults = document.createElement('div');
					noResults.className = 'iti-no-results';
					noResults.textContent = 'No results found';
					dropdown.appendChild(noResults);
				}

				if (!hasVisible && searchTerm) {
					(noResults as HTMLElement).style.display = 'block';
				} else {
					(noResults as HTMLElement).style.display = 'none';
				}

				// Show all if search is empty
				if (!searchTerm) {
					countries.forEach((country: any) => {
						country.classList.remove('iti__hide');
						country.style.display = 'block';
					});
					(noResults as HTMLElement).style.display = 'none';
				}
			});
		});
	}
}
