import { AfterViewInit, Component, ElementRef, EventEmitter, OnDestroy, OnInit, QueryList, ViewChild, ViewChildren, isDevMode } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormControl, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import * as moment from 'moment';
import { SharedModule } from '../../shared/shared.module';
import { NgxSpinnerService } from 'ngx-spinner';
import { ErrorDialogService } from '../../../services/error-dialog/errordialog.service';
import { ActivatedRoute, Router } from '@angular/router';
import { CustomvalidationService } from '../../../services/customvalidation.service';
import { pluck } from 'rxjs/operators';
import { AdminService } from '../../../services/admin.service';
import { QuotebotService } from '../../../services/quotebot.service';
import { CommonService } from '../../../services/common.service';
import { GoogleMap } from '@angular/google-maps';
import * as intlTelInput from 'intl-tel-input';
import { attachPlaceAutocompleteElement, clearPlaceAutocompleteDisplay, getBookingAddressSyncControl, getPlaceAutocompleteDisplayValue, syncPlaceAutocompleteDisplay, generatePlacesSessionToken } from '../../../utils/google-place-autocomplete';
import { AmenitiesService } from 'src/app/services/amenities.service';

declare var $: any


@Component({
	selector: 'app-new-booking',
	templateUrl: './new-booking.component.html',
	styleUrls: ['./new-booking.component.scss']
})
export class NewBookingComponent implements OnInit, AfterViewInit, OnDestroy {
	@ViewChild('cellInput', { static: false }) cellInput!: ElementRef;

	@ViewChild('pickupInput') pickupInput!: ElementRef;
	@ViewChild('dropoffInput') dropoffInput!: ElementRef;
	@ViewChild('loosecustomerInput') loosecustomerInput!: ElementRef;
	@ViewChild('return_pickupInput') return_pickupInput!: ElementRef;
	@ViewChild('return_dropoffInput') return_dropoffInput!: ElementRef;
	@ViewChild('fboAddressInput') fboAddressInput!: ElementRef;
	@ViewChild('returnFboAddressInput') returnFboAddressInput!: ElementRef;
	@ViewChild('pickupAirportInput') pickupAirportInput!: ElementRef;
	@ViewChild('dropoffAirportInput') dropoffAirportInput!: ElementRef;
	@ViewChild('returnPickupAirportInput') returnPickupAirportInput!: ElementRef;
	@ViewChild('returnDropoffAirportInput') returnDropoffAirportInput!: ElementRef;
	@ViewChildren('extraStopInput') extraStopInputs!: QueryList<ElementRef>;
	@ViewChildren('returnExtraStopInput') returnExtraStopInputs!: QueryList<ElementRef>;




	todays_date: string = moment().format('YYYY-MM-DD');
	dynamicImageUrl: string = 'https://1800limoapi.infodevbox.com/storage/images/rEu5OQ7U4fsUhn0qikabAeLbQEonNxYHZiNfKo8S.png'; // Replace with your dynamic URL
	driverImgUrl: string = "../../../../assets/images/driverImg.jpg"
	vehicleImgUrl: string = ""
	minDate = new Date();

	booking_params: any = {
		transfer_types: ["airport_to_city", "airport_to_airport", "airport_to_cruise", "city_to_city", "city_to_airport", "city_to_cruise", "cruise_to_airport", "cruise_to_city"],
		client_account_types: ['individual', 'travel_planner', 'loose_customer'],
		affiliate_accounts: ['affiliate', 'loose_affiliate'],
		numbers: (() => {
			let arr = []
			for (let i = 0; i <= 1000; i++) {
				arr.push(i)
			}
			return arr
		})(),
		years: (() => {
			let arr = []
			let i = 0;
			let year = new Date().getFullYear();
			while (i <= 15) {
				arr.push(year + i);
				i++;
			}
			return arr
		})(),
		chevrons: {
			languages: false,
			dresses: false,
			amenities: false,
			images: false,
			taxnrates: false,
		}
	}

	months: any = [{ value: '01' }, { value: '02' }, { value: '03' }, { value: '04' }, { value: '05' }, { value: '06' }, { value: '07' }, { value: '08' }, { value: '09' }, { value: '10' }, { value: '11' }, { value: '12' }]
	monthOptions: any = [...this.months]
	//[{value:'01'},{value:'02'},{value:'03'},{value:'04'},{value:'05'},{value:'06'},{value:'07'},{value:'08'},{value:'09'},{value:'10'},{value:'11'},{value:'12'}]

	LCTelObject: any
	PaxTelObject: any
	DrvTelObject: any
	LATelObject: any

	BookingForm: FormGroup
	RatesForm: any
	ReturnRatesForm: any

	booking_id: number = 0

	driver_image: Record<string, any> = {}
	vehicle_image: Record<string, any> = {}

	BigData: any
	BigData_COPY: any
	AffiliateInformation: Record<string, any> = {}
	activeCustomAddressDropdown: string | null = null;
	activeCustomAirportDropdown: string | null = null;
	private customAddressDropdownBlurTimeout?: ReturnType<typeof setTimeout>;
	private customAirportDropdownBlurTimeout?: ReturnType<typeof setTimeout>;
	private customPlacesService?: google.maps.places.PlacesService;
	private customAddressSearchVersion: Record<string, number> = {};
	private customAirportSearchVersion: Record<string, number> = {};
	private customAddressSearchLoading: Record<string, boolean> = {};
	private customAirportSearchLoading: Record<string, boolean> = {};
	private customAddressOptions: Record<string, Array<any>> = {};
	private customAirportOptions: Record<string, Array<any>> = {};
	private customAirportSearchDebounceTimers: Record<string, ReturnType<typeof setTimeout>> = {};
	private customAirportAutocompleteSessionTokens: Record<string, string> = {};
	ClientAccounts: Array<Record<string, any>> = []
	AffiliateAccounts: Array<Record<string, any>> = []
	VehicleList: Array<Record<string, any>> = []
	DriverList: Array<Record<string, any>> = []
	vehicleType_arr: any;
	vehicleMake_arr: any;
	vehicleModal_arr: any;
	vehicleYear_arr: any;
	vehicleColor_arr: any;
	firstLoadVehicleId: any;
	proceed: boolean = true
	chosen_user: Record<string, any>

	distance: number = 0
	return_distance: number = 0
	distance_for_rates: string = ''
	amenities: Array<string> = []

	init_rates: boolean = false
	init_return_rates: boolean = false
	is_loose_customer_unique: boolean = false
	is_booking_edit_case: boolean = false
	reset_button: boolean = false
	submitBookingForm: boolean;
	affiliate_id: any;
	newBooking: boolean = false;
	QB_vehicle_id: any = null;
	unique_key: any;
	firstLoadAffiliateId: void;
	updateType: any = 'create';
	bookingResponse: any;
	service_type: any = 'one_way';
	transfer_type: any = 'city_to_city'
	return_transfer_type: any = 'city_to_city'
	number_of_hours: any = '2';
	confirmMsg: any;
	booking_data: any;
	extraStops_rate: any = 0
	selectedVehicle: any;
	is_master_vehicle: boolean = false
	driver_info: any;
	master_vehicle_id: any;
	bookingType: any;
	subtotal: any = 0;
	grandtotal: any = 0;
	r_subtotal: any = 0;
	rateArray: any;
	returnRateArray: any;
	min_rate_involved: boolean = false;
	currencyObj: any;
	currencySymbol: any;
	numberOfHoursError: boolean = false;

	constructor(
		private $form: FormBuilder,
		private $api: AdminService,
		private $quotebotService: QuotebotService,
		private $shared: SharedModule,
		private $spinner: NgxSpinnerService,
		private $errors: ErrorDialogService,
		private $router: Router,
		private $routeurl: ActivatedRoute,
		private customValidator: CustomvalidationService,
		private commonServices: CommonService,
		private el: ElementRef,
		 private amenitiesService: AmenitiesService
	) {
		console.log('hi---->> in constructor')
	}

	ngOnInit(): void {

		// build the form first 
		this.$spinner.show('fetchspinner');


		this.buildBookingForm()
		this.$routeurl.queryParams.subscribe((params: any) => {
			if (params && params.bookingId && !this.booking_id) {
				this.is_booking_edit_case = true
				this.updateType = params.updateType
				this.SetFormValue('reservation_id', params.bookingId)
				params.updateType ? this.SetFormValue('updateType', params.updateType) : this.SetFormValue('updateType', 'edit')
			}
			if (params && params.new == 'true') {
				this.newBooking = params.new == 'true'
				this.affiliate_id = parseInt(params.affiliate_id)
			}
			if (params.is_master_vehicle == 'true') {
				this.is_master_vehicle = true
				this.master_vehicle_id = params.vehicle_id
			}
			if (params && params.updateType) {
				this.bookingType = params.updateType
			}
			else {
				this.resetFields()
			}

			this.currencyObj = JSON.parse(sessionStorage.getItem('currencyData'))
			this.currencySymbol = this.currencyObj?.symbol
			// place in query params to reinitialise things when modes of new and edit are toggled
			// Subscriptions
			this.Subscriptions()
			this.fetchClientAccounts('individual')
			this.fetchAffiliates('affiliate')
			this.select(true, 'driver_languages', 1)
		})
		// fetch the big data
		this.fetchAirportsAndBigData()

	}

	ngOnDestroy(): void {
		Object.values(this.customAirportSearchDebounceTimers).forEach((timer) => clearTimeout(timer));
		this.customAirportSearchDebounceTimers = {};
		this.customAirportAutocompleteSessionTokens = {};
	}


	buildBookingData() {
		console.log('rebuild booking data')
		this.booking_data = {
			vehicle_id: this.BookingForm.get('vehicle_id').value,
			return_vehicle_id: this.BookingForm.get('vehicle_id').value,
			transfer_type: this.transfer_type,
			service_type: this.service_type,
			numberOfVehicles: 1,
			distance: this.distance,
			return_distance: this.return_distance,
			no_of_hours: this.number_of_hours,
			is_master_vehicle: this.is_master_vehicle,
			// Outbound
			pickup: this.BookingForm.get('pickup').value,
			pickup_latitude: this.BookingForm.get('pickup_latitude').value,
			pickup_longitude: this.BookingForm.get('pickup_longitude').value,
			pickup_airport: this.BookingForm.get('pickup_airport').value,
			pickup_airport_name: this.BookingForm.get('pickup_airport_name').value,
			pickup_airport_latitude: this.BookingForm.get('pickup_airport_latitude').value,
			pickup_airport_longitude: this.BookingForm.get('pickup_airport_longitude').value,
			dropoff: this.BookingForm.get('dropoff').value,
			dropoff_latitude: this.BookingForm.get('dropoff_latitude').value,
			dropoff_longitude: this.BookingForm.get('dropoff_longitude').value,
			dropoff_airport: this.BookingForm.get('dropoff_airport').value,
			dropoff_airport_name: this.BookingForm.get('dropoff_airport_name').value,
			dropoff_airport_latitude: this.BookingForm.get('dropoff_airport_latitude').value,
			dropoff_airport_longitude: this.BookingForm.get('dropoff_airport_longitude').value,
			extra_stops: this.BookingForm.get('extra_stops').value,
			pickup_time: this.BookingForm.get('pickup_time').value,
			// Return
			return_pickup: this.BookingForm.get('return_pickup').value,
			return_pickup_latitude: this.BookingForm.get('return_pickup_latitude').value,
			return_pickup_longitude: this.BookingForm.get('return_pickup_longitude').value,
			return_pickup_airport: this.BookingForm.get('return_pickup_airport').value,
			return_pickup_airport_name: this.BookingForm.get('return_pickup_airport_name').value,
			return_pickup_airport_latitude: this.BookingForm.get('return_pickup_airport_latitude').value,
			return_pickup_airport_longitude: this.BookingForm.get('return_pickup_airport_longitude').value,
			return_dropoff: this.BookingForm.get('return_dropoff').value,
			return_dropoff_latitude: this.BookingForm.get('return_dropoff_latitude').value,
			return_dropoff_longitude: this.BookingForm.get('return_dropoff_longitude').value,
			return_dropoff_airport: this.BookingForm.get('return_dropoff_airport').value,
			return_dropoff_airport_name: this.BookingForm.get('return_dropoff_airport_name').value,
			return_dropoff_airport_latitude: this.BookingForm.get('return_dropoff_airport_latitude').value,
			return_dropoff_airport_longitude: this.BookingForm.get('return_dropoff_airport_longitude').value,
			return_extra_stops: this.BookingForm.get('return_extra_stops').value,
			return_pickup_time: this.BookingForm.get('return_pickup_time').value,
			selected_amenities: this.amenitiesService.getCurrentValue(),
			return_selected_amenities: this.service_type === 'round_trip' ? [...this.amenities] : [],
		}
		let vehicle_id = this.is_master_vehicle ? this.master_vehicle_id : this.booking_data?.vehicle_id
		this.booking_data['vehicle_id'] = vehicle_id
		// if (!vehicle_id) return;
		console.log('fetch rates with', vehicle_id, this.booking_data)
		this.$api.fetchRatesByAffiliateVeh(vehicle_id, this.booking_data).subscribe((response: any) => {
			this.subtotal = 0
			this.r_subtotal = 0
			this.min_rate_involved = response?.data?.min_rate_involved
			this.rateArray = response?.data?.rateArray
			this.returnRateArray = response?.data?.retrunRateArray
			for (let outerKey in response?.data?.rateArray) {
				if (response?.data?.rateArray.hasOwnProperty(outerKey)) {
					const innerObject = response?.data?.rateArray[outerKey];
					for (let innerKey in innerObject) {
						if (innerObject.hasOwnProperty(innerKey)) {
							this.subtotal += innerObject[innerKey].amount

						}
					}
				}
			}
			if (this.booking_data.service_type == 'round_trip') {
				for (let outerKey in response?.data?.retrunRateArray) {
					if (response?.data?.retrunRateArray.hasOwnProperty(outerKey)) {
						const innerObject = response?.data?.retrunRateArray[outerKey];
						for (let innerKey in innerObject) {
							if (innerObject.hasOwnProperty(innerKey)) {
								this.r_subtotal += innerObject[innerKey].amount

							}
						}
					}
				}
			}

		});
	}
	ngAfterViewInit(): void {

		this.initphonefield()

		this.initAllAutocompletes()

		// Re-initialize when dynamic views update
		this.extraStopInputs.changes.subscribe(() => {
			setTimeout(() => this.initAllAutocompletes(), 100);
		});

		this.returnExtraStopInputs.changes.subscribe(() => {
			setTimeout(() => this.initAllAutocompletes(), 100);
		});

		console.log('<<<<<<<<<<<<<<<<<<<<<-----------ng after view init--------------->>>>>>>>>>>>>')
		if (this.updateType == 'repeat' || this.updateType == 'return' || this.updateType == 'edit') {
			this.scroll('id="pickup_address"')
			this.SetFormValue('pickup_date', moment().format('YYYY-MM-DD'))
		}


	}

	initphonefield() {

		if (this.cellInput) {
			console.log("in phone", this.cellInput, this.cellInput.nativeElement)
			if (this.PaxTelObject) {
				this.PaxTelObject.destroy();
			}
			// Robust check for any instance (including from directives)
			const existing = (window as any).intlTelInputGlobals?.getInstance(this.cellInput.nativeElement);
			if (existing) {
				existing.destroy();
			}
			const looseCustomerGroup = this.BookingForm.get('loose_customer') as FormGroup;
			const lcCountry = String(
				looseCustomerGroup?.get('phone_country')?.value
				|| this.BookingForm.get('passenger_cell_country')?.value
				|| 'us'
			).toLowerCase();
			const telOptions: any = this.commonServices.getTelInputOptions(lcCountry);
			this.PaxTelObject = intlTelInput(this.cellInput.nativeElement, telOptions);
			this.LCTelObject = this.PaxTelObject;

			const countryData = this.PaxTelObject.getSelectedCountryData();
			if (countryData?.dialCode) {
				looseCustomerGroup.patchValue({
					phone_isd: '+' + countryData.dialCode,
					phone_country: countryData.iso2
				}, { emitEvent: false });

				this.BookingForm.patchValue({
					passenger_cell_isd: '+' + countryData.dialCode,
					passenger_cell_country: countryData.iso2
				}, { emitEvent: false });
			}

			this.addCustomCountrySearch(this.cellInput.nativeElement);

			this.cellInput.nativeElement.addEventListener('countrychange', () => {
				const countryData = this.PaxTelObject.getSelectedCountryData();
				console.log("in country change", countryData)
				this.onLCTeleCountryChange(countryData)
			});

		}


	}

	initAllAutocompletes() {
		setTimeout(() => {
			this.resyncAirportAutocompleteDisplays();
		}, 200);
	}

	initAutocomplete(input: ElementRef, control: string, index?: number, is_return: boolean = false) {
		const nativeInput = input instanceof ElementRef ? input.nativeElement : input;
		console.log("initautocomplete", nativeInput)

		void attachPlaceAutocompleteElement(
			nativeInput,
			{
				types: ['geocode', 'establishment'],
				fields: ['formatted_address', 'geometry', 'place_id', 'name', 'address_components', 'types'],
				syncControl: getBookingAddressSyncControl(this.BookingForm, control, index),
			},
			(place) => {
				if (!place.geometry || !place.geometry.location) return;

				const formattedAddress = place.formatted_address ?? '';
				const placeName = place.name ?? '';
				const displayAddress = placeName ? `${placeName} - ${formattedAddress}` : formattedAddress;
				const placeId = place.place_id ?? '';
				const location = {
					latitude: place.geometry.location.lat(),
					longitude: place.geometry.location.lng()
				};

				if (control === 'loose_customer') {
					this.fillLooseCustomerAddress(place);
					nativeInput.value = displayAddress;
					return;
				}

				if (control === 'extra_stops' || control === 'return_extra_stops') {
					this.fillExtraStop(!!is_return, index!, {
						formatted_address: formattedAddress,
						display_address: displayAddress,
						place_id: placeId
					}, location);
				} else {
					this.fillAddress(control, { formatted_address: formattedAddress, display_address: displayAddress });
					this.fillLocationPoints(control, location);
					this.SetFormValue(control + '_place_id', placeId);
					nativeInput.value = displayAddress;
				}
			}
		);
	}

	initAirportAutocomplete(input: ElementRef | HTMLInputElement, control: string) {
		const nativeInput = input instanceof ElementRef ? input.nativeElement : input;
		console.log("init airport autocomplete", nativeInput, control)

		void attachPlaceAutocompleteElement(
			nativeInput,
			{
				airportField: true,
				syncControl: this.BookingForm.get(`${control}_option`) ?? undefined,
			},
			(place) => {
				if (!place.geometry || !place.geometry.location) return;
				this.handleAirportPlaceSelection(control, place);
				nativeInput.value = this.getAirportSelectionLabel(place);
			}
		);
	}

	private isTouchBookingInteraction(): boolean {
		if (typeof window === 'undefined') {
			return false;
		}

		return window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 1024;
	}

	private getGoogleMapsApiKey(): string {
		if (typeof document === 'undefined') {
			return '';
		}

		const script = Array.from(document.querySelectorAll('script[src]')).find((item) =>
			item.getAttribute('src')?.includes('maps.googleapis.com/maps/api/js')
		);

		if (!script) {
			return '';
		}

		try {
			const scriptUrl = new URL(script.getAttribute('src') || '', window.location.origin);
			return scriptUrl.searchParams.get('key') || '';
		} catch {
			return '';
		}
	}

	private getCustomPlacesService(): google.maps.places.PlacesService | null {
		if (typeof google === 'undefined' || !google?.maps?.places) {
			return null;
		}

		if (!this.customPlacesService) {
			this.customPlacesService = new google.maps.places.PlacesService(document.createElement('div'));
		}

		return this.customPlacesService;
	}

	getExtraStopFieldKey(isReturn: boolean, index: number): string {
		return `${isReturn ? 'return_extra_stops' : 'extra_stops'}:${index}`;
	}

	private parseExtraStopFieldKey(fieldName: string): { formArrayName: 'extra_stops' | 'return_extra_stops'; index: number } | null {
		const match = String(fieldName || '').match(/^(extra_stops|return_extra_stops):(\d+)$/);
		if (!match) {
			return null;
		}

		return {
			formArrayName: match[1] as 'extra_stops' | 'return_extra_stops',
			index: Number(match[2])
		};
	}

	private getExtraStopGroup(fieldName: string): FormGroup | null {
		const parsedField = this.parseExtraStopFieldKey(fieldName);
		if (!parsedField) {
			return null;
		}

		return ((this.BookingForm.get(parsedField.formArrayName) as FormArray)?.at(parsedField.index) as FormGroup) || null;
	}

	private getCustomAddressFieldValue(fieldName: string): string {
		if (fieldName === 'loose_customer_address') {
			return String(this.BookingForm.get('loose_customer.address')?.value || '').trim();
		}

		const extraStopGroup = this.getExtraStopGroup(fieldName);
		if (extraStopGroup) {
			return String(extraStopGroup.get('address')?.value || '').trim();
		}

		return String(this.BookingForm.get(fieldName)?.value || '').trim();
	}

	private setCustomAddressFieldValue(fieldName: string, value: string): void {
		if (fieldName === 'loose_customer_address') {
			(this.BookingForm.get('loose_customer') as FormGroup)?.patchValue({
				address: value,
				place_id: '',
				latitude: '',
				longitude: '',
				country: '',
				state: '',
				city: '',
				zipCode: ''
			}, { emitEvent: false });
			return;
		}

		const extraStopGroup = this.getExtraStopGroup(fieldName);
		if (extraStopGroup) {
			extraStopGroup.patchValue({
				address: value,
				place_id: '',
				latitude: '',
				longitude: ''
			}, { emitEvent: false });
			return;
		}

		this.BookingForm.get(fieldName)?.setValue(value, { emitEvent: false });
		this.BookingForm.get(`${fieldName}_place_id`)?.setValue('', { emitEvent: false });
		this.BookingForm.get(`${fieldName}_latitude`)?.setValue('', { emitEvent: false });
		this.BookingForm.get(`${fieldName}_longitude`)?.setValue('', { emitEvent: false });
	}

	private getPredictionTextValue(value: any): string {
		if (!value) {
			return '';
		}
		if (typeof value === 'string') {
			return value.trim();
		}
		if (typeof value?.text === 'string') {
			return value.text.trim();
		}
		if (typeof value?.text?.text === 'string') {
			return value.text.text.trim();
		}
		return '';
	}

	private nextCustomSearchVersion(kind: 'address' | 'airport', fieldName: string): number {
		const versionMap = kind === 'address' ? this.customAddressSearchVersion : this.customAirportSearchVersion;
		const nextVersion = (versionMap[fieldName] || 0) + 1;
		versionMap[fieldName] = nextVersion;
		return nextVersion;
	}

	private isLatestCustomSearchVersion(kind: 'address' | 'airport', fieldName: string, version: number): boolean {
		const versionMap = kind === 'address' ? this.customAddressSearchVersion : this.customAirportSearchVersion;
		return (versionMap[fieldName] || 0) === version;
	}

	private setCustomSearchLoading(kind: 'address' | 'airport', fieldName: string, isLoading: boolean): void {
		const loadingMap = kind === 'address' ? this.customAddressSearchLoading : this.customAirportSearchLoading;
		loadingMap[fieldName] = isLoading;
	}

	isCustomSearchLoading(kind: 'address' | 'airport', fieldName: string): boolean {
		const loadingMap = kind === 'address' ? this.customAddressSearchLoading : this.customAirportSearchLoading;
		return !!loadingMap[fieldName];
	}

	private setCustomOptions(kind: 'address' | 'airport', fieldName: string, options: Array<any>): void {
		const optionsMap = kind === 'address' ? this.customAddressOptions : this.customAirportOptions;
		optionsMap[fieldName] = options;
	}

	getCustomAddressOptions(fieldName: string): Array<any> {
		return this.customAddressOptions[fieldName] || [];
	}

	getCustomAirportOptions(fieldName: string): Array<any> {
		return this.customAirportOptions[fieldName] || [];
	}

	private hasResolvedCustomAirportSelection(fieldName: string): boolean {
		const selectedId = this.BookingForm?.get(fieldName)?.value;
		const displayValue = String(this.BookingForm?.get(`${fieldName}_option`)?.value || '').trim();
		const latitude = this.BookingForm?.get(`${fieldName}_latitude`)?.value;
		const longitude = this.BookingForm?.get(`${fieldName}_longitude`)?.value;

		return !!selectedId
			&& !!displayValue
			&& latitude !== ''
			&& latitude !== null
			&& latitude !== undefined
			&& longitude !== ''
			&& longitude !== null
			&& longitude !== undefined;
	}

	private getResolvedCustomAirportOption(fieldName: string): any | null {
		if (!this.hasResolvedCustomAirportSelection(fieldName)) {
			return null;
		}

		const selectedId = this.BookingForm?.get(fieldName)?.value;
		const displayValue = String(this.BookingForm?.get(`${fieldName}_option`)?.value || '').trim();
		const latitude = this.BookingForm?.get(`${fieldName}_latitude`)?.value;
		const longitude = this.BookingForm?.get(`${fieldName}_longitude`)?.value;

		if (!displayValue) {
			return null;
		}

		return {
			placeId: selectedId,
			name: displayValue,
			description: displayValue,
			secondaryText: '',
			isTerminal: displayValue.toLowerCase().includes('terminal'),
			latitude,
			longitude
		};
	}

	getVisibleCustomAirportOptions(fieldName: string): Array<any> {
		const options = this.getCustomAirportOptions(fieldName);
		if (options?.length) {
			return options;
		}

		const selectedOption = this.getResolvedCustomAirportOption(fieldName);
		return selectedOption ? [selectedOption] : [];
	}

	isCustomAddressDropdownOpen(fieldName: string): boolean {
		return this.activeCustomAddressDropdown === fieldName;
	}

	isCustomAirportDropdownOpen(fieldName: string): boolean {
		return this.activeCustomAirportDropdown === fieldName;
	}

	shouldShowCustomPrompt(kind: 'address' | 'airport', fieldName: string): boolean {
		const value = kind === 'address'
			? this.getCustomAddressFieldValue(fieldName)
			: String(this.BookingForm?.get(`${fieldName}_option`)?.value || '').trim();
		const isOpen = kind === 'address' ? this.isCustomAddressDropdownOpen(fieldName) : this.isCustomAirportDropdownOpen(fieldName);
		return isOpen && !value && !this.isCustomSearchLoading(kind, fieldName);
	}

	shouldShowCustomEmpty(kind: 'address' | 'airport', fieldName: string): boolean {
		const value = kind === 'address'
			? this.getCustomAddressFieldValue(fieldName)
			: String(this.BookingForm?.get(`${fieldName}_option`)?.value || '').trim();
		const isOpen = kind === 'address' ? this.isCustomAddressDropdownOpen(fieldName) : this.isCustomAirportDropdownOpen(fieldName);
		const options = kind === 'address' ? this.getCustomAddressOptions(fieldName) : this.getVisibleCustomAirportOptions(fieldName);
		return isOpen && !!value && !this.isCustomSearchLoading(kind, fieldName) && !options.length;
	}

	private clearCustomAddressDropdownBlurTimer(): void {
		if (this.customAddressDropdownBlurTimeout) {
			clearTimeout(this.customAddressDropdownBlurTimeout);
			this.customAddressDropdownBlurTimeout = undefined;
		}
	}

	private clearCustomAirportDropdownBlurTimer(): void {
		if (this.customAirportDropdownBlurTimeout) {
			clearTimeout(this.customAirportDropdownBlurTimeout);
			this.customAirportDropdownBlurTimeout = undefined;
		}
	}

	openCustomAddressDropdown(fieldName: string): void {
		this.clearCustomAddressDropdownBlurTimer();
		this.closeCustomAirportDropdown();
		this.activeCustomAddressDropdown = fieldName;
		void this.searchCustomAddress(fieldName, this.getCustomAddressFieldValue(fieldName));
	}

	closeCustomAddressDropdown(fieldName?: string): void {
		this.clearCustomAddressDropdownBlurTimer();
		if (!fieldName || this.activeCustomAddressDropdown === fieldName) {
			this.activeCustomAddressDropdown = null;
		}
	}

	openCustomAirportDropdown(fieldName: string): void {
		this.clearCustomAirportDropdownBlurTimer();
		this.closeCustomAddressDropdown();
		this.activeCustomAirportDropdown = fieldName;
		const selectedOption = this.getResolvedCustomAirportOption(fieldName);
		if (selectedOption) {
			this.setCustomOptions('airport', fieldName, [selectedOption]);
			return;
		}
		void this.searchCustomAirport(fieldName, this.BookingForm.get(`${fieldName}_option`)?.value || '');
	}

	closeCustomAirportDropdown(fieldName?: string): void {
		this.clearCustomAirportDropdownBlurTimer();
		if (!fieldName || this.activeCustomAirportDropdown === fieldName) {
			this.activeCustomAirportDropdown = null;
		}
	}

	private clearCustomAirportSearchDebounceTimer(fieldName: string): void {
		if (this.customAirportSearchDebounceTimers[fieldName]) {
			clearTimeout(this.customAirportSearchDebounceTimers[fieldName]);
			delete this.customAirportSearchDebounceTimers[fieldName];
		}
	}

	private scheduleCustomAirportSearch(fieldName: string, value: string, delay = 300): void {
		this.clearCustomAirportSearchDebounceTimer(fieldName);
		this.customAirportSearchDebounceTimers[fieldName] = setTimeout(() => {
			void this.searchCustomAirport(fieldName, value || '');
		}, delay);
	}

	private getOrCreateCustomAirportSessionToken(fieldName: string): string {
		const existingToken = this.customAirportAutocompleteSessionTokens[fieldName];
		if (existingToken) {
			return existingToken;
		}

		const token = generatePlacesSessionToken();

		this.customAirportAutocompleteSessionTokens[fieldName] = token;
		return token;
	}

	private resetCustomAirportSessionToken(fieldName: string): void {
		delete this.customAirportAutocompleteSessionTokens[fieldName];
	}

	onCustomAddressFocus(fieldName: string, input?: HTMLInputElement): void {
		if (!this.isTouchBookingInteraction()) {
			input?.select();
		}
		this.openCustomAddressDropdown(fieldName);
	}

	onCustomAddressBlur(fieldName: string): void {
		this.clearCustomAddressDropdownBlurTimer();
		this.customAddressDropdownBlurTimeout = setTimeout(() => this.closeCustomAddressDropdown(fieldName), 150);
	}

	onCustomAirportFocus(fieldName: string, input?: HTMLInputElement): void {
		if (!this.isTouchBookingInteraction()) {
			input?.select();
		}
		this.openCustomAirportDropdown(fieldName);
	}

	onCustomAirportBlur(fieldName: string): void {
		this.clearCustomAirportDropdownBlurTimer();
		this.customAirportDropdownBlurTimeout = setTimeout(() => this.closeCustomAirportDropdown(fieldName), 150);
	}

	onCustomAddressInput(fieldName: string, value: string): void {
		this.clearCustomAddressDropdownBlurTimer();
		this.setCustomAddressFieldValue(fieldName, value || '');
		this.BookingForm.updateValueAndValidity({ emitEvent: false });
		this.openCustomAddressDropdown(fieldName);
		void this.searchCustomAddress(fieldName, value || '');
	}

	onCustomAirportInput(fieldName: string, value: string): void {
		this.clearCustomAirportDropdownBlurTimer();
		this.BookingForm.get(`${fieldName}_option`)?.setValue(value || '', { emitEvent: false });
		this.BookingForm.get(fieldName)?.setValue('', { emitEvent: false });
		this.BookingForm.get(`${fieldName}_name`)?.setValue('', { emitEvent: false });
		this.BookingForm.get(`${fieldName}_latitude`)?.setValue('', { emitEvent: false });
		this.BookingForm.get(`${fieldName}_longitude`)?.setValue('', { emitEvent: false });
		this.BookingForm.updateValueAndValidity({ emitEvent: false });
		this.activeCustomAirportDropdown = fieldName;
		this.scheduleCustomAirportSearch(fieldName, value || '', 300);
	}

	getCustomOptionLabel(option: any): string {
		return String(option?.name || option?.description || '').trim();
	}

	getCustomOptionSecondary(option: any): string {
		return String(option?.secondaryText || '').trim();
	}

	isCustomAirportTerminalOption(option: any): boolean {
		return !!option?.isTerminal;
	}

	private searchGooglePredictions(searchText: string, sessionToken?: string): Promise<Array<any>> {
		const apiKey = this.getGoogleMapsApiKey();
		if (!apiKey || !String(searchText || '').trim()) {
			return Promise.resolve([]);
		}

		return fetch('https://places.googleapis.com/v1/places:autocomplete', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-Goog-Api-Key': apiKey,
				'X-Goog-FieldMask': 'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat.mainText.text,suggestions.placePrediction.structuredFormat.secondaryText.text,suggestions.placePrediction.types'
			},
			body: JSON.stringify({
				input: searchText,
				includeQueryPredictions: false,
				languageCode: 'en-US',
				...(sessionToken ? { sessionToken } : {})
			})
		})
			.then((response) => response.ok ? response.json() : Promise.resolve({ suggestions: [] }))
			.then((response: any) => {
				const suggestions = Array.isArray(response?.suggestions) ? response.suggestions : [];
				return suggestions
					.map((suggestion: any) => suggestion?.placePrediction)
					.filter((prediction: any) => !!prediction?.placeId)
					.map((prediction: any) => ({
						placeId: prediction.placeId,
						types: prediction.types || [],
						name: this.getPredictionTextValue(prediction?.structuredFormat?.mainText)
							|| this.getPredictionTextValue(prediction?.text)?.split(',')[0]?.trim()
							|| this.getPredictionTextValue(prediction?.text),
						secondaryText: this.getPredictionTextValue(prediction?.structuredFormat?.secondaryText),
						description: this.getPredictionTextValue(prediction?.text)
					}))
					.slice(0, 8);
			})
			.catch(() => []);
	}

	private isAirportPrediction(option: any): boolean {
		const combined = [option?.name, option?.secondaryText, option?.description, (option?.types || []).join(' ')].join(' ').toLowerCase();
		return ['airport', 'terminal', 'concourse', 'fbo', 'airfield', 'aerodrome', 'gate', 'parking', 'garage', 'departures', 'arrivals'].some((keyword) =>
			combined.includes(keyword)
		);
	}

	private getCustomAirportBaseQuery(searchText: string): string {
		const normalizedSearchText = String(searchText || '')
			.replace(/\s+/g, ' ')
			.trim();

		if (!normalizedSearchText) {
			return '';
		}

		const terminalPrefixes = ['t', 'te', 'ter', 'term', 'termi', 'termin', 'termina', 'terminal'];
		const parts = normalizedSearchText.split(' ').filter(Boolean);
		const lastToken = String(parts[parts.length - 1] || '').toLowerCase();

		if (terminalPrefixes.includes(lastToken)) {
			return parts.slice(0, -1).join(' ').trim();
		}

		return normalizedSearchText.replace(/\bterminal\b.*$/i, '').replace(/\s+/g, ' ').trim();
	}

	private getCustomAirportPredictionType(option: any): string {
		const types = Array.isArray(option?.types) ? option.types.map((type: string) => String(type || '').toLowerCase()) : [];
		return types.includes('airport') ? 'airport' : 'terminal';
	}

	private normalizeCustomAirportSearchText(value: string): string {
		return String(value || '')
			.toLowerCase()
			.replace(/[^a-z0-9\s]/g, ' ')
			.replace(/\s+/g, ' ')
			.trim();
	}

	private buildCustomAirportMatchTokens(airport: any, searchText: string): string[] {
		const codeMatches = [airport?.name, airport?.description, searchText]
			.flatMap((value: any) => String(value || '').match(/\b[A-Z]{3,4}\b/g) || [])
			.map((value: string) => value.toLowerCase());

		const phraseCandidates = [
			String(searchText || '').trim(),
			String(airport?.name || '').trim(),
			String(airport?.secondaryText || '').split(',')[0]?.trim() || '',
		]
			.map((value) => this.normalizeCustomAirportSearchText(value))
			.filter((value) => value.length >= 3);

		return Array.from(new Set([...codeMatches, ...phraseCandidates]));
	}

	private findMatchingCustomAirportForTerminal(terminal: any, airports: Array<any>, searchText: string): any | null {
		const normalizedDescription = this.normalizeCustomAirportSearchText(terminal?.description || terminal?.secondaryText || terminal?.name || '');
		if (!normalizedDescription.includes('terminal')) {
			return null;
		}

		for (const airport of airports) {
			const tokens = this.buildCustomAirportMatchTokens(airport, searchText);
			if (tokens.some((token) => token && normalizedDescription.includes(token))) {
				return airport;
			}
		}

		return null;
	}

	private dedupeCustomAirportOptions(options: Array<any>): Array<any> {
		const seen = new Set<string>();
		return options.filter((option: any) => {
			const key = String(option?.placeId || `${option?.name}__${option?.description}`).toLowerCase();
			if (!key || seen.has(key)) {
				return false;
			}
			seen.add(key);
			return true;
		});
	}

	private mergeCustomAirportAndTerminalPredictions(airports: Array<any>, terminals: Array<any>, searchText: string): Array<any> {
		const merged: Array<any> = [];
		const matchedTerminalIds = new Set<string>();
		const normalizedTerminals = this.dedupeCustomAirportOptions(terminals);

		for (const airport of this.dedupeCustomAirportOptions(airports)) {
			merged.push({
				...airport,
				isTerminal: false,
			});

			const airportTerminals = normalizedTerminals.filter((terminal: any) => {
				const matchingAirport = this.findMatchingCustomAirportForTerminal(terminal, [airport], searchText);
				if (!matchingAirport) {
					return false;
				}

				const terminalKey = String(terminal?.placeId || `${terminal?.name}__${terminal?.description}`).toLowerCase();
				if (matchedTerminalIds.has(terminalKey)) {
					return false;
				}

				matchedTerminalIds.add(terminalKey);
				return true;
			});

			if (airportTerminals.length) {
				merged.push(...airportTerminals.map((terminal: any) => ({
					...terminal,
					isTerminal: true,
					parentAirportPlaceId: airport.placeId,
					parentAirportName: airport.name,
				})));
			}
		}

		return merged;
	}

	private fetchPlaceDetails(placeId: string): Promise<google.maps.places.PlaceResult | null> {
		const service = this.getCustomPlacesService();
		if (!service || !placeId) {
			return Promise.resolve(null);
		}

		return new Promise((resolve) => {
			service.getDetails(
				{
					placeId,
					fields: ['place_id', 'name', 'formatted_address', 'geometry', 'address_components', 'types']
				},
				(place, status) => {
					if (status !== google.maps.places.PlacesServiceStatus.OK || !place) {
						resolve(null);
						return;
					}
					resolve(place);
				}
			);
		});
	}

	async searchCustomAddress(fieldName: string, value: string): Promise<void> {
		const requestVersion = this.nextCustomSearchVersion('address', fieldName);
		const searchText = String(value || '').trim();
		if (!searchText) {
			if (this.isLatestCustomSearchVersion('address', fieldName, requestVersion)) {
				this.setCustomSearchLoading('address', fieldName, false);
				this.setCustomOptions('address', fieldName, []);
			}
			return;
		}

		this.setCustomSearchLoading('address', fieldName, true);
		const options = await this.searchGooglePredictions(searchText);
		if (this.isLatestCustomSearchVersion('address', fieldName, requestVersion)) {
			this.setCustomOptions('address', fieldName, options);
			this.setCustomSearchLoading('address', fieldName, false);
		}
	}

	async searchCustomAirport(fieldName: string, value: string): Promise<void> {
		const requestVersion = this.nextCustomSearchVersion('airport', fieldName);
		const searchText = String(value || '').trim();
		const selectedOption = this.getResolvedCustomAirportOption(fieldName);
		if (!searchText) {
			if (this.isLatestCustomSearchVersion('airport', fieldName, requestVersion)) {
				this.setCustomSearchLoading('airport', fieldName, false);
				this.setCustomOptions('airport', fieldName, selectedOption ? [selectedOption] : []);
			}
			return;
		}

		this.setCustomSearchLoading('airport', fieldName, true);
		const baseSearchText = this.getCustomAirportBaseQuery(searchText) || searchText;
		const terminalSearchText = `${baseSearchText} terminal`.trim();
		const sessionToken = this.getOrCreateCustomAirportSessionToken(fieldName);
		const [airportOptions, terminalOptions] = await Promise.all([
			this.searchGooglePredictions(baseSearchText, sessionToken),
			this.searchGooglePredictions(terminalSearchText, sessionToken)
		]);

		const airportPredictions = airportOptions
			.filter((option) => this.isAirportPrediction(option) && this.getCustomAirportPredictionType(option) === 'airport')
			.map((option) => ({ ...option, isTerminal: false }));

		const terminalPredictions = terminalOptions
			.filter((option) =>
				this.isAirportPrediction(option)
				&& String(option?.description || '').toLowerCase().includes('terminal')
			)
			.map((option) => ({ ...option, isTerminal: true }));

		const options = terminalPredictions.length
			? this.mergeCustomAirportAndTerminalPredictions(airportPredictions, terminalPredictions, baseSearchText)
			: this.dedupeCustomAirportOptions(airportPredictions);

		if (this.isLatestCustomSearchVersion('airport', fieldName, requestVersion)) {
			this.setCustomOptions('airport', fieldName, options.length ? options : (selectedOption ? [selectedOption] : []));
			this.setCustomSearchLoading('airport', fieldName, false);
		}
	}

	async selectCustomAddressOption(fieldName: string, option: any): Promise<void> {
		this.clearCustomAddressDropdownBlurTimer();
		const place = await this.fetchPlaceDetails(option?.placeId);
		if (place?.geometry?.location) {
			const formattedAddress = place.formatted_address ?? '';
			const placeName = place.name ?? '';
			const displayAddress = placeName ? `${placeName} - ${formattedAddress}` : formattedAddress;
			const addressPayload = {
				...place,
				formatted_address: formattedAddress,
				display_address: displayAddress,
				place_id: place.place_id ?? option?.placeId ?? ''
			};
			const extraStopField = this.parseExtraStopFieldKey(fieldName);
			if (fieldName === 'loose_customer_address') {
				this.fillLooseCustomerAddress(addressPayload);
			} else if (extraStopField) {
				this.fillExtraStop(extraStopField.formArrayName === 'return_extra_stops', extraStopField.index, addressPayload, {
					latitude: place.geometry.location.lat(),
					longitude: place.geometry.location.lng()
				});
			} else {
				this.fillAddress(fieldName, addressPayload);
				this.fillLocationPoints(fieldName, {
					latitude: place.geometry.location.lat(),
					longitude: place.geometry.location.lng()
				});
				if (this.BookingForm.get(`${fieldName}_place_id`)) {
					this.SetFormValue(`${fieldName}_place_id`, place.place_id ?? option?.placeId ?? '');
				}
			}
		}
		this.closeCustomAddressDropdown(fieldName);
	}

	async selectCustomAirportOption(fieldName: string, option: any): Promise<void> {
		this.clearCustomAirportDropdownBlurTimer();
		const place = await this.fetchPlaceDetails(option?.placeId);
		if (place?.geometry?.location) {
			this.handleAirportPlaceSelection(fieldName, place);
		}
		this.resetCustomAirportSessionToken(fieldName);
		this.closeCustomAirportDropdown(fieldName);
	}

	getAirportDisplayValue(airport: any): string {
		if (!airport) {
			return '';
		}
		return airport?.formatted_name
			|| airport?.display_address
			|| airport?.formattedAddress
			|| airport?.formatted_address
			|| airport?.name
			|| airport?.displayName
			|| (typeof airport === 'string' ? airport : '');
	}

	getAirportSelectionLabel(airport: any): string {
		if (!airport) {
			return '';
		}

		const displayName = typeof airport?.displayName === 'string'
			? airport.displayName
			: airport?.displayName?.text;
		const primaryName = airport?.name || displayName || '';
		const displayValue = this.getAirportDisplayValue(airport);

		if (primaryName && displayValue) {
			if (displayValue === primaryName || displayValue.startsWith(`${primaryName} - `)) {
				return displayValue;
			}
			return `${primaryName} - ${displayValue}`;
		}

		return primaryName || displayValue;
	}

	getPreviewAirportDisplay(name: any, option: any): string {
		return this.getAirportDisplayValue(option) || this.getAirportDisplayValue(name) || '';
	}

	syncAirportPayloadFields() {
		const airportFields = [
			'pickup_airport',
			'dropoff_airport',
			'return_pickup_airport',
			'return_dropoff_airport',
		];

		for (const field of airportFields) {
			const selectedAirportId = this.BookingForm.get(field)?.value;
			const optionControl = this.BookingForm.get(`${field}_option`);
			const nameControl = this.BookingForm.get(`${field}_name`);
			const latControl = this.BookingForm.get(`${field}_latitude`);
			const lngControl = this.BookingForm.get(`${field}_longitude`);
			const matchedAirport = this.resolveInternalAirportRecord({
				name: nameControl?.value || optionControl?.value,
				formatted_address: optionControl?.value || nameControl?.value
			}, latControl?.value, lngControl?.value);
			const airportSelected = matchedAirport || this.BigData?.airportsData?.find((item: any) => item.id == selectedAirportId);
			const airportDisplay = this.getPreviewAirportDisplay(nameControl?.value, optionControl?.value)
				|| this.getAirportDisplayValue(airportSelected);

			if (airportDisplay && nameControl && !nameControl.value) {
				nameControl.setValue(airportDisplay, { emitEvent: false });
			}

			if (airportDisplay && optionControl && !optionControl.value) {
				optionControl.setValue(airportDisplay, { emitEvent: false });
			}

			if (airportSelected) {
				if (this.BookingForm.get(field)?.value != airportSelected.id) {
					this.BookingForm.get(field)?.setValue(airportSelected.id, { emitEvent: false });
				}
				if (latControl && (latControl.value === '' || latControl.value === null || latControl.value === undefined)) {
					latControl.setValue(airportSelected.lat, { emitEvent: false });
				}
				if (lngControl && (lngControl.value === '' || lngControl.value === null || lngControl.value === undefined)) {
					lngControl.setValue(airportSelected.long, { emitEvent: false });
				}
				continue;
			}

			const currentControlValue = this.BookingForm.get(field)?.value;
			if ((currentControlValue === '' || currentControlValue === null || currentControlValue === undefined) && airportDisplay) {
				this.BookingForm.get(field)?.setValue(airportDisplay, { emitEvent: false });
			}
		}

		this.BookingForm.updateValueAndValidity({ emitEvent: false });
	}

	normalizeAirportMatchText(value: any): string {
		return String(value || '')
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, ' ')
			.trim();
	}

	getNumericAirportCoordinate(value: any): number | null {
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : null;
	}

	getAirportCoordinates(airport: any): { lat: number, lng: number } | null {
		const lat = this.getNumericAirportCoordinate(airport?.lat ?? airport?.latitude);
		const lng = this.getNumericAirportCoordinate(airport?.long ?? airport?.lng ?? airport?.longitude);
		return lat !== null && lng !== null ? { lat, lng } : null;
	}

	getAirportDistanceInKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
		const toRadians = (value: number) => value * Math.PI / 180;
		const earthRadiusKm = 6371;
		const deltaLat = toRadians(lat2 - lat1);
		const deltaLng = toRadians(lng2 - lng1);
		const a =
			Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
			Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
			Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
		const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
		return earthRadiusKm * c;
	}

	resolveInternalAirportRecord(placeLike: any, latitude?: number | null, longitude?: number | null): any {
		const airports = this.BigData?.airportsData || [];
		if (!airports.length) {
			return null;
		}

		const normalizedLat = this.getNumericAirportCoordinate(latitude);
		const normalizedLng = this.getNumericAirportCoordinate(longitude);

		if (normalizedLat !== null && normalizedLng !== null) {
			let nearestAirport: any = null;
			let nearestDistance = Number.POSITIVE_INFINITY;

			for (const airport of airports) {
				const coordinates = this.getAirportCoordinates(airport);
				if (!coordinates) {
					continue;
				}
				const distance = this.getAirportDistanceInKm(normalizedLat, normalizedLng, coordinates.lat, coordinates.lng);
				if (distance < nearestDistance) {
					nearestDistance = distance;
					nearestAirport = airport;
				}
			}

			if (nearestAirport) {
				return nearestAirport;
			}
		}

		const displayValue = this.getAirportDisplayValue(placeLike);
		const nameValue = placeLike?.name || placeLike?.displayName || '';
		const addressValue = placeLike?.formatted_address || placeLike?.formattedAddress || '';
		const searchBlob = this.normalizeAirportMatchText([displayValue, nameValue, addressValue].filter(Boolean).join(' '));

		if (!searchBlob) {
			return null;
		}

		const codeTokens = searchBlob.split(' ');
		let bestMatch: any = null;
		let bestScore = 0;

		for (const airport of airports) {
			const code = String(airport?.code || '').toLowerCase();
			const name = this.normalizeAirportMatchText(airport?.name);
			const formattedName = this.normalizeAirportMatchText(airport?.formatted_name);
			const city = this.normalizeAirportMatchText(airport?.city);
			const country = this.normalizeAirportMatchText(airport?.country);
			let score = 0;

			if (code && codeTokens.includes(code)) {
				score += 300;
			}
			if (name && searchBlob.includes(name)) {
				score += 220;
			}
			if (formattedName && searchBlob.includes(formattedName)) {
				score += 180;
			}
			if (city && searchBlob.includes(city)) {
				score += 40;
			}
			if (country && searchBlob.includes(country)) {
				score += 20;
			}

			if (score > bestScore) {
				bestScore = score;
				bestMatch = airport;
			}
		}

		return bestScore > 0 ? bestMatch : null;
	}

	handleAirportPlaceSelection(formControl: string, place: google.maps.places.PlaceResult) {
		const displayValue = this.getAirportSelectionLabel(place);
		const location = place.geometry?.location;
		if (!location) {
			return;
		}
		const latitude = location.lat();
		const longitude = location.lng();
		const matchedAirport = this.resolveInternalAirportRecord(place, latitude, longitude);

		this.BookingForm.get(`${formControl}_option`)?.setValue(displayValue);
		this.BookingForm.get(`${formControl}_name`)?.setValue(displayValue);
		this.BookingForm.get(`${formControl}_latitude`)?.setValue(latitude);
		this.BookingForm.get(`${formControl}_longitude`)?.setValue(longitude);
		this.BookingForm.get(formControl)?.setValue(matchedAirport?.id ?? '');
		this.BookingForm.updateValueAndValidity();

		console.group(`affiliate/create-new-booking airport selection :: ${formControl}`);
		console.log('google place_id', place.place_id || '');
		console.log('matched internal airport', matchedAirport);
		console.log('latitude', latitude);
		console.log('longitude', longitude);
		console.groupEnd();
	}


	dateFormat(value: any) {
		return moment(value, 'YYYY-MM-DD').format('ll')
	}

	dateFormat2(value: any) {
		return moment(value, 'YYYY-MM-DD').format('L')
	}

	dateFormatToDay(value: any) {
		return moment(value, "YYYY-MM-DD").format('dddd');
	}


	timeFormat(value: any) {
		if (value.toUpperCase() == '12:00 AM') {
			return '0000 h'
		}
		let hours = moment(moment(value, 'hh:mm a').format('HH'), 'HH').hours();
		let mins = moment(value, 'hh:mm a').minutes().toString();
		if (Number(mins) == 0 || Number(mins) < 10) {
			mins = '0' + mins.toString();
		}

		return hours < 10 ? '0' + hours.toString() + mins.toString() + ' h' : hours.toString() + mins.toString() + ' h'
		//return value.replace(':', '').substring(0, 5) + 'h';
	}

	timeFormat2(value: string) {
		return moment(value, 'HH:mm a').format('h:mm a');
	}

	textFormatter(text: string) {
		try {
			return text.replace(/[\\\_$]+/g, ' ')
		}
		catch {
			return text
		}
	}

	mToMi(distance: number): string {
		return (distance / 1609).toFixed(2)
	}

	mToKm(distance: number): string {
		return (distance / 1000).toFixed(2)
	}

	/**
	* Returns true/false depending on the existence of search_string in text.
	* @param text [Required] text where to search ?
	* @param search_string [Required] text what to search ?
	* @param start [Optional] search starting point. Default 0
	* @returns boolean
	*/
	searchSubstring(text: string, search_string: string, start: number = 0): boolean {
		return text.indexOf(search_string, start) != -1
	}


	/**
	* Booking Form
	*/
	buildBookingForm() {
		this.BookingForm = this.$form.group({
			service_type: ['one_way', Validators.required],
			transfer_type: ['city_to_city', Validators.required],
			return_transfer_type: ['city_to_city', Validators.required],
			number_of_hours: ['0'],
			acc_id: [''],
			account_type: ['loose_customer'],
			change_individual_data: [false],
			loose_customer: this.$form.group({
				first_name: ['', [Validators.required]],
				middle_name: [''],
				last_name: ['', [Validators.required]],
				phone: ['', [Validators.required]],
				phone_isd: ['+1'],
				phone_country: ['us'],
				email: ['', [Validators.required, Validators.pattern(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/i)]],
				address: [''],
				place_id: [''],
				country: [''],
				state: [''],
				city: [''],
				zipCode: [''],
				card_details: this.$form.group({
					name: ['', [Validators.required]],
					card_number: ['', [Validators.required, Validators.pattern("^[0-9+]*$"), , Validators.minLength(14), Validators.maxLength(20)]],
					exp_month: ['', [Validators.required]],
					exp_year: ['', [Validators.required]],
					cvv: ['', [Validators.required, Validators.pattern("^[0-9]*$"), Validators.minLength(3), Validators.maxLength(5)]]
				})
			}),
			passenger_name: ['', [, this.customValidator.whitespace()]],
			passenger_email: ['', [Validators.pattern(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/i)]],
			passenger_cell: ['', [, Validators.pattern("^[0-9+]*$")]],
			passenger_cell_isd: ['+1'],
			passenger_cell_country: ['us'],
			total_passengers: [1],
			luggage_count: [0],
			booking_instructions: [''],
			return_booking_instructions: [''],
			affiliate_type: ['affiliate'],
			affiliate_id: [''],
			lose_affiliate_name: ['', [this.customValidator.whitespace()]],
			lose_affiliate_phone: [''],
			lose_affiliate_phone_isd: ['+1'],
			lose_affiliate_phone_country: ['us'],
			lose_affiliate_email: [''],
			vehicle_type: [''],
			vehicle_type_name: [''],
			vehicle_id: [''],
			vehicle_make: [''],
			vehicle_make_name: [''],
			vehicle_model: [''],
			vehicle_model_name: [''],
			vehicle_year: [''],
			vehicle_year_name: [''],
			vehicle_color: [''],
			vehicle_color_name: [''],
			vehicle_license_plate: ['', this.customValidator.whitespace()],
			vehicle_seats: ['4', Validators.pattern("^[0-9]*$")],
			driver_id: [''],
			driver_name: ['', this.customValidator.whitespace()],
			driver_gender: [''],
			driver_cell: ['', [Validators.pattern("^[0-9+]*$"), Validators.minLength(4), Validators.maxLength(15)]],
			driver_cell_isd: ['+1'],
			driver_cell_country: ['us'],
			driver_email: ['', Validators.pattern(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/i)],
			driver_phone_type: [''],
			driver_image_id: [''],
			vehicle_image_id: [''],
			meet_greet_choices: [2],
			meet_greet_choices_name: ['Driver -  Airport - Text/call after plane lands with curbside meet location'],
			number_of_vehicles: [''],
			pickup_date: [''],
			pickup_time: ['12:00 am'],
			extra_stops: this.$form.array([]),
			pickup: [''],
			pickup_place_id: [''],
			pickup_latitude: [''],
			pickup_longitude: [''],
			pickup_airport_option: [''],
			pickup_airport: [''],
			pickup_airport_name: [''],
			pickup_airport_latitude: [''],
			pickup_airport_longitude: [''],
			pickup_airline_option: [''],
			pickup_airline: [''],
			pickup_airline_name: [''],
			pickup_flight: [''],
			origin_airport_city: [''],
			cruise_port: [''],
			cruise_name: [''],
			cruise_time: ['12:00 am'],
			dropoff: [''],
			dropoff_place_id: [''],
			dropoff_latitude: [''],
			dropoff_longitude: [''],
			dropoff_airport_option: [''],
			dropoff_airport: [''],
			dropoff_airport_name: [''],
			dropoff_airport_latitude: [''],
			dropoff_airport_longitude: [''],
			dropoff_airline_option: [''],
			dropoff_airline: [''],
			dropoff_airline_name: [''],
			dropoff_flight: [''],
			return_meet_greet_choices: [2],
			return_meet_greet_choices_name: ['Driver -  Airport - Text/call after plane lands with curbside meet location'],
			return_pickup_date: [''],
			return_pickup_time: ['12:00 pm'],
			return_extra_stops: this.$form.array([]),
			return_pickup: [''],
			return_pickup_place_id: [''],
			return_pickup_latitude: [''],
			return_pickup_longitude: [''],
			return_pickup_airport_option: [''],
			return_pickup_airport: [''],
			return_pickup_airport_name: [''],
			return_pickup_airport_latitude: [''],
			return_pickup_airport_longitude: [''],
			return_pickup_airline_option: [''],
			return_pickup_airline: [''],
			return_pickup_airline_name: [''],
			return_pickup_flight: [''],
			return_cruise_port: [''],
			return_cruise_name: [''],
			return_cruise_time: ['12:00 pm'],
			return_dropoff: [''],
			return_dropoff_place_id: [''],
			return_dropoff_latitude: [''],
			return_dropoff_longitude: [''],
			return_dropoff_airport_option: [''],
			return_dropoff_airport: [''],
			return_dropoff_airport_name: [''],
			return_dropoff_airport_latitude: [''],
			return_dropoff_airport_longitude: [''],
			return_dropoff_airline_option: [''],
			return_dropoff_airline: [''],
			return_dropoff_airline_name: [''],
			return_dropoff_flight: [''],
			driver_languages: this.$form.array([]),
			driver_dresses: this.$form.array([]),
			amenities: this.$form.array([]),
			chargedAmenities: this.$form.array([]),
			journeyDistance: [''],
			journeyTime: [''],
			returnJourneyDistance: [''],
			returnJourneyTime: [''],
			reservation_id: [''],
			updateType: [''],
			departing_airport_city: [''],
			fbo_address: [''],
			return_fbo_address: [''],
			fbo_name: [''],
			return_fbo_name: ['']
		})

		let date = new Date();
		let timestamp = date.getTime();

		this.SetFormValue('pickup_date', moment(timestamp).format("YYYY-MM-DD"))
		this.SetFormValue('return_pickup_date', moment(timestamp).format("YYYY-MM-DD"))
		this.SetFormValue('number_of_vehicles', 1)
		this.SetFormValue('booking_instructions', "1. Driver - Text on location. Text the client a day before to confirm driver name , cell phone and booking details. Text client with ETA when en route");
		this.SetFormValue('return_booking_instructions', "1. Driver - Text on location. Text the client a day before to confirm driver name , cell phone and booking details. Text client with ETA when en route");

		if (this.BookingForm.value.transfer_type.includes('city_')) {
			this.SetFormValue('meet_greet_choices', 1)
			this.SetFormValue('meet_greet_choices_name', "Driver - Text/call when on location")
		} else {
			this.SetFormValue('meet_greet_choices', 2)
			this.SetFormValue('meet_greet_choices_name', "Driver -  Airport - Text/call after plane lands with curbside meet location")
		}

		if (this.BookingForm.value.transfer_type.includes('_city')) {
			this.SetFormValue('return_meet_greet_choices', 1)
			this.SetFormValue('return_meet_greet_choices_name', "Driver - Text/call when on location")
		} else {
			this.SetFormValue('return_meet_greet_choices', 2)
			this.SetFormValue('return_meet_greet_choices_name', "Driver -  Airport - Text/call after plane lands with curbside meet location")
		}
	}
	changeTransferType(type: string) {
		this.transfer_type = type
		this.initAllAutocompletes()
		if (type.includes('city_')) {
			this.SetFormValue('meet_greet_choices', 1)
			this.SetFormValue('meet_greet_choices_name', "Driver - Text/call when on location")
		} else {
			this.SetFormValue('meet_greet_choices', 2)
			this.SetFormValue('meet_greet_choices_name', "Driver -  Airport - Text/call after plane lands with curbside meet location")
		}

		if (type.includes('_city')) {
			this.SetFormValue('return_meet_greet_choices', 1)
			this.SetFormValue('return_meet_greet_choices_name', "Driver - Text/call when on location")
		} else {
			this.SetFormValue('return_meet_greet_choices', 2)
			this.SetFormValue('return_meet_greet_choices_name', "Driver -  Airport - Text/call after plane lands with curbside meet location")
		}
	}

	handleChangeMonth(value: any) {
		console.log('value', value)
		if (value) {
			this.monthOptions = this.months.filter(i => i.value.includes(value))
		}
	}
	handleChangeMeetAndGreet(event: any, type: string) {
		console.log('in function meet and greet-->>>', event.source.triggerValue, type)
		if (type == 'return') {
			this.BookingForm.patchValue({
				return_meet_greet_choices_name: event.source.triggerValue
			})
		}
		else {
			this.BookingForm.patchValue({
				meet_greet_choices_name: event.source.triggerValue
			})
		}
	}

	// prefillViaBookingID(booking_id: number) {
	// 	// console.warn('Prefilling via Booking Id')
	// 	this.$spinner.show('normalspinner');
	// 	this.$api.getBookingDataForEdit(booking_id, this.Form.updateType.value).subscribe((response: any) => {
	// 		response.data.booking_instructions = response.data.booking_instructions.replaceAll('<br />', '')
	// 		console.log('response <><><><><', response.data)
	// 		let editing_data = response.data
	// 		this.bookingResponse = response.data
	// 		this.firstLoadVehicleId = response.data.vehicle_id
	// 		this.firstLoadAffiliateId = response.data.affiliate_id
	// 		this.number_of_hours = response?.data?.number_of_hours
	// 		this.SetFormValue('affiliate_type', response.data.affiliate_type)
	// 		this.autofillData('cruise', editing_data);
	// 		console.log(editing_data, "check big data")
	// 		for (let item in editing_data) {
	// 			if (item.includes('extra_stops') || item.includes('languages') || item.includes('dresses') || item.toLowerCase().includes('amenities')) {
	// 				// console.log('Skipping in the case of Extra Stops. ')
	// 			}
	// 			if (item == "passenger_cell_isd") {
	// 				console.log('passenger_cell_isd-->>', item, editing_data[item])
	// 				let value = editing_data[item].includes('+') ? editing_data[item] : '+'.concat(editing_data[item])
	// 				this.SetFormValue(item, value);
	// 			}
	// 			if (editing_data[item] && item != "passenger_cell_isd") {
	// 				if (isNaN(Number(editing_data[item]))) {
	// 					this.SetFormValue(item, editing_data[item]);
	// 				} else {
	// 					this.SetFormValue(item, Number(editing_data[item]));
	// 				}
	// 			}
	// 		}
	// 		// if (editing_data?.loose_customer) {
	// 		// 	console.log('n function fill loose customer data', editing_data?.loose_customer)
	// 		// 	try {
	// 		// 		for (let item in editing_data?.loose_customer) {
	// 		// 			if (editing_data?.loose_customer[item]) {
	// 		// 				console.log('LC set value for', item, editing_data?.loose_customer[item])
	// 		// 				this.SetLCFormValue(item, editing_data?.loose_customer[item])
	// 		// 			}
	// 		// 		}
	// 		// 		this.SetLCFormValue('phone' ,editing_data?.loose_customer?.mobile )
	// 		// 		this.fillLooseCustomerAddress(editing_data?.loose_customer?.address)
	// 		// 		const loose_customer = (this.BookingForm.get('loose_customer') as FormGroup)
	// 		// 		loose_customer.get('email').setValidators([Validators.required, Validators.pattern(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.]+\.[a-zA-Z]{2,}$/i)])
	// 		// 		loose_customer.get('phone').setValidators([Validators.required, Validators.pattern("^[0-9+]*$"), Validators.minLength(4), Validators.maxLength(15)])
	// 		// 		loose_customer.get('first_name').setValidators([Validators.required])
	// 		// 		// loose_customer.get('middle_name').setValidators(this.customValidator.whitespace())
	// 		// 		loose_customer.get('last_name').setValidators([Validators.required])
	// 		// 		loose_customer.get('address').setValidators(this.customValidator.whitespace())
	// 		// 		loose_customer.updateValueAndValidity()
	// 		// 	}
	// 		// 	catch (error) {
	// 		// 		console.log('error--->>>>>>', error)
	// 		// 	}
	// 		// }
	// 		this.SetFormValue('pickup_airport_option', this.BigData.airportsData.find((item: any) => item.id == this.Form.pickup_airport.value));
	// 		this.SetFormValue('pickup_airline_option', this.BigData.airlinesData.find((item: any) => item.id == this.Form.pickup_airline.value));
	// 		this.SetFormValue('dropoff_airport_option', this.BigData.airportsData.find((item: any) => item.id == this.Form.dropoff_airport.value));
	// 		this.SetFormValue('dropoff_airline_option', this.BigData.airlinesData.find((item: any) => item.id == this.Form.dropoff_airline.value));
	// 		this.SetFormValue('return_pickup_airport_option', this.BigData.airportsData.find((item: any) => item.id == this.Form.return_pickup_airport.value));
	// 		this.SetFormValue('return_pickup_airline_option', this.BigData.airlinesData.find((item: any) => item.id == this.Form.return_pickup_airline.value));
	// 		this.SetFormValue('return_dropoff_airport_option', this.BigData.airportsData.find((item: any) => item.id == this.Form.return_dropoff_airport.value));
	// 		this.SetFormValue('return_dropoff_airline_option', this.BigData.airlinesData.find((item: any) => item.id == this.Form.return_dropoff_airline.value));

	// 		if (editing_data.driver_image) {
	// 			this.SetFormValue('driver_image_id', editing_data.driver_image.id);
	// 			this.driver_image['image'] = editing_data.driver_image.image;
	// 		}
	// 		if (editing_data.vehicle_image) {
	// 			this.SetFormValue('vehicle_image_id', editing_data.vehicle_image.id);
	// 			this.vehicle_image['image'] = editing_data.vehicle_image.image;
	// 		}

	// 		['driver_languages', 'driver_dresses', 'amenities', 'chargedAmenities'].forEach((item: string) => {
	// 			if (editing_data[item] && editing_data[item].length > 0) {
	// 				editing_data[item].forEach((id: number) => {
	// 					this.select(true, item, id)
	// 				})
	// 			}
	// 		})

	// 		if (editing_data.extra_stops && editing_data.extra_stops.length > 0) {
	// 			editing_data.extra_stops.forEach((item: any, index: number) => {
	// 				if (item.hasOwnProperty('address')) {
	// 					item['formatted_address'] = item.address;
	// 					this.addExtraStop();
	// 					this.fillExtraStop(false, index, item, item);
	// 					console.log(this.BookingForm);
	// 				}
	// 			})
	// 		}
	// 		else {
	// 			console.error('No Extra Stops found.')
	// 		}
	// 		this.BookingForm.updateValueAndValidity()

	// 		// override specific value
	// 		this.BookingForm.patchValue({
	// 			service_type: response.data.service_type == 'oneway' ? 'one_way' : response.data['service_type'] == 'roundtrip' ? 'round_trip' : 'charter_tour',
	// 		})

	// 		// if (this.Form.updateType.value == 'edit') {
	// 		// 	this.booking_params.client_account_types.pop()
	// 		// }
	// 		this.booking_id = this.Form.reservation_id.value;
	// 		this.Form.affiliate_id.value != 0 ? this.chooseAffiliate() : ''
	// 		try {
	// 			this.PaxTelObject.setCountry(this.BookingForm.get('passenger_cell_country').value);
	// 		} catch
	// 		{
	// 			console.error('Set Country Value is null.')
	// 		}
	// 		if (this.Form.affiliate_type.value == 'loose_affiliate') {
	// 			setTimeout(() => {
	// 				this.LATelObject.setCountry(this.BookingForm.get('lose_affiliate_phone_country').value);
	// 				this.DrvTelObject.setCountry(this.BookingForm.get('driver_cell_country').value);
	// 			}, 2000)
	// 		}

	// 		this.$spinner.hide('normalspinner')
	// 		console.log('<<<<<<<<<<<-----------set pickup date------->>>>', moment().format('YYYY-MM-DD'), this.updateType)
	// 		if (this.updateType == 'repeat' || this.updateType == 'return') {
	// 			this.scroll('travel_time')
	// 			this.SetFormValue('pickup_date', moment().format('YYYY-MM-DD'))
	// 		}
	// 	})

	// }
	scroll(id) {
		let el = document.getElementById(id);
		console.log(`scrolling to ${id}`, el);
		el.scrollIntoView(true);
	}

	SetFormValue(form_control: string, value: any, emit: boolean = true) {
		if (form_control === undefined || form_control === null || form_control === '') {
			console.info(`No form_control provided. Returning ...`)
			return
		}

		if (value === undefined) {
			console.info(`Value is undefined for ${form_control}. Returning ...`)
			return
		}
		console.log('Setting Form Value for ', form_control, ' : ', value);
		try {

			this.BookingForm.get(form_control).setValue(value, { emitEvent: emit })
			this.BookingForm.updateValueAndValidity()
		}
		catch (err) {
			console.error('NFC Error: ')
			return
		}
	}
	convertToMinutes(value) {
		const days = Math.floor(value / (24 * 60 * 60));
		const remainingSeconds = value % (24 * 60 * 60);
		const hours = Math.floor(remainingSeconds / (60 * 60));
		const remainingMinutes = Math.floor((remainingSeconds % (60 * 60)) / 60);

		let result = "";

		if (days > 0) {
			result += `${days} days, `;
		}

		if (hours > 0 || (days === 0 && hours === 0)) {
			result += `${hours} hours, `;
		}

		result += `${remainingMinutes} minutes`;

		return result;
	}


	SetLCFormValue(form_control: string, value: any) {
		if (!value || !form_control) {
			console.info(`No Value to set for ${form_control}. Returning ...`)
			return
		}
		console.log('Setting Form Value for ', form_control, ' : ', value);
		try {

			(this.BookingForm.get('loose_customer')).get(form_control).setValue(value)
			this.BookingForm.updateValueAndValidity()
		}
		catch (err) {
			console.error('NFC Error: ')
			return
		}
	}


	async MapController(is_return: boolean = false) {
		try {
			let waypoints = []
			let origin: google.maps.LatLng
			let destination: google.maps.LatLng
			let map: google.maps.Map;

			// Wait for Maps API to be ready (it should be ready when component loads if using @angular/google-maps properly)
			await this.mapsApiReady();

			if (is_return) {
				const element = document.getElementById('return_map');
				if (!element) throw new Error('Return map element not found');


				map = new google.maps.Map(element, {
					zoom: 7,
					center: { lat: 41.850033, lng: -87.6500523 },
					scaleControl: true
				});


				// waypoints
				if (this.ReturnExtraStops.length > 0) {
					for (let i = 0; i < this.ReturnExtraStops.length; i++) {
						let stop = (<FormGroup>(<FormArray>this.BookingForm.get('return_extra_stops')).at(i))
						waypoints.push({
							location: new google.maps.LatLng(stop.get('latitude').value, stop.get('longitude').value),
							stopover: true
						})
					}
				}

				// defaults for Source/Target - City
				origin = new google.maps.LatLng(this.Form.return_pickup_latitude.value, this.Form.return_pickup_longitude.value)
				destination = new google.maps.LatLng(this.Form.return_dropoff_latitude.value, this.Form.return_dropoff_longitude.value)

				// Overrides
				if (this.Form.return_transfer_type.value.includes('airport_')) {
					// override for Source - Airport
					// console.log('Return Override for Source Airport')
					origin = new google.maps.LatLng(this.Form.return_pickup_airport_latitude.value, this.Form.return_pickup_airport_longitude.value)
				}
				if (this.Form.return_transfer_type.value.includes('_airport')) {
					// override for Target - Airport
					// console.log('Return Override for Target Airport')
					destination = new google.maps.LatLng(this.Form.return_dropoff_airport_latitude.value, this.Form.return_dropoff_airport_longitude.value)
				}
			}
			else {
				const element = document.getElementById('map');
				if (!element) throw new Error('Map element not found');

				map = new google.maps.Map(element, {
					zoom: 7,
					center: { lat: 41.850033, lng: -87.6500523 },
					scaleControl: true
				});

				// waypoints
				if (this.ExtraStops.length > 0) {
					for (let i = 0; i < this.ExtraStops.length; i++) {
						let stop = (<FormGroup>(<FormArray>this.BookingForm.get('extra_stops')).at(i))
						waypoints.push({
							location: new google.maps.LatLng(stop.get('latitude').value, stop.get('longitude').value),
							stopover: true
						})
					}
				}

				//defaults for Source/Target - City
				origin = new google.maps.LatLng(this.Form.pickup_latitude.value, this.Form.pickup_longitude.value)
				destination = new google.maps.LatLng(this.Form.dropoff_latitude.value, this.Form.dropoff_longitude.value)

				// Overrides
				if (this.Form.transfer_type.value.includes('airport_')) {
					// override for Source - Airport
					// console.log('Override for Source Airport')
					origin = new google.maps.LatLng(this.Form.pickup_airport_latitude.value, this.Form.pickup_airport_longitude.value)
				}
				if (this.Form.transfer_type.value.includes('_airport')) {
					// override for Target - Airport
					// console.log('Override for Target Airport')
					destination = new google.maps.LatLng(this.Form.dropoff_airport_latitude.value, this.Form.dropoff_airport_longitude.value)
				}

			}
			const request: google.maps.DirectionsRequest = {
				origin,
				destination,
				waypoints,
				optimizeWaypoints: true,
				travelMode: google.maps.TravelMode.DRIVING
			};

			this.drawMap(map, request, is_return);

		} catch (error) {
			console.error('Error initializing MapController:', error);
		}


	}

	mapsApiReady(): Promise<void> {
		return new Promise((resolve, reject) => {
			if (window['google'] && window['google'].maps) {
				resolve();
			} else {
				const check = setInterval(() => {
					if (window['google'] && window['google'].maps) {
						clearInterval(check);
						resolve();
					}
				}, 100);
				setTimeout(() => {
					clearInterval(check);
					reject('Google Maps API not available');
				}, 5000); // Timeout after 5s
			}
		});
	}


	drawMap(map: google.maps.Map, request: google.maps.DirectionsRequest, is_return: boolean) {
		if (request && !request.hasOwnProperty('waypoints') && !request.hasOwnProperty('origin') && !request.hasOwnProperty('destination')) {
			console.error('Request Object is not properly according to specified requirements.')
			return
		}

		const directionsRenderer = new google.maps.DirectionsRenderer()
		const directionsService = new google.maps.DirectionsService()
		directionsRenderer.setMap(map)

		directionsService.route(request, (response: any, status: string) => {
			if (status == google.maps.DirectionsStatus.OK) {
				// console.log('Directions Service Response: ', response)
				directionsRenderer.setDirections(response)
				this.fetchDistanceAndTime(response).then((response: { distance: number, time: number }) => {
					if (is_return) {
						this.return_distance = response.distance
						if (!this.BookingForm.get('return_extra_stops')?.value?.length || this.BookingForm.get('return_extra_stops')?.value[0]['rate']?.length) {
							this.buildBookingData()
						}
						this.BookingForm.patchValue({
							returnJourneyDistance: response.distance,
							returnJourneyTime: response.time
						})
					} else {
						this.distance = response.distance
						if (!this.BookingForm.get('extra_stops')?.value?.length || this.BookingForm.get('extra_stops')?.value[0]['rate']?.length) {
							this.buildBookingData()
						}
						this.BookingForm.patchValue({
							journeyDistance: response.distance,
							journeyTime: response.time
						})
					}
					// this.distance_for_rates = ((): string =>
					// {
					// 	return (this.mToKm(this.distance))
					// })()
				})
			}
		})
	}

	get Form() {
		return this.BookingForm.controls;
	}

	get LooseCustomer() {
		return (<FormGroup>this.BookingForm.get('loose_customer')).controls;
	}

	get ExtraStops(): FormArray {
		return (<FormArray>this.BookingForm.get('extra_stops'));
	}

	get ReturnExtraStops() {
		return (<FormArray>this.BookingForm.get('return_extra_stops'));
	}

	shouldShowAddressClear(inputRef: ElementRef | HTMLInputElement | undefined, control: string, index?: number): boolean {
		const nativeInput = inputRef instanceof ElementRef ? inputRef.nativeElement : inputRef;
		const controlValue = getBookingAddressSyncControl(this.BookingForm, control, index)?.value;
		const visibleValue = getPlaceAutocompleteDisplayValue(nativeInput);

		return !!String(controlValue || visibleValue || '').trim();
	}

	private getAddressInput(control: string, index?: number): HTMLInputElement | undefined {
		switch (control) {
			case 'loose_customer':
				return this.loosecustomerInput?.nativeElement;
			case 'pickup':
				return this.pickupInput?.nativeElement;
			case 'dropoff':
				return this.dropoffInput?.nativeElement;
			case 'return_pickup':
				return this.return_pickupInput?.nativeElement;
			case 'return_dropoff':
				return this.return_dropoffInput?.nativeElement;
			case 'fbo_address':
				return this.fboAddressInput?.nativeElement;
			case 'return_fbo_address':
				return this.returnFboAddressInput?.nativeElement;
			case 'extra_stops':
				return this.extraStopInputs?.get(index ?? -1)?.nativeElement;
			case 'return_extra_stops':
				return this.returnExtraStopInputs?.get(index ?? -1)?.nativeElement;
			default:
				return undefined;
		}
	}

	clearAddressField(control: string, index?: number): void {
		this.closeCustomAddressDropdown(control === 'loose_customer' ? 'loose_customer_address' : (control === 'extra_stops' || control === 'return_extra_stops' ? this.getExtraStopFieldKey(control === 'return_extra_stops', index ?? 0) : control));
		if (control === 'loose_customer') {
			(this.BookingForm.get('loose_customer') as FormGroup).patchValue({
				address: '',
				place_id: '',
				country: '',
				state: '',
				city: '',
				zipCode: ''
			});
		} else if (control === 'extra_stops' || control === 'return_extra_stops') {
			const stopGroup = (this.BookingForm.get(control) as FormArray).at(index ?? 0) as FormGroup;
			stopGroup.patchValue({
				address: '',
				place_id: '',
				latitude: '',
				longitude: ''
			});
			control === 'return_extra_stops' ? this.MapController(true) : this.MapController();
			this.buildBookingData();
		} else if (control === 'fbo_address' || control === 'return_fbo_address') {
			this.SetFormValue(control, '');
		} else {
			this.SetFormValue(control, '');
			this.SetFormValue(control + '_place_id', '');
			this.SetFormValue(control + '_latitude', '');
			this.SetFormValue(control + '_longitude', '');
			if (control.startsWith('return_')) {
				this.MapController(true);
			} else {
				this.MapController();
			}
		}

		const nativeInput = this.getAddressInput(control, index);
		if (nativeInput) {
			nativeInput.value = '';
			syncPlaceAutocompleteDisplay(nativeInput);
		}
	}

	clearAirportField(formControl: string) {
		this.resetCustomAirportSessionToken(formControl);
		this.clearCustomAirportSearchDebounceTimer(formControl);
		this.closeCustomAirportDropdown(formControl);
		this.BookingForm.get(formControl)?.setValue('', { emitEvent: false });
		this.BookingForm.get(`${formControl}_option`)?.setValue('', { emitEvent: false });
		this.BookingForm.get(`${formControl}_name`)?.setValue('', { emitEvent: false });
		this.BookingForm.get(`${formControl}_latitude`)?.setValue('', { emitEvent: false });
		this.BookingForm.get(`${formControl}_longitude`)?.setValue('', { emitEvent: false });
		this.BookingForm.updateValueAndValidity();

		const inputMap: Record<string, ElementRef | undefined> = {
			pickup_airport: this.pickupAirportInput,
			dropoff_airport: this.dropoffAirportInput,
			return_pickup_airport: this.returnPickupAirportInput,
			return_dropoff_airport: this.returnDropoffAirportInput,
		};

		const nativeInput = inputMap[formControl]?.nativeElement as HTMLInputElement | undefined;
		if (nativeInput) {
			nativeInput.value = '';
			clearPlaceAutocompleteDisplay(nativeInput);
		}

		this.resyncAirportAutocompleteDisplays();
		requestAnimationFrame(() => this.resyncAirportAutocompleteDisplays());
		setTimeout(() => this.resyncAirportAutocompleteDisplays(), 0);
		setTimeout(() => this.resyncAirportAutocompleteDisplays(), 120);
	}

	private resyncAirportAutocompleteDisplays() {
		const syncMap: Array<{ formControl: string; inputRef?: ElementRef }> = [
			{ formControl: 'pickup_airport', inputRef: this.pickupAirportInput },
			{ formControl: 'dropoff_airport', inputRef: this.dropoffAirportInput },
			{ formControl: 'return_pickup_airport', inputRef: this.returnPickupAirportInput },
			{ formControl: 'return_dropoff_airport', inputRef: this.returnDropoffAirportInput },
		];

		syncMap.forEach(({ formControl, inputRef }) => {
			const nativeInput = inputRef?.nativeElement as HTMLInputElement | undefined;
			if (!nativeInput) {
				return;
			}

			nativeInput.value = this.BookingForm.get(`${formControl}_option`)?.value || '';
			syncPlaceAutocompleteDisplay(nativeInput);
		});
	}


	fillAddress(form_control: string, address: any) {
		// console.log('Address: ', address)
		const value = address?.display_address ?? address?.formatted_address ?? '';
		this.SetFormValue(form_control, value)
	}

	fillLocationPoints(form_control: string, location: any) {
		// console.log('Location Points', location)
		this.SetFormValue(form_control + '_latitude', location.latitude)
		this.SetFormValue(form_control + '_longitude', location.longitude)
		this.MapController()
		if (this.Form.service_type.value == 'round_trip') {
			this.MapController(true)
		}
	}

	fetchAirportsAndBigData(): void {
		let s = setInterval(() => {
			let BigData = this.$api.getAirportsAndBigData()
			if (BigData) {
				this.$spinner.hide('fetchspinner');
				this.BigData = JSON.parse(JSON.stringify(BigData));
				this.BigData_COPY = JSON.parse(JSON.stringify(this.BigData));
				// this.$spinner.show('')
				// this.$spinner.hide('normalspinner')
				// format the name of each airports/airlines data as 'code - name, city, country'
				this.BigData.airportsData.map((item: any) => {
					if (item.id === 3283) {
						item['formatted_name'] = `${item.code} - ${item.name}`;
					} else {
						item['formatted_name'] = `${item.code} - ${item.name}, ${item.city}, ${item.country}`;
					}
					return item;
				});
				this.BigData.airlinesData.map((item: any) => item['formatted_name'] = `${item.code} - ${item.name}, ${item.country}`);
				this.BigData_COPY.airportsData.map((item: any) => {
					if (item.id === 3283) {
						item['formatted_name'] = `${item.code} - ${item.name}`;
					} else {
						item['formatted_name'] = `${item.code} - ${item.name}, ${item.city}, ${item.country}`;
					}
					return item;
				});
				this.BigData_COPY.airlinesData.map((item: any) => item['formatted_name'] = `${item.code} - ${item.name}, ${item.country}`);

				this.MapController();
				// this.Form.reservation_id.value ? this.prefillViaBookingID(this.Form.reservation_id.value) : '';
				this.newBooking ? this.setValueByBookNow() : "";
				clearInterval(s);
			}
			else {
				// this.$spinner.show('fetchspinner');
			}
		}, 2000);
	}


	fetchClientAccounts(account_type: string) {
		const legend = {
			individual: 'individual',
			// corporate: 'corporate',
			travel_planner: 'travel'
		}

		// fail-safe
		if (!legend.hasOwnProperty(account_type)) {
			// console.error('Invalid Account type: ', account_type)
			return
		}
		else {
			// this.$spinner.show()
			// this.$api.getAccountBytype(legend[account_type]).subscribe((response: any) => {
			// 	if (response.success && response.data.length > 0) {
			// 		this.ClientAccounts = response.data;
			// 	}
			// 	this.$spinner.hide()
			// })
		}
	}

	onSelectionChangeServiceType(event: any) {
		console.log("in service type change--->", event.value)
		this.service_type = event.value;
		this.BookingForm.get('service_type')?.setValue(event.value, { emitEvent: false });
		this.buildBookingData();
	}

	changeReturnTransferType(event: any) {
		console.log('changeReturnTransferType')
		this.return_transfer_type = event
		this.initAllAutocompletes()
	}

	private clearRoundTripOnlyValidators(): void {
		console.log('quotebot/new-booking clearRoundTripOnlyValidators');
		[
			'return_pickup',
			'return_dropoff',
			'return_dropoff_airport_option',
			'return_dropoff_airline_option',
			'return_pickup_flight',
			'return_pickup_airline_option',
			'return_pickup_airport_option',
			'return_cruise_name',
			'return_cruise_port',
			'departing_airport_city'
		].forEach((controlName) => {
			const control = this.BookingForm.get(controlName);
			control?.clearValidators();
			control?.updateValueAndValidity({ emitEvent: false });
		});
	}

	private syncNumberOfHoursValidation(serviceType: string): void {
		const control = this.BookingForm.get('number_of_hours');
		if (!control) {
			return;
		}

		if (serviceType === 'charter_tour') {
			control.setValidators([Validators.required, Validators.min(2)]);
			if (!control.value || Number(control.value) < 2) {
				control.setValue(2, { emitEvent: false });
				this.number_of_hours = 2;
			}
			this.numberOfHoursError = Number(control.value) < 2;
		} else {
			control.clearValidators();
			control.setErrors(null);
			control.setValue(0, { emitEvent: false });
			control.markAsPristine();
			control.markAsUntouched();
			this.number_of_hours = 0;
			this.numberOfHoursError = false;
		}

		control.updateValueAndValidity({ emitEvent: false });
	}

	private refreshTripValidationState(): void {
		const currentTransferType = this.BookingForm.get('transfer_type')?.value;
		const currentReturnTransferType = this.BookingForm.get('return_transfer_type')?.value
			|| (typeof currentTransferType === 'string' ? currentTransferType.split('_').reverse().join('_') : '');
		console.log('quotebot/new-booking refreshTripValidationState:start', {
			service_type: this.BookingForm.get('service_type')?.value,
			transfer_type: currentTransferType,
			return_transfer_type: currentReturnTransferType
		});

		this.syncNumberOfHoursValidation(this.BookingForm.get('service_type')?.value);

		if (currentTransferType) {
			this.BookingForm.get('transfer_type')?.setValue(currentTransferType);
		}

		if (currentReturnTransferType) {
			this.BookingForm.get('return_transfer_type')?.setValue(currentReturnTransferType);
			this.return_transfer_type = currentReturnTransferType;
		}

		this.BookingForm.updateValueAndValidity({ emitEvent: false });
		console.log('quotebot/new-booking refreshTripValidationState:end', {
			status: this.BookingForm.status,
			invalidControls: this.collectInvalidControlPaths(this.BookingForm)
		});
	}

	private collectInvalidControlPaths(
		control: AbstractControl | null | undefined,
		path = ''
	): string[] {
		if (!control) {
			return [];
		}

		if (control instanceof FormControl) {
			return control.invalid ? [path || '(root)'] : [];
		}

		if (control instanceof FormGroup) {
			return Object.keys(control.controls).flatMap((key) =>
				this.collectInvalidControlPaths(control.get(key), path ? `${path}.${key}` : key)
			);
		}

		if (control instanceof FormArray) {
			return control.controls.flatMap((child, index) =>
				this.collectInvalidControlPaths(child, `${path}[${index}]`)
			);
		}

		return [];
	}

	private resyncValidationForCurrentServiceType(): void {
		const serviceType = this.BookingForm.get('service_type')?.value;
		console.log('quotebot/new-booking resyncValidationForCurrentServiceType', {
			service_type: serviceType,
			transfer_type: this.BookingForm.get('transfer_type')?.value,
			return_transfer_type: this.BookingForm.get('return_transfer_type')?.value
		});

		if (serviceType === 'round_trip') {
			this.refreshTripValidationState();
			return;
		}

		if (serviceType === 'charter_tour') {
			this.syncNumberOfHoursValidation(serviceType);
			this.clearRoundTripOnlyValidators();
			this.BookingForm.get('pickup')?.clearValidators();
			this.BookingForm.get('pickup')?.updateValueAndValidity({ emitEvent: false });
			this.BookingForm.get('dropoff')?.clearValidators();
			this.BookingForm.get('dropoff')?.updateValueAndValidity({ emitEvent: false });
		}

		if (serviceType !== 'charter_tour') {
			this.syncNumberOfHoursValidation(serviceType);
		}

		this.BookingForm.updateValueAndValidity({ emitEvent: false });
	}

	chooseUser(account_id: number) {
		// this.$spinner.show()
		// this.chosen_user = {}
		// this.$api.chooseUser(account_id, this.Form.account_type.value).subscribe((response: any) => {
		// 	if (response.success && Object.keys(response.data).length > 0) {
		// 		this.chosen_user = response.data
		// 		this.chosen_user['name'] = `${response.data.first_name} ${response.data.middle_name ?? ''} ${response.data.last_name}`
		// 		this.autofillData('passenger', this.chosen_user);
		// 		// this.fillLCDetails(this.chosen_user)
		// 		if (!this.Form.reservation_id.value) {
		// 			// this.autofillData('passenger', this.chosen_user);
		// 		}
		// 	}
		// 	this.$spinner.hide();
		// })
	}

	fillLCDetails(choose_user: any) {
		this.SetLCFormValue('first_name', choose_user?.first_name)
		this.SetLCFormValue('middle_name', choose_user?.middle_name)
		this.SetLCFormValue('last_name', choose_user?.last_name)
		this.SetLCFormValue('email', choose_user?.email)
		this.SetLCFormValue('phone', choose_user?.mobile)
	}
	handleClientAccChange() {
		this.BookingForm.get('acc_id').setValue(null);
		this.chosen_user = null
		this.BookingForm.patchValue({
			passenger_name: '',
			passenger_email: '',
			passenger_cell: '',
			passenger_cell_isd: '+1',
			passenger_cell_country: 'us',
		})
	}

	handleClientAccount(value: any) {
		console.log('---------------------_>>>>>>>>>>>>>> client acc value', value)
		this.chooseUser(value.id)
	}

	fetchAffiliates(affiliate_type: 'affiliate' | 'loose_affiliate') {
		if (affiliate_type == 'loose_affiliate') {
			return
		}
		else {
			this.AffiliateAccounts = []
			// this.$spinner.show()
			// this.$api.getAccountBytype('driver').subscribe((response: any) => {
			// 	if (response.success && response.data.length > 0) {
			// 		this.AffiliateAccounts = response.data

			// 		//lose all affiliate vehicle and driver data on change of affiliate type
			// 		// for (let key in this.Form)
			// 		// {
			// 		// 	if (this.BookingForm.get(key) instanceof FormControl && (this.searchSubstring(key, 'vehicle') || this.searchSubstring(key, 'driver')))
			// 		// 	{
			// 		// 		this.BookingForm.get(key).reset()
			// 		// 	}
			// 		// }
			// 	}
			// 	this.$spinner.hide()
			// })
		}
	}
	// custom search function
	airportSearchFunction(term: string, item: any) {
		term = term.toLowerCase();

		// Creating and array of space saperated term and removinf the empty values using filter
		let splitTerm = term.split(' ').filter(t => t);

		let isWordThere = [];

		// Pushing True/False if match is found
		splitTerm.forEach(arr_term => {
			if (arr_term.length <= 3) {
				let search = item['formatted_name'].toLowerCase();
				isWordThere.push(search.startsWith(arr_term));
			}
			if (arr_term.length > 3) {
				let search = item['formatted_name'].toLowerCase();
				isWordThere.push(search.indexOf(arr_term) != -1);
			}
		});
		const all_words = (this_word) => this_word;
		// Every method will return true if all values are true in isWordThere.
		return isWordThere.every(all_words);
	}

	// custom search function
	airlineSearchFunction(term: string, item: any) {
		term = term.toLowerCase();

		// Creating and array of space saperated term and removinf the empty values using filter
		let splitTerm = term.split(' ').filter(t => t);

		let isWordThere = [];

		// Pushing True/False if match is found
		splitTerm.forEach(arr_term => {
			if (arr_term.length <= 2) {
				let search = item['formatted_name'].toLowerCase();
				isWordThere.push(search.startsWith(arr_term));
			}
			if (arr_term.length > 2) {
				let search = item['formatted_name'].toLowerCase();
				isWordThere.push(search.indexOf(arr_term) != -1);
			}
		});



		const all_words = (this_word) => this_word;
		// Every method will return true if all values are true in isWordThere.
		return isWordThere.every(all_words);
	}
	chooseAffiliate() {
		// console.warn('Fetching Affiliate vehicles and drivers')
		// this.fetchAffiliateVehicles(this.BookingForm.get('affiliate_id').value)
		// this.fetchAffiliateDrivers(this.BookingForm.get('affiliate_id').value)
	}

	fetchAffiliateInformation(affiliate_id: number) {
		// this.$spinner.show('normalspinner');
		// this.$api.getAffiliateAccount(affiliate_id).pipe(pluck('data')).subscribe((response: any) => {
		// 	isDevMode() && console.info('Affiliate Information', response);
		// 	this.AffiliateInformation = response;
		// 	this.$spinner.hide('normalspinner');
		// })
	}
	handleSelectVehicleType(selectedVehicle: any) {
		this.selectedVehicle = selectedVehicle
		console.log('selectweed vehicle-->>>>', selectedVehicle, selectedVehicle.licensePlate === null)
		this.SetFormValue('vehicle_id', selectedVehicle.ID);
		this.SetFormValue('vehicle_type_name', selectedVehicle.vehicleType)
		this.SetFormValue('vehicle_make', selectedVehicle.make_id);
		this.SetFormValue('vehicle_make_name', selectedVehicle.make);
		this.SetFormValue('vehicle_model', selectedVehicle.model_id);
		this.SetFormValue('vehicle_model_name', selectedVehicle.model);
		this.SetFormValue('vehicle_year', selectedVehicle.year_id);
		this.SetFormValue('vehicle_year_name', selectedVehicle.year);
		this.SetFormValue('vehicle_color', selectedVehicle.color_id);
		this.SetFormValue('vehicle_color_name', selectedVehicle.color);
		selectedVehicle.licensePlate === null ? this.BookingForm.get('vehicle_license_plate').setValue('') : this.SetFormValue('vehicle_license_plate', selectedVehicle.licensePlate)
		this.SetFormValue('vehicle_seats', selectedVehicle.seats)
		// this.buildBookingData()
	}

	// fetchAffiliateVehicles(affiliate_id: any) {
	// 	if (!affiliate_id) {
	// 		console.error('Invalid Paramater affiliate_data', affiliate_id)
	// 		return
	// 	}
	// 	this.$spinner.show()
	// 	this.$api.adminAffiliateVehicleList(affiliate_id,false).then((response: any) => {
	// 		console.log('get affiliate vehicle data----->>>>>>>>>', response.data)
	// 		if (response.success && response.data.vehicleList.length > 0) {
	// 			this.VehicleList = response.data.vehicleList
	// 			// add a key with formatted name to every value
	// 			this.VehicleList.map((item: any) => item['formatted_name'] = `${item.vehicleType} - ${item.make} (${item.model})`);
	// 			// autofill data if isRatesCompleted:true
	// 			this.vehicleType_arr = this.VehicleList = this.vehicleMake_arr = this.VehicleList = this.vehicleModal_arr = this.VehicleList = this.vehicleYear_arr = this.VehicleList = this.vehicleColor_arr = this.VehicleList
	// 			for (let i = 0; i < this.VehicleList.length; i++) {
	// 				if (this.VehicleList[i].isRatesCompleted) {
	// 					// let vehicle_type_id = this.BigData['vehicleCategories'].find(item => item.name == this.VehicleList[i].vehicleType)['id']
	// 					if (affiliate_id == this.firstLoadAffiliateId) {
	// 						if (this.VehicleList[i].ID == this.firstLoadVehicleId) {
	// 							console.log('selected vehicle on first load---------------------------------->>>>>', this.VehicleList[i])
	// 							this.SetFormValue('vehicle_id', this.VehicleList[i].ID);
	// 							this.SetFormValue('vehicle_type', this.VehicleList[i].vehicleType_id)
	// 							this.SetFormValue('vehicle_type_name', this.VehicleList[i].vehicleType)
	// 							this.unique_key = this.VehicleList[i].unique_key
	// 							this.handleSelectVehicleType(this.VehicleList[i])
	// 							// this.autofillData('vehicle', this.VehicleList[i]);
	// 							break;
	// 						}
	// 					}
	// 					else {
	// 						console.log('new affiliate seleted')
	// 						this.SetFormValue('vehicle_id', this.VehicleList[i].ID);
	// 						this.SetFormValue('vehicle_type', this.VehicleList[i].vehicleType_id)
	// 						this.SetFormValue('vehicle_type_name', this.VehicleList[i].vehicleType)
	// 						this.unique_key = this.VehicleList[i].unique_key
	// 						this.handleSelectVehicleType(this.VehicleList[i])
	// 						// this.autofillData('vehicle', this.VehicleList[i]);
	// 						break;
	// 					}

	// 				}
	// 			}
	// 			// if (this.VehicleList.length == 1) {
	// 			// 	let vehicle_type_id = this.BigData['vehicleCategories'].find(item => item.name == this.VehicleList[0].vehicleType)['id']
	// 			// 	this.SetFormValue('vehicle_type', vehicle_type_id)
	// 			// 	this.SetFormValue('vehicle_id', this.VehicleList[0].ID);
	// 			// 	this.autofillData('vehicle', this.VehicleList[0]);
	// 			// }
	// 			// else if(this.VehicleList.length){
	// 			// 	// need to re-code this condition #just a patch
	// 			// 	let vehicle_type_id = this.BigData['vehicleCategories'].find(item => item.name == this.VehicleList[0].vehicleType)['id']
	// 			// 	this.SetFormValue('vehicle_type', vehicle_type_id)
	// 			// 	this.SetFormValue('vehicle_id', this.VehicleList[0].ID);
	// 			// 	this.autofillData('vehicle', this.VehicleList[0]);
	// 			// }
	// 		}
	// 		this.$spinner.hide()
	// 	})
	// }

	// fetchQBAffiliateVehicles(affiliate_id: number) {
	// 	if (!affiliate_id) {
	// 		console.error('Invalid Paramater affiliate_data', affiliate_id)
	// 		return
	// 	}
	// 	this.$spinner.show()
	// 	this.$api.adminAffiliateVehicleList(affiliate_id,false).then((response: any) => {
	// 		console.log('get affiliate vehicle data----->>>>>>>>>', response.data)
	// 		if (response.success && response.data.vehicleList.length > 0) {
	// 			this.VehicleList = response.data.vehicleList
	// 			// add a key with formatted name to every value
	// 			this.VehicleList.map((item: any) => item['formatted_name'] = `${item.vehicleType} - ${item.make} (${item.model})`);

	// 			// autofill data if isRatesCompleted:true
	// 			this.vehicleType_arr = this.VehicleList = this.vehicleMake_arr = this.VehicleList = this.vehicleModal_arr = this.VehicleList = this.vehicleYear_arr = this.VehicleList = this.vehicleColor_arr = this.VehicleList
	// 			for (let i = 0; i < this.VehicleList.length; i++) {
	// 				if (this.VehicleList[i].isRatesCompleted) {
	// 					if (this.QB_vehicle_id) {
	// 						if (this.VehicleList[i].ID == this.QB_vehicle_id) {
	// 							let vehicle_type_id = this.BigData['vehicleCategories'].find(item => item.name == this.VehicleList[i].vehicleType)['id']
	// 							this.SetFormValue('vehicle_type', vehicle_type_id)
	// 							// this.SetFormValue('vehicle_id', this.VehicleList[i].ID);
	// 							// this.autofillData('vehicle', this.VehicleList[i]);
	// 							this.handleSelectVehicleType(this.VehicleList[i])
	// 							break;
	// 						}
	// 					}
	// 				}
	// 			}
	// 		}
	// 		this.$spinner.hide()
	// 	})
	// }
	// fetchAffiliateDrivers(affiliate_id: number) {
	// 	if (!affiliate_id) {
	// 		console.error('Invalid Paramater affiliate_data', affiliate_id)
	// 		return
	// 	}

	// 	this.$spinner.show()
	// 	this.$api.driverList(affiliate_id).then((response: any) => {
	// 		if (response.success && response.data?.data.length > 0) {
	// 			this.DriverList = response.data.data
	// 			console.log('driver list', this.DriverList)
	// 			let isValueSet = false
	// 			for (let i = 0; i < this.DriverList.length; i++) {
	// 				if (this.bookingResponse?.driver_id && this.DriverList[i]?.id == this.bookingResponse?.driver_id) {
	// 					this.SetFormValue('driver_id', this.DriverList[i]?.id)
	// 					this.autofillData('driver', this.DriverList[i])
	// 					isValueSet = true
	// 					break;
	// 				}
	// 			}
	// 			if (!isValueSet) {
	// 				this.SetFormValue('driver_id', this.DriverList[0].id)
	// 				this.autofillData('driver', this.DriverList[0])
	// 			}

	// 			// autofill data
	// 			// if (this.DriverList.length == 1) {
	// 			// 	this.SetFormValue('driver_id', this.DriverList[0].id)
	// 			// 	this.autofillData('driver', this.DriverList[0])
	// 			// }
	// 		}
	// 		this.$spinner.hide();
	// 	})
	// }

	chooseDriver(driver_data: any) {
		this.autofillData('driver', driver_data)
	}

	fetchVehiclesFromVehicleType(vehicleType_id: any) {
		// Todo: autofill data 
	}

	fetchModels(make_id: number) {
		this.BigData['vehicleModels'] = this.BigData['vehicleModels'].filter(item => item.make_id == make_id)
		return
	}

	searchValue(list_name: string, search_value: string, search_with: string, form_control?: string) {
		if (form_control) {
			this.BookingForm.get(form_control).reset()
			this.BookingForm.updateValueAndValidity()
		}
		if (!this.BigData) {
			return
		}
		if (list_name == 'vehicleModels') {
			this.BigData['vehicleModels'] = this.BigData_COPY['vehicleModels'].filter((item: any) => item.make_id == this.Form.vehicle_make.value)
		} else {
			this.BigData[list_name] = this.BigData_COPY[list_name]
		}
		if (search_value == '') {
			return
		}

		if (list_name === 'airportsData' || list_name === 'airlinesData') {
			// match with code
			this.BigData[list_name] = this.BigData[list_name].filter((item: any) => item['code'].toLowerCase().startsWith(search_value.toLowerCase()))
			// match with name 
			if (this.BigData[list_name].length == 0) {
				this.BigData[list_name] = this.BigData_COPY[list_name]
				this.BigData[list_name] = this.BigData[list_name].filter((item: any) => item['name'].toLowerCase().startsWith(search_value.toLowerCase()))
			}

			// match with country
			if (this.BigData[list_name].length == 0) {
				this.BigData[list_name] = this.BigData_COPY[list_name]
				this.BigData[list_name] = this.BigData[list_name].filter((item: any) => item['country'].toLowerCase().startsWith(search_value.toLowerCase()))
			}
			return	// for only airport/airlines data
		}

		// for other cases
		this.BigData[list_name] = this.BigData[list_name].filter((item: any) => item[search_with].toLowerCase().startsWith(search_value.toLowerCase()))
	}


	fillValue(list: Array<Record<string, any> | string> | null = null, form_control: string, return_key: string = null, sep?: string): string | number {
		// fail-safe
		if (!this.BigData) {
			return ''
		}

		if (list === null && return_key === null) {
			return this.BookingForm.get(form_control).value ?? ''
		}

		// fail-safes
		if (!list && !form_control && !return_key) {
			// console.trace('Invalid Parameters Passed. ')
			return ''
		}

		if (list && typeof list[0] === 'string') {
			return list.find((item: string) => item == this.Form[form_control].value)[return_key]
		}

		if (!this.BookingForm.get(form_control).value) {
			return null
		}

		let temp = list.find(item => item['id'] == this.BookingForm.get(form_control).value)
		if (return_key.includes('+') && temp) {
			let keys = return_key.split('+')
			let ret_str = ""
			for (let i = 0; i < keys.length; i++) {
				ret_str = ret_str + temp[keys[i].trim()] + sep
			}
			return ret_str.replace(/(\,)$/g, '').trim()
		}
		return temp ? temp[return_key] : ''

	}


	fetchStopValue(form_group_name: string, index: number) {
		try {
			return (<FormArray>this.BookingForm.get(form_group_name)).at(index).get('address').value
		}
		catch {
			return ''
		}
	}
	fetchSpecialInstruction(form_group_name: string, index: number) {
		try {
			return (<FormArray>this.BookingForm.get(form_group_name)).at(index).get('booking_instructions').value
		}
		catch {
			return ''
		}
	}

	handleNoOfHours(eventValue: any) {
		const value = Number(eventValue);
		this.number_of_hours = value;

		// Reactive error flag update
		if (this.Form.service_type.value == 'charter_tour') {
			if (!isNaN(value) && value < 2) {
				this.numberOfHoursError = true;
			} else {
				this.numberOfHoursError = false;
			}
		} else {
			this.numberOfHoursError = false;
		}
	}

	// Force minimum 2 when user clicks away (perfect for 0, 1, empty)
	enforceMinimumHours(event: any) {
		let value = Number(event.target.value || 0);

		if (this.Form.service_type.value == 'charter_tour' && (isNaN(value) || value < 2)) {
			// If it's less than 2, we force it to 2 and clear the error
			value = 2;
			this.number_of_hours = 2;
			this.SetFormValue('number_of_hours', 2);
			this.numberOfHoursError = false;
		}
	}

	// Block negative sign while typing
	blockNegative(event: KeyboardEvent) {
		if (event.key === '-') {
			event.preventDefault();
		}
	}

	autofillData(filling_for: string, data: any) {
		if (filling_for === 'passenger') {
			console.log('--->>>> filling passenger info', data)
			data.middle_name ?
				this.SetFormValue('passenger_name', `${data?.first_name} ${data?.middle_name} ${data?.last_name}`) : this.SetFormValue('passenger_name', `${data?.first_name} ${data?.last_name}`)
			this.SetFormValue('passenger_email', data.email)
			this.SetFormValue('passenger_cell', data.mobile)
			this.SetFormValue('passenger_cell_isd', data.mobileIsd)
			this.SetFormValue('passenger_cell_country', data.mobileCountry)
			this.SetFormValue('origin_airport_city', data.origin_airport_city)
			this.SetFormValue('pickup_flight', data.pickup_flight)
			this.SetFormValue('dropoff_flight', data.dropoff_flight)
		}

		if (filling_for === 'cruise') {
			if (data?.cruise_port == null) {
				this.SetFormValue('cruise_port', data?.return_cruise_port);
			} else {
				this.SetFormValue('cruise_port', data?.cruise_port)
			}
			if (data?.cruise_name == null) {
				this.SetFormValue('cruise_name', data?.return_cruise_name)
			} else {
				this.SetFormValue('cruise_name', data?.cruise_name)
			}
			if (data?.cruise_time == null) {
				this.SetFormValue('cruise_time', data?.return_cruise_time)
			} else {
				this.SetFormValue('cruise_time', data?.cruise_time)
			}
		}

		// if (filling_for == 'vehicle') {
		// 	console.log('auto fill vehicle data is---->>>' , data)
		// 	this.SetFormValue('vehicle_license_plate', data.licensePlate)
		// 	this.SetFormValue('vehicle_seats', data.seats)

		// 	// fill values of make/model/year/color
		// 	let i = 0
		// 	let legend = ['make', 'model', 'year', 'color']
		// 	for (let item of ['vehicleMakes', 'vehicleModels', 'vehicleYears', 'vehicleColors']) {
		// 		let obj = this.BigData[item].find(j => j.name == data[legend[i]])
		// 		console.log('loop for -->>' , legend[i] , item , obj)
		// 		if(obj){
		// 			this.SetFormValue('vehicle_' + legend[i], obj?.id)
		// 			let name = obj['name']; // name
		// 			this.SetFormValue("vehicle_" + legend[i] + "_name", name);
		// 		}
		// 		i++;
		// 	}
		// }

		if (filling_for == 'driver') {
			console.log('autofill data driver info-->>>', data, this.DriverList)
			let info = data
			if (!isNaN(data)) {
				for (let i = 0; i < this.DriverList.length; i++) {
					if (this.DriverList[i].id == data) {
						info = { ...this.DriverList[i] }
					}
				}
			}
			this.SetFormValue('driver_name', `${info?.FirstName} ${info?.MiddleName ?? ''} ${info?.LastName}`)
			this.SetFormValue('driver_gender', info?.Gender)
			this.SetFormValue('driver_cell', info?.CellNumber)
			this.SetFormValue('driver_cell_isd', info?.CellIsd)
			this.SetFormValue('driver_cell_country', info?.CellNumberCountry)
			this.SetFormValue('driver_email', info?.Email)
			this.SetFormValue('driver_phone_type', info?.PhoneType ?? '');
			this.DrvTelObject.setCountry(this.BookingForm.get('driver_cell_country').value);
		}
	}



	private extraStopAddressValidator(): ValidatorFn {
		return (control: AbstractControl): ValidationErrors | null => {
			const group = control as FormGroup;
			const address = String(group.get('address')?.value || '').trim();
			const placeId = String(group.get('place_id')?.value || '').trim();
			if (address && !placeId) {
				return { invalidPlace: true };
			}
			return null;
		};
	}

	addExtraStop(is_return: boolean = false) {
		// console.log('Adding Extra Stop ...')
		if (is_return) {
			let index = Object.keys(this.ReturnExtraStops).length + 1;
			(<FormArray>this.BookingForm.get('return_extra_stops')).push(new FormGroup({
				address: new FormControl(''),
				place_id: new FormControl(''),
				latitude: new FormControl(''),
				longitude: new FormControl(''),
				rate: new FormControl(''),
				booking_instructions: new FormControl('')
			}, { validators: this.extraStopAddressValidator() }))
		}
		else {
			let index = Object.keys(this.ExtraStops).length + 1;
			(<FormArray>this.BookingForm.get('extra_stops')).push(new FormGroup({
				address: new FormControl(''),
				place_id: new FormControl(''),
				latitude: new FormControl(''),
				longitude: new FormControl(''),
				rate: new FormControl(''),
				booking_instructions: new FormControl('')
			}, { validators: this.extraStopAddressValidator() }))
		}
	}

	deleteExtraStop(is_return: boolean, stop_index: number) {
		if (is_return) {
			(<FormArray>this.BookingForm.get('return_extra_stops')).removeAt(stop_index)
			this.MapController(true)
		}
		else {
			(<FormArray>this.BookingForm.get('extra_stops')).removeAt(stop_index)
			this.MapController()
		}
		this.buildBookingData()
	}



	fillExtraStop(is_return: boolean, index: number, address: any, location: any) {
		console.log(is_return, index, address, location);
		const displayAddress = address?.display_address ?? address?.formatted_address ?? '';
		if (is_return) {
			if (address) {
				(<FormArray>this.BookingForm.get('return_extra_stops')).at(index).patchValue({
					address: displayAddress,
					place_id: address?.place_id ?? ''
				})
				let return_pickup_location = this.Form.return_pickup?.value
				if (this.Form.transfer_type.value.includes('_airport')) {
					return_pickup_location = this.Form.return_pickup_airport_name?.value
				}
				this.checkExtraStopInTown(return_pickup_location, address.formatted_address, 'return_extra_stops', index)
			}
			if (location) {
				(<FormArray>this.BookingForm.get('return_extra_stops')).at(index).patchValue({
					latitude: location.latitude,
					longitude: location.longitude
				})
			}
			this.BookingForm.updateValueAndValidity();
			this.MapController(true)
		}
		else {

			if (address) {
				(<FormArray>this.BookingForm.get('extra_stops')).at(index).patchValue({
					address: displayAddress,
					place_id: address?.place_id ?? '',
				});
				let pickup_location = this.Form.pickup.value
				if (this.Form.transfer_type.value.includes('airport_')) {
					pickup_location = this.Form.pickup_airport_name.value
				}
				this.checkExtraStopInTown(pickup_location, address.formatted_address, 'extra_stops', index)
			}

			if (location) {
				(<FormArray>this.BookingForm.get('extra_stops')).at(index).patchValue({
					latitude: location.latitude,
					longitude: location.longitude,
				})
			}
			this.BookingForm.updateValueAndValidity();
			this.MapController()
		}
	}

	// recalculateExtraStopRates(){
	// 	this.extraStops_rate = 0
	// 	if (this.ExtraStops.length > 0) {
	// 		for (let i = 0; i < this.ExtraStops.length; i++) {
	// 			console.log('ExtraStops-->>' , i)
	// 			let stop = (<FormGroup>(<FormArray>this.BookingForm.get('extra_stops')).at(i))
	// 			let pickup_location = this.Form.pickup.value
	// 			if (this.Form.transfer_type.value.includes('airport_')) {
	// 				pickup_location = this.Form.pickup_airport.value
	// 			}
	// 			let extra_stop_location = stop.get('address').value 
	// 			this.checkExtraStopInTown(pickup_location,extra_stop_location)
	// 		}
	// 	}
	// }
	getTown(geocodeResult) {
		for (let i = 0; i < geocodeResult.length; i++) {
			const addressComponents = geocodeResult[i].address_components;
			for (let j = 0; j < addressComponents.length; j++) {
				const types = addressComponents[j].types;
				if (types.includes('locality')) {
					return addressComponents[j].long_name;
				}
			}
		}
		return null;
	}
	checkExtraStopInTown(location1: string, location2: string, formKey: string, index: any) {
		console.log('in function check extra stop in town', location1, location2)
		const geocoder = new google.maps.Geocoder();
		geocoder.geocode({ address: location1 }, (results1, status1) => {
			if (status1 === 'OK' && results1.length > 0) {
				const town1 = this.getTown(results1);
				geocoder.geocode({ address: location2 }, async (results2, status2) => {
					if (status2 === 'OK' && results2.length > 0) {
						const town2 = this.getTown(results2);

						if (town1 === town2) {
							console.log('Both locations are in the same town/city.', this.extraStops_rate);
							await (<FormArray>this.BookingForm.get([formKey])).at(index).patchValue({
								rate: 'in_town'
							});
						} else {
							console.log('Locations are in different towns/cities.', this.extraStops_rate);
							(<FormArray>this.BookingForm.get([formKey])).at(index).patchValue({
								rate: 'out_town'
							});
						}
						setTimeout(() => {
							this.buildBookingData()
						}, 300)
					} else {
						console.error('Geocoding for Location 2 failed:', status2);
					}
				});
			} else {
				console.error('Geocoding for Location 1 failed:', status1);
			}
		});
	}




	fillExtraStopInstruction(is_return: boolean, index: number, event: any) {
		console.log(is_return, index, event.target.value);
		if (is_return) {
			(<FormArray>this.BookingForm.get('return_extra_stops')).at(index).patchValue({
				booking_instructions: event.target.value
			})
		}
		else {
			(<FormArray>this.BookingForm.get('extra_stops')).at(index).patchValue({
				booking_instructions: event.target.value
			});
		}
	}

	select(is_checked: boolean, form_control: string, value: any) {
		let amenity_name: string = ''
		amenity_name = this.BigData?.amenity.find(item => item.id == value)['name']

		if (is_checked) {
			if (!this.BookingForm.get(form_control).value.includes(value)) {
				this.amenities.push(amenity_name);
				(<FormArray>this.BookingForm.get(form_control)).push(new FormControl(value));
			}
		} else {
			// remove from list
			let list_index = this.BookingForm.get(form_control).value.findIndex((item: number) => item == value);
			this.amenities = this.amenities.filter((item: any) => item != amenity_name);
			(<FormArray>this.BookingForm.get(form_control)).removeAt(list_index)
		}
	}


	navigateToDailyBooking() {
		this.$router.navigate(['/admin/daily-bookings-admin'])
	}


	isChecked(form_control: string, object: any) {
		let list = (<FormArray>this.BookingForm.get(form_control)).value
		return list.includes(object)
	}

	getTopOffset(controlEl: HTMLElement): number {
		// console.log(controlEl.getBoundingClientRect());
		const labelOffset = 90;
		return controlEl.getBoundingClientRect().top + window.scrollY - labelOffset;
	}


	submitForm(preview: boolean) {
		this.submitBookingForm = true
		this.resyncValidationForCurrentServiceType();
		console.group('quotebot/new-booking submitForm');
		console.log('preview', preview);
		console.log('service_type', this.BookingForm.get('service_type')?.value);
		console.log('transfer_type', this.BookingForm.get('transfer_type')?.value);
		console.log('return_transfer_type', this.BookingForm.get('return_transfer_type')?.value);
		console.log(this.BookingForm);
		console.log(this.BookingForm.status);



		// Sanitize lose_affiliate_phone
		const laPhone = this.BookingForm.get('lose_affiliate_phone');
		const laIsd = this.BookingForm.get('lose_affiliate_phone_isd');
		if (laPhone && laPhone.value && laIsd && laIsd.value) {
			const val = String(laPhone.value);
			const isd = String(laIsd.value);
			if (val.startsWith(isd)) {
				laPhone.setValue(val.substring(isd.length));
			}
		}

		// Sanitize phone
		const phone = this.BookingForm.get('phone');
		const phoneIsd = this.BookingForm.get('phone_isd');
		if (phone && phone.value && phoneIsd && phoneIsd.value) {
			const val = String(phone.value);
			const isd = String(phoneIsd.value);
			if (val.startsWith(isd)) {
				phone.setValue(val.substring(isd.length));
			}
		}

		// Sanitize passenger_cell
		const pCell = this.BookingForm.get('passenger_cell');
		const pIsd = this.BookingForm.get('passenger_cell_isd');
		if (pCell && pCell.value && pIsd && pIsd.value) {
			const val = String(pCell.value);
			const isd = String(pIsd.value);
			if (val.startsWith(isd)) {
				pCell.setValue(val.substring(isd.length));
			}
		}

		// Sanitize driver_cell
		const dCell = this.BookingForm.get('driver_cell');
		const dIsd = this.BookingForm.get('driver_cell_isd');
		if (dCell && dCell.value && dIsd && dIsd.value) {
			const val = String(dCell.value);
			const isd = String(dIsd.value);
			if (val.startsWith(isd)) {
				dCell.setValue(val.substring(isd.length));
			}
		}

		// Sanitize loose_customer.phone
		if (this.BookingForm.get('loose_customer.phone') && this.BookingForm.get('loose_customer.phone').value && this.BookingForm.get('loose_customer.phone_isd') && this.BookingForm.get('loose_customer.phone_isd').value && this.BookingForm.get('loose_customer.phone').value.startsWith(this.BookingForm.get('loose_customer.phone_isd').value)) {
			this.BookingForm.get('loose_customer.phone').setValue(this.BookingForm.get('loose_customer.phone').value.substring(this.BookingForm.get('loose_customer.phone_isd').value.length));
		}
		this.syncAirportPayloadFields();
		if (this.BookingForm.invalid || this.numberOfHoursError) {
			console.log('quotebot/new-booking invalid controls', this.collectInvalidControlPaths(this.BookingForm));
			console.groupEnd();
			return;
		}

		if (preview) {
			let value = this.BookingForm.value
			value['currency'] = this.currencyObj?.currency
			value['platform_type'] = 'web'
			value['is_master_vehicle'] = this.is_master_vehicle
			value['proceed'] = this.proceed
			value['rateArray'] = this.rateArray
			value['grand_total'] = this.Form.number_of_vehicles.value * this.subtotal
			value['sub_total'] = this.subtotal
			value['min_rate_involved'] = this.min_rate_involved
			delete value['rateArray']['grand_total']
			delete value['rateArray']['sub_total']
			delete value['rateArray']['min_rate_involved']
			// Return Rates Form
			if (this.Form.service_type.value == 'round_trip') {
				value['returnRateArray'] = this.returnRateArray
				value['return_grand_total'] = this.Form.number_of_vehicles.value * this.r_subtotal
				value['return_sub_total'] = this.r_subtotal
				delete value['returnRateArray']['r_grandtotal']
				delete value['returnRateArray']['r_subtotal']
			}

			this.$spinner.show()
			this.$quotebotService.createBooking(value, this.Form.updateType.value).subscribe((response: any) => {
				// this.$errors.openDialog({
				// 	errors: {
				// 		error: `<span class='text-success'>${response.message}</span>`
				// 	}
				// })
				if (response.data?.is_confirm == false) {
					this.confirmMsg = response?.message
					this.$spinner.hide()
					$('#confirmationModal').modal('show')
				}
				else {
					this.$router.navigate(['/admin/daily-bookings-admin'])
				}
			})
		}
		else {
			$('#previewBooking').modal('handleUpdate').modal('show')
		}
		console.groupEnd();
	}

	resetFields() {
		this.chosen_user = null
		this.buildBookingForm()
		this.MapController()
		this.driver_image = {}
		this.vehicle_image = {}

		if (!this.booking_params['client_account_types'].includes('loose_customer')) {
			this.booking_params['client_account_types'].push('loose_customer')
		}

		// if directly navigated to create new booking mode from edit booking mode
		if (this.BigData_COPY) {
			this.BigData = this.BigData_COPY
		}
		this.reset_button = !this.reset_button
	}

	returnZero() {
		return 0	// for keeping the order
	}

	/**
	* upload image with the specified name and set form value with its id.
	* @param event input event
	* @param image_type String [Required] type of the image being uploaded
	* @param image_id [Optional] id of the image to be edited
	*/
	async uploadImage(event: any, image_type: string) {
		if (!await this.commonServices.handleFile(event)) {
			return;
		}
		let image: any
		console.log(event.target.files)
		if (event.target.files && event.target.files.length > 0) {
			const reader = new FileReader()
			const file = event.target.files[0]
			reader.readAsDataURL(file)
			reader.onload = () => {
				image = reader.result as string
				this.$spinner.show();
				this.$api.uploadVehicleImage(image).subscribe((response: any) => {
					this[image_type] = { image: response.data.image, id: response.data.ID }
					this.SetFormValue(image_type + '_id', this[image_type]['id'])
					this.$spinner.hide();
				})
			}
		}
	}


	/**
	* Delete the image from the form. Basically sets the form value, empty.
	* @param image_type String [Required] type of the image to delete
	*/
	deleteImage(image_type: string) {
		this[image_type] = {};
		this.SetFormValue(image_type + '_id', 0);
	}


	modal_image: any
	showImageModal(image: string) {
		this.modal_image = image
		$("#imageModal").addClass("showImage");
		$("#imageModal").removeClass("d-none");
	}

	close_image_modal: EventEmitter<any> = new EventEmitter()
	closeImageModal() {
		this.close_image_modal.emit()
	}


	fetchDistanceAndTime(data: any): Promise<{ [key: string]: number }> {
		let total_distance = 0.0
		let total_time = 0
		return new Promise((resolve) => {
			data.routes[0].legs.forEach((item: any) => {
				console.log('cal distance--->> this.BookingForm.get', this.BookingForm.get('service_type').value)
				if (item.distance.value == 0 && this.BookingForm.get('service_type').value != 'charter_tour') {
					this.$errors.openDialog({
						errors: {
							error: 'Please select a valid location point.'
						}
					})
					return
				}
				else {
					total_distance += item.distance.value
					total_time += item.duration.value
				}
			})
			resolve({
				distance: total_distance,
				time: total_time
			})
		})
	}


	toggleDropdown(type: string) {
		// console.log('Toggle Dropdown ', type)
		this.booking_params['chevrons'][type] = !this.booking_params['chevrons'][type]
	}
	handleChangeVehicleType(event) {
		console.log('in function handle change vehicle type', event.unique_key)
		this.VehicleList.map(i => (i.unique_key == event.unique_key) ? this.handleSelectVehicleType(i) : '')

	}

	Subscriptions() {
		//pickup time change 
		this.BookingForm.get('pickup_time').valueChanges.subscribe((value: string) => {
			this.buildBookingData()
		})
		this.BookingForm.get('return_pickup_time').valueChanges.subscribe((value: string) => {
			this.buildBookingData()
		})

		// Service Type
		this.BookingForm.get('service_type').valueChanges.subscribe((value: string) => {
			console.log('quotebot/new-booking service_type changed', {
				value,
				transfer_type: this.BookingForm.get('transfer_type')?.value,
				return_transfer_type: this.BookingForm.get('return_transfer_type')?.value
			});
			this.init_return_rates = false;
			if (value == 'round_trip') {
				this.init_return_rates = true;
				setTimeout(() => {
					this.refreshTripValidationState();
					this.initAllAutocompletes()
					this.MapController()
					this.MapController(true)
				}, 0)
			}
			if (value == 'charter_tour') {
				this.syncNumberOfHoursValidation(value);
				this.clearRoundTripOnlyValidators();
			}
			if (value != 'charter_tour') {
				this.syncNumberOfHoursValidation(value);
				this.BookingForm.updateValueAndValidity()
				console.log(this.BookingForm.get('number_of_hours').value);
			}
			if (value == 'one_way') {
				console.log("setting value of return cruise port and name not mandatory")
				this.BookingForm.get('return_cruise_name').clearValidators();
				this.BookingForm.get('return_cruise_port').clearValidators();
				// this.BookingForm.get('return_dropoff_flight').clearValidators();
				// this.BookingForm.get('return_dropoff_flight').updateValueAndValidity();
				this.BookingForm.get('return_dropoff_airport_option').clearValidators();
				this.BookingForm.get('return_dropoff_airport_option').updateValueAndValidity();
				this.BookingForm.get('return_dropoff_airline_option').clearValidators();
				this.BookingForm.get('return_dropoff_airline_option').updateValueAndValidity();
				this.BookingForm.get('return_pickup_flight').clearValidators();
				this.BookingForm.get('return_pickup_flight').updateValueAndValidity();
				this.BookingForm.get('return_pickup_airline_option').clearValidators();
				this.BookingForm.get('return_pickup_airline_option').updateValueAndValidity();
				this.BookingForm.get('return_pickup_airport_option').clearValidators();
				this.BookingForm.get('return_pickup_airport_option').updateValueAndValidity();
				this.BookingForm.get('return_cruise_name').updateValueAndValidity();
				this.BookingForm.get('return_cruise_port').updateValueAndValidity();
			}
			console.log('quotebot/new-booking service_type changed:end', {
				value,
				status: this.BookingForm.status,
				invalidControls: this.collectInvalidControlPaths(this.BookingForm)
			});
		})

		// Transfer Type
		this.BookingForm.get('transfer_type').valueChanges.subscribe((value: string) => {
			console.log("in transfer_type value changes", value)
			this.initAllAutocompletes();
			const oldValue = this.transfer_type;
			const newValue = value;

			if ((oldValue == 'city_to_airport' && newValue == 'airport_to_city') ||
				(oldValue == 'airport_to_city' && newValue == 'city_to_airport') ||
				(oldValue == 'city_to_cruise' && newValue == 'cruise_to_city') ||
				(oldValue == 'cruise_to_city' && newValue == 'city_to_cruise')) {
				console.log('Flipping outbound addresses and details');

				// Capture outbound values
				const pickup = this.Form.pickup.value;
				const pickupLat = this.Form.pickup_latitude.value;
				const pickupLng = this.Form.pickup_longitude.value;
				const pickupAirport = this.Form.pickup_airport.value;
				const pickupAirportOpt = this.BookingForm.get('pickup_airport_option').value;
				const pickupAirportName = this.Form.pickup_airport_name.value;
				const pickupAirportLat = this.Form.pickup_airport_latitude.value;
				const pickupAirportLng = this.Form.pickup_airport_longitude.value;
				const pickupAirline = this.Form.pickup_airline.value;
				const pickupAirlineOpt = this.BookingForm.get('pickup_airline_option').value;
				const pickupAirlineName = this.Form.pickup_airline_name.value;
				const pickupFlight = this.Form.pickup_flight.value;
				const fboAddress = this.Form.fbo_address.value;
				const fboName = this.Form.fbo_name.value;
				const originAirportCity = this.Form.origin_airport_city.value;

				const cruisePort = this.Form.cruise_port.value;
				const cruiseName = this.Form.cruise_name.value;
				const cruiseTime = this.Form.cruise_time.value;

				const dropoff = this.Form.dropoff.value;
				const dropoffLat = this.Form.dropoff_latitude.value;
				const dropoffLng = this.Form.dropoff_longitude.value;
				const dropoffAirport = this.Form.dropoff_airport.value;
				const dropoffAirportOpt = this.BookingForm.get('dropoff_airport_option').value;
				const dropoffAirportName = this.Form.dropoff_airport_name.value;
				const dropoffAirportLat = this.Form.dropoff_airport_latitude.value;
				const dropoffAirportLng = this.Form.dropoff_airport_longitude.value;
				const dropoffAirline = this.Form.dropoff_airline.value;
				const dropoffAirlineOpt = this.BookingForm.get('dropoff_airline_option').value;
				const dropoffAirlineName = this.Form.dropoff_airline_name.value;
				const dropoffFlight = this.Form.dropoff_flight.value;

				// Swap Outbound
				this.SetFormValue('pickup', dropoff);
				this.SetFormValue('pickup_latitude', dropoffLat);
				this.SetFormValue('pickup_longitude', dropoffLng);
				this.SetFormValue('pickup_airport', dropoffAirport);
				this.SetFormValue('pickup_airport_option', dropoffAirportOpt);
				this.SetFormValue('pickup_airport_name', dropoffAirportName);
				this.SetFormValue('pickup_airport_latitude', dropoffAirportLat);
				this.SetFormValue('pickup_airport_longitude', dropoffAirportLng);
				this.SetFormValue('pickup_airline', dropoffAirline);
				this.SetFormValue('pickup_airline_option', dropoffAirlineOpt);
				this.SetFormValue('pickup_airline_name', dropoffAirlineName);
				this.SetFormValue('pickup_flight', dropoffFlight);

				this.SetFormValue('dropoff', pickup);
				this.SetFormValue('dropoff_latitude', pickupLat);
				this.SetFormValue('dropoff_longitude', pickupLng);
				this.SetFormValue('dropoff_airport', pickupAirport);
				this.SetFormValue('dropoff_airport_option', pickupAirportOpt);
				this.SetFormValue('dropoff_airport_name', pickupAirportName);
				this.SetFormValue('dropoff_airport_latitude', pickupAirportLat);
				this.SetFormValue('dropoff_airport_longitude', pickupAirportLng);
				this.SetFormValue('dropoff_airline', pickupAirline);
				this.SetFormValue('dropoff_airline_option', pickupAirlineOpt);
				this.SetFormValue('dropoff_airline_name', pickupAirlineName);
				this.SetFormValue('dropoff_flight', pickupFlight);

				// If round trip, mirror the flip to return leg as well
				if (this.Form.service_type.value == 'round_trip') {
					console.log('NFC: Flipping return leg as well for round trip');
					const r_pickup = this.Form.return_pickup.value;
					const r_pickupLat = this.Form.return_pickup_latitude.value;
					const r_pickupLng = this.Form.return_pickup_longitude.value;
					const r_pickupAirport = this.Form.return_pickup_airport.value;
					const r_pickupAirportOpt = this.BookingForm.get('return_pickup_airport_option').value;
					const r_pickupAirportName = this.Form.return_pickup_airport_name.value;
					const r_pickupAirportLat = this.Form.return_pickup_airport_latitude.value;
					const r_pickupAirportLng = this.Form.return_pickup_airport_longitude.value;
					const r_pickupAirline = this.Form.return_pickup_airline.value;
					const r_pickupAirlineOpt = this.BookingForm.get('return_pickup_airline_option').value;
					const r_pickupAirlineName = this.Form.return_pickup_airline_name.value;
					const r_pickupFlight = this.Form.return_pickup_flight.value;
					const r_fboAddress = this.Form.return_fbo_address.value;
					const r_fboName = this.Form.return_fbo_name.value;
					const departingAirportCity = this.Form.departing_airport_city.value;

					const r_cruisePort = this.Form.return_cruise_port.value;
					const r_cruiseName = this.Form.return_cruise_name.value;
					const r_cruiseTime = this.Form.return_cruise_time.value;

					const r_dropoff = this.Form.return_dropoff.value;
					const r_dropoffLat = this.Form.return_dropoff_latitude.value;
					const r_dropoffLng = this.Form.return_dropoff_longitude.value;
					const r_dropoffAirport = this.Form.return_dropoff_airport.value;
					const r_dropoffAirportOpt = this.BookingForm.get('return_dropoff_airport_option').value;
					const r_dropoffAirportName = this.Form.return_dropoff_airport_name.value;
					const r_dropoffAirportLat = this.Form.return_dropoff_airport_latitude.value;
					const r_dropoffAirportLng = this.Form.return_dropoff_airport_longitude.value;
					const r_dropoffAirline = this.Form.return_dropoff_airline.value;
					const r_dropoffAirlineOpt = this.BookingForm.get('return_dropoff_airline_option').value;
					const r_dropoffAirlineName = this.Form.return_dropoff_airline_name.value;
					const r_dropoffFlight = this.Form.return_dropoff_flight.value;

					// Swap Return
					this.SetFormValue('return_pickup', r_dropoff, false);
					this.SetFormValue('return_pickup_latitude', r_dropoffLat, false);
					this.SetFormValue('return_pickup_longitude', r_dropoffLng, false);
					this.SetFormValue('return_pickup_airport', r_dropoffAirport, false);
					this.SetFormValue('return_pickup_airport_option', r_dropoffAirportOpt, false);
					this.SetFormValue('return_pickup_airport_name', r_dropoffAirportName, false);
					this.SetFormValue('return_pickup_airport_latitude', r_dropoffAirportLat, false);
					this.SetFormValue('return_pickup_airport_longitude', r_dropoffAirportLng, false);
					this.SetFormValue('return_pickup_airline', r_dropoffAirline, false);
					this.SetFormValue('return_pickup_airline_option', r_dropoffAirlineOpt, false);
					this.SetFormValue('return_pickup_airline_name', r_dropoffAirlineName, false);
					this.SetFormValue('return_pickup_flight', r_dropoffFlight, false);
					this.SetFormValue('return_fbo_address', r_fboAddress, false);
					this.SetFormValue('return_fbo_name', r_fboName, false);
					this.SetFormValue('return_cruise_port', r_cruisePort, false);
					this.SetFormValue('return_cruise_name', r_cruiseName, false);
					this.SetFormValue('return_cruise_time', r_cruiseTime, false);

					this.SetFormValue('return_dropoff', r_pickup, false);
					this.SetFormValue('return_dropoff_latitude', r_pickupLat, false);
					this.SetFormValue('return_dropoff_longitude', r_pickupLng, false);
					this.SetFormValue('return_dropoff_airport', r_pickupAirport, false);
					this.SetFormValue('return_dropoff_airport_option', r_pickupAirportOpt, false);
					this.SetFormValue('return_dropoff_airport_name', r_pickupAirportName, false);
					this.SetFormValue('return_dropoff_airport_latitude', r_pickupAirportLat, false);
					this.SetFormValue('return_dropoff_airport_longitude', r_pickupAirportLng, false);
					this.SetFormValue('return_dropoff_airline', r_pickupAirline, false);
					this.SetFormValue('return_dropoff_airline_option', r_pickupAirlineOpt, false);
					this.SetFormValue('return_dropoff_airline_name', r_pickupAirlineName, false);
					this.SetFormValue('return_dropoff_flight', r_pickupFlight, false);

					// Also swap cities
					this.SetFormValue('origin_airport_city', departingAirportCity, false);
					this.SetFormValue('departing_airport_city', originAirportCity, false);
				}

				setTimeout(() => this.MapController(true), 1000);
			}

			this.transfer_type = value;

			if (value.includes("city_")) {
				this.SetFormValue('booking_instructions', "1. Driver - Text on location. Text the client a day before to confirm driver name , cell phone and booking details. Text client with ETA when en route");
			}

			// set cruise ship name and cruise port mandatory
			if (value.includes('_cruise') || value.includes('cruise_')) {
				if (value.includes("cruise_")) {
					this.SetFormValue('booking_instructions', "1. Pax - Text driver when docked.  2. Driver - Text the client a day before to confirm driver name , cell phone and booking details. Text client with ETA when en route. Text pax with pickup instructions when ship has arrived.");
				}
				console.log("setting value of cruise port and name mandatory")
				this.BookingForm.get('cruise_name').setValidators([Validators.required]);
				this.BookingForm.get('cruise_port').setValidators([Validators.required]);
				this.BookingForm.get('cruise_name').updateValueAndValidity();
				this.BookingForm.get('cruise_port').updateValueAndValidity();
			} else {
				console.log("setting value of cruise port and name not mandatory")
				this.BookingForm.get('cruise_name').clearValidators();
				this.BookingForm.get('cruise_port').clearValidators();
				this.BookingForm.get('cruise_name').updateValueAndValidity();
				this.BookingForm.get('cruise_port').updateValueAndValidity();
			}

			// Add logic for Pickup/Dropoff address field requiredness
			const transferType = value;
			if (transferType.includes('city_') || transferType.includes('cruise_')) {
				console.log("setting pickup address mandatory")
				this.BookingForm.get('pickup').setValidators([Validators.required]);
			} else {
				console.log("setting pickup address NOT mandatory")
				this.BookingForm.get('pickup').clearValidators();
			}
			this.BookingForm.get('pickup').updateValueAndValidity();

			if (transferType.includes('_city') || transferType.includes('_cruise')) {
				console.log("setting dropoff address mandatory")
				this.BookingForm.get('dropoff').setValidators([Validators.required]);
			} else {
				console.log("setting dropoff address NOT mandatory")
				this.BookingForm.get('dropoff').clearValidators();
			}
			this.BookingForm.get('dropoff').updateValueAndValidity();


			// set flight number mandatory
			if (value.includes('_airport')) {
				console.log("setting value of dropoff flight mandatory")
				// this.BookingForm.get('dropoff_flight').setValidators([Validators.required]);
				// this.BookingForm.get('dropoff_flight').updateValueAndValidity();
				this.BookingForm.get('dropoff_airline_option').setValidators([Validators.required]);
				this.BookingForm.get('dropoff_airline_option').updateValueAndValidity();
				this.BookingForm.get('dropoff_airport_option').setValidators([Validators.required]);
				this.BookingForm.get('dropoff_airport_option').updateValueAndValidity();
			} else {
				console.log("setting value of dropoff flight not mandatory")
				// this.BookingForm.get('dropoff_flight').clearValidators();
				// this.BookingForm.get('dropoff_flight').updateValueAndValidity();
				this.BookingForm.get('dropoff_airline_option').clearValidators();
				this.BookingForm.get('dropoff_airline_option').updateValueAndValidity();
				this.BookingForm.get('dropoff_airport_option').clearValidators();
				this.BookingForm.get('dropoff_airport_option').updateValueAndValidity();

			}

			if (value.includes('airport_')) {
				this.SetFormValue('booking_instructions', "1. Pax - Text driver when landing.  2. Driver - Text the client a day before to confirm driver name , cell phone and booking details. Text client with ETA when en route. Text pax with pickup instructions when plane has arrived.");
				console.log("setting value of pickup flight mandatory")
				this.BookingForm.get('pickup_flight').setValidators([Validators.required]);
				this.BookingForm.get('pickup_flight').updateValueAndValidity();
				this.BookingForm.get('pickup_airline_option').setValidators([Validators.required]);
				this.BookingForm.get('pickup_airline_option').updateValueAndValidity();
				this.BookingForm.get('pickup_airport_option').setValidators([Validators.required]);
				this.BookingForm.get('pickup_airport_option').updateValueAndValidity();
				this.BookingForm.get('origin_airport_city').setValidators([Validators.required]);
				this.BookingForm.get('origin_airport_city').updateValueAndValidity();
			} else {
				console.log("setting value of pickup flight not mandatory")
				this.BookingForm.get('pickup_flight').clearValidators();
				this.BookingForm.get('pickup_flight').updateValueAndValidity();
				this.BookingForm.get('pickup_airline_option').clearValidators();
				this.BookingForm.get('pickup_airline_option').updateValueAndValidity();
				this.BookingForm.get('pickup_airport_option').clearValidators();
				this.BookingForm.get('pickup_airport_option').updateValueAndValidity();
				this.BookingForm.get('origin_airport_city').clearValidators();
				this.BookingForm.get('origin_airport_city').updateValueAndValidity();

			}


			const reverseStringChars = (text: string) => {
				let temp = text.split('_')
				return temp.reverse().join('_')
			}
			this.SetFormValue('return_transfer_type', reverseStringChars(value), false)
			this.return_transfer_type = reverseStringChars(value)
		})

		this.BookingForm.get('return_transfer_type').valueChanges.subscribe((value: string) => {
			console.log("in return_transfer_type value changes", value)
			if (!value) return;

			// Add logic for Return Pickup/Dropoff address field requiredness
			if (value.includes('city_') || value.includes('cruise_')) {
				this.BookingForm.get('return_pickup').setValidators([Validators.required]);
			} else {
				this.BookingForm.get('return_pickup').clearValidators();
			}
			this.BookingForm.get('return_pickup').updateValueAndValidity();

			if (value.includes('_city') || value.includes('_cruise')) {
				this.BookingForm.get('return_dropoff').setValidators([Validators.required]);
			} else {
				this.BookingForm.get('return_dropoff').clearValidators();
			}
			this.BookingForm.get('return_dropoff').updateValueAndValidity();

			// Add logic for Return Airport requiredness
			if (value.includes('_airport')) {
				this.BookingForm.get('return_dropoff_airline_option').setValidators([Validators.required]);
				this.BookingForm.get('return_dropoff_airport_option').setValidators([Validators.required]);
			} else {
				this.BookingForm.get('return_dropoff_airline_option').clearValidators();
				this.BookingForm.get('return_dropoff_airport_option').clearValidators();
			}
			this.BookingForm.get('return_dropoff_airline_option').updateValueAndValidity();
			this.BookingForm.get('return_dropoff_airport_option').updateValueAndValidity();

			if (value.includes('airport_')) {
				this.BookingForm.get('return_pickup_flight').setValidators([Validators.required]);
				this.BookingForm.get('return_pickup_airline_option').setValidators([Validators.required]);
				this.BookingForm.get('return_pickup_airport_option').setValidators([Validators.required]);
			} else {
				this.BookingForm.get('return_pickup_flight').clearValidators();
				this.BookingForm.get('return_pickup_airline_option').clearValidators();
				this.BookingForm.get('return_pickup_airport_option').clearValidators();
			}
			this.BookingForm.get('return_pickup_flight').updateValueAndValidity();
			this.BookingForm.get('return_pickup_airline_option').updateValueAndValidity();
			this.BookingForm.get('return_pickup_airport_option').updateValueAndValidity();

			// Add logic for Return Cruise details requiredness
			if (value.includes('cruise')) {
				this.BookingForm.get('return_cruise_name').setValidators([Validators.required]);
				this.BookingForm.get('return_cruise_port').setValidators([Validators.required]);
			} else {
				this.BookingForm.get('return_cruise_name').clearValidators();
				this.BookingForm.get('return_cruise_port').clearValidators();
			}
			this.BookingForm.get('return_cruise_name').updateValueAndValidity();
			this.BookingForm.get('return_cruise_port').updateValueAndValidity();

			this.initAllAutocompletes();
			const oldValue = this.return_transfer_type;
			const newValue = value;

			if ((oldValue == 'city_to_airport' && newValue == 'airport_to_city') ||
				(oldValue == 'airport_to_city' && newValue == 'city_to_airport') ||
				(oldValue == 'city_to_cruise' && newValue == 'cruise_to_city') ||
				(oldValue == 'cruise_to_city' && newValue == 'city_to_cruise')) {
				console.log('Flipping return addresses and details');

				// Capture return values
				const pickup = this.Form.return_pickup.value;
				const pickupLat = this.Form.return_pickup_latitude.value;
				const pickupLng = this.Form.return_pickup_longitude.value;
				const pickupAirport = this.Form.return_pickup_airport.value;
				const pickupAirportOpt = this.BookingForm.get('return_pickup_airport_option').value;
				const pickupAirportName = this.Form.return_pickup_airport_name.value;
				const pickupAirportLat = this.Form.return_pickup_airport_latitude.value;
				const pickupAirportLng = this.Form.return_pickup_airport_longitude.value;
				const pickupAirline = this.Form.return_pickup_airline.value;
				const pickupAirlineOpt = this.BookingForm.get('return_pickup_airline_option').value;
				const pickupAirlineName = this.Form.return_pickup_airline_name.value;
				const pickupFlight = this.Form.return_pickup_flight.value;
				const fboAddress = this.Form.return_fbo_address.value;
				const fboName = this.Form.return_fbo_name.value;
				const departingAirportCity = this.Form.departing_airport_city.value;

				const cruisePort = this.Form.return_cruise_port.value;
				const cruiseName = this.Form.return_cruise_name.value;
				const cruiseTime = this.Form.return_cruise_time.value;

				const dropoff = this.Form.return_dropoff.value;
				const dropoffLat = this.Form.return_dropoff_latitude.value;
				const dropoffLng = this.Form.return_dropoff_longitude.value;
				const dropoffAirport = this.Form.return_dropoff_airport.value;
				const dropoffAirportOpt = this.BookingForm.get('return_dropoff_airport_option').value;
				const dropoffAirportName = this.Form.return_dropoff_airport_name.value;
				const dropoffAirportLat = this.Form.return_dropoff_airport_latitude.value;
				const dropoffAirportLng = this.Form.return_dropoff_airport_longitude.value;
				const dropoffAirline = this.Form.return_dropoff_airline.value;
				const dropoffAirlineOpt = this.BookingForm.get('return_dropoff_airline_option').value;
				const dropoffAirlineName = this.Form.return_dropoff_airline_name.value;
				const dropoffFlight = this.Form.return_dropoff_flight.value;

				// Swap Return
				this.SetFormValue('return_pickup', dropoff);
				this.SetFormValue('return_pickup_latitude', dropoffLat);
				this.SetFormValue('return_pickup_longitude', dropoffLng);
				this.SetFormValue('return_pickup_airport', dropoffAirport);
				this.SetFormValue('return_pickup_airport_option', dropoffAirportOpt);
				this.SetFormValue('return_pickup_airport_name', dropoffAirportName);
				this.SetFormValue('return_pickup_airport_latitude', dropoffAirportLat);
				this.SetFormValue('return_pickup_airport_longitude', dropoffAirportLng);
				this.SetFormValue('return_pickup_airline', dropoffAirline);
				this.SetFormValue('return_pickup_airline_option', dropoffAirlineOpt);
				this.SetFormValue('return_pickup_airline_name', dropoffAirlineName);
				this.SetFormValue('return_pickup_flight', dropoffFlight);

				this.SetFormValue('return_dropoff', pickup);
				this.SetFormValue('return_dropoff_latitude', pickupLat);
				this.SetFormValue('return_dropoff_longitude', pickupLng);
				this.SetFormValue('return_dropoff_airport', pickupAirport);
				this.SetFormValue('return_dropoff_airport_option', pickupAirportOpt);
				this.SetFormValue('return_dropoff_airport_name', pickupAirportName);
				this.SetFormValue('return_dropoff_airport_latitude', pickupAirportLat);
				this.SetFormValue('return_dropoff_airport_longitude', pickupAirportLng);
				this.SetFormValue('return_dropoff_airline', pickupAirline);
				this.SetFormValue('return_dropoff_airline_option', pickupAirlineOpt);
				this.SetFormValue('return_dropoff_airline_name', pickupAirlineName);
				this.SetFormValue('return_dropoff_flight', pickupFlight);

				// If round trip, mirror the flip back to outbound leg as well
				if (this.Form.service_type.value == 'round_trip') {
					console.log('NFC: Flipping outbound leg as well for round trip');
					const o_pickup = this.Form.pickup.value;
					const o_pickupLat = this.Form.pickup_latitude.value;
					const o_pickupLng = this.Form.pickup_longitude.value;
					const o_pickupAirport = this.Form.pickup_airport.value;
					const o_pickupAirportOpt = this.BookingForm.get('pickup_airport_option').value;
					const o_pickupAirportName = this.Form.pickup_airport_name.value;
					const o_pickupAirportLat = this.Form.pickup_airport_latitude.value;
					const o_pickupAirportLng = this.Form.pickup_airport_longitude.value;
					const o_pickupAirline = this.Form.pickup_airline.value;
					const o_pickupAirlineOpt = this.BookingForm.get('pickup_airline_option').value;
					const o_pickupAirlineName = this.Form.pickup_airline_name.value;
					const o_pickupFlight = this.Form.pickup_flight.value;
					const o_fboAddress = this.Form.fbo_address.value;
					const o_fboName = this.Form.fbo_name.value;
					const originAirportCity = this.Form.origin_airport_city.value;

					const o_cruisePort = this.Form.cruise_port.value;
					const o_cruiseName = this.Form.cruise_name.value;
					const o_cruiseTime = this.Form.cruise_time.value;

					const o_dropoff = this.Form.dropoff.value;
					const o_dropoffLat = this.Form.dropoff_latitude.value;
					const o_dropoffLng = this.Form.dropoff_longitude.value;
					const o_dropoffAirport = this.Form.dropoff_airport.value;
					const o_dropoffAirportOpt = this.BookingForm.get('dropoff_airport_option').value;
					const o_dropoffAirportName = this.Form.dropoff_airport_name.value;
					const o_dropoffAirportLat = this.Form.dropoff_airport_latitude.value;
					const o_dropoffAirportLng = this.Form.dropoff_airport_longitude.value;
					const o_dropoffAirline = this.Form.dropoff_airline.value;
					const o_dropoffAirlineOpt = this.BookingForm.get('dropoff_airline_option').value;
					const o_dropoffAirlineName = this.Form.dropoff_airline_name.value;
					const o_dropoffFlight = this.Form.dropoff_flight.value;

					// Swap Outbound
					this.SetFormValue('pickup', o_dropoff, false);
					this.SetFormValue('pickup_latitude', o_dropoffLat, false);
					this.SetFormValue('pickup_longitude', o_dropoffLng, false);
					this.SetFormValue('pickup_airport', o_dropoffAirport, false);
					this.SetFormValue('pickup_airport_option', o_dropoffAirportOpt, false);
					this.SetFormValue('pickup_airport_name', o_dropoffAirportName, false);
					this.SetFormValue('pickup_airport_latitude', o_dropoffAirportLat, false);
					this.SetFormValue('pickup_airport_longitude', o_dropoffAirportLng, false);
					this.SetFormValue('pickup_airline', o_dropoffAirline, false);
					this.SetFormValue('pickup_airline_option', o_dropoffAirlineOpt, false);
					this.SetFormValue('pickup_airline_name', o_dropoffAirlineName, false);
					this.SetFormValue('pickup_flight', o_dropoffFlight, false);
					this.SetFormValue('fbo_address', o_fboAddress, false);
					this.SetFormValue('fbo_name', o_fboName, false);
					this.SetFormValue('cruise_port', o_cruisePort, false);
					this.SetFormValue('cruise_name', o_cruiseName, false);
					this.SetFormValue('cruise_time', o_cruiseTime, false);

					this.SetFormValue('dropoff', o_pickup, false);
					this.SetFormValue('dropoff_latitude', o_pickupLat, false);
					this.SetFormValue('dropoff_longitude', o_pickupLng, false);
					this.SetFormValue('dropoff_airport', o_pickupAirport, false);
					this.SetFormValue('dropoff_airport_option', o_pickupAirportOpt, false);
					this.SetFormValue('dropoff_airport_name', o_pickupAirportName, false);
					this.SetFormValue('dropoff_airport_latitude', o_pickupAirportLat, false);
					this.SetFormValue('dropoff_airport_longitude', o_pickupAirportLng, false);
					this.SetFormValue('dropoff_airline', o_pickupAirline, false);
					this.SetFormValue('dropoff_airline_option', o_pickupAirlineOpt, false);
					this.SetFormValue('dropoff_airline_name', o_pickupAirlineName, false);
					this.SetFormValue('dropoff_flight', o_pickupFlight, false);

					// Also swap cities
					this.SetFormValue('origin_airport_city', departingAirportCity, false);
					this.SetFormValue('departing_airport_city', originAirportCity, false);
				}

				setTimeout(() => this.MapController(true), 1000);
			}

			this.return_transfer_type = value;

			if (this.BookingForm.get('service_type').value == 'round_trip') {

				if (value.includes("city_")) {
					this.SetFormValue('return_booking_instructions', "1. Driver - Text on location. Text the client a day before to confirm driver name , cell phone and booking details. Text client with ETA when en route");
				}

				// set cruise ship name and cruise port mandatory
				if (value.includes('_cruise') || value.includes('cruise_')) {
					if (value.includes("cruise_")) {
						this.SetFormValue('return_booking_instructions', "1. Pax - Text driver when docked.  2. Driver - Text the client a day before to confirm driver name , cell phone and booking details. Text client with ETA when en route. Text pax with pickup instructions when ship has arrived.");
					}
					console.log("setting value of return cruise port and name mandatory")
					this.BookingForm.get('return_cruise_name').setValidators([Validators.required]);
					this.BookingForm.get('return_cruise_port').setValidators([Validators.required]);
					this.BookingForm.get('return_cruise_name').updateValueAndValidity();
					this.BookingForm.get('return_cruise_port').updateValueAndValidity();
				} else {
					console.log("setting value of return cruise port and name not mandatory")
					this.BookingForm.get('return_cruise_name').clearValidators();
					this.BookingForm.get('return_cruise_port').clearValidators();
					this.BookingForm.get('return_cruise_name').updateValueAndValidity();
					this.BookingForm.get('return_cruise_port').updateValueAndValidity();
				}

				// set flight number mandatory
				if (value.includes('_airport')) {
					console.log("setting value of return dropoff flight mandatory")
					// this.BookingForm.get('return_dropoff_flight').setValidators([Validators.required]);
					// this.BookingForm.get('return_dropoff_flight').updateValueAndValidity();
					this.BookingForm.get('return_dropoff_airline_option').setValidators([Validators.required]);
					this.BookingForm.get('return_dropoff_airline_option').updateValueAndValidity();
					this.BookingForm.get('return_dropoff_airport_option').setValidators([Validators.required]);
					this.BookingForm.get('return_dropoff_airport_option').updateValueAndValidity();
				} else {
					console.log("setting value of return dropoff flight not mandatory")
					// this.BookingForm.get('return_dropoff_flight').clearValidators();
					// this.BookingForm.get('return_dropoff_flight').updateValueAndValidity();
					this.BookingForm.get('return_dropoff_airline_option').clearValidators();
					this.BookingForm.get('return_dropoff_airline_option').updateValueAndValidity();
					this.BookingForm.get('return_dropoff_airport_option').clearValidators();
					this.BookingForm.get('return_dropoff_airport_option').updateValueAndValidity();
				}

				if (value.includes('airport_')) {
					this.SetFormValue('return_booking_instructions', "1. Pax - Text driver when landing.  2. Driver - Text the client a day before to confirm driver name , cell phone and booking details. Text client with ETA when en route. Text pax with pickup instructions when plane has arrived.");
					console.log("setting value of return pickup flight mandatory")
					this.BookingForm.get('return_pickup_flight').setValidators([Validators.required]);
					this.BookingForm.get('return_pickup_flight').updateValueAndValidity();
					this.BookingForm.get('return_pickup_airline_option').setValidators([Validators.required]);
					this.BookingForm.get('return_pickup_airline_option').updateValueAndValidity();
					this.BookingForm.get('return_pickup_airport_option').setValidators([Validators.required]);
					this.BookingForm.get('return_pickup_airport_option').updateValueAndValidity();
					this.BookingForm.get('departing_airport_city').setValidators([Validators.required]);
					this.BookingForm.get('departing_airport_city').updateValueAndValidity();
				} else {
					console.log("setting value of return pickup flight not mandatory")
					this.BookingForm.get('return_pickup_flight').clearValidators();
					this.BookingForm.get('return_pickup_flight').updateValueAndValidity();
					this.BookingForm.get('return_pickup_airline_option').clearValidators();
					this.BookingForm.get('return_pickup_airline_option').updateValueAndValidity();
					this.BookingForm.get('return_pickup_airport_option').clearValidators();
					this.BookingForm.get('return_pickup_airport_option').updateValueAndValidity();
					this.BookingForm.get('departing_airport_city').clearValidators();
					this.BookingForm.get('departing_airport_city').updateValueAndValidity();
				}
			}
		})


		// Account Type Subscription
		this.BookingForm.get('account_type').valueChanges.subscribe((value: string) => {
			if (value == 'loose_customer') {
				this.initAllAutocompletes();
				const loose_customer = (this.BookingForm.get('loose_customer') as FormGroup)
				// for every 'item' in loose_customer
				for (let item in loose_customer.controls) {
					// if 'item' in loose_customer is a formgroup, like card_details
					if ((<FormGroup>this.BookingForm.get('loose_customer')).get(item) instanceof FormGroup) {
						console.log(item)
						// for every 'key' in card_details formgroup
						for (let key in (loose_customer.get(item) as FormGroup).controls) {
							// set validators in card_details
							(<FormGroup>loose_customer.get(item)).get(key).setValidators([Validators.required]);
							(<FormGroup>loose_customer.get(item)).get(key).updateValueAndValidity();

						}
					}

					if (item != 'middle_name' && item != 'address') {
						loose_customer.get(item).setValidators([Validators.required]);
					}
				}

				(<FormGroup>loose_customer.get('card_details')).get('card_number').setValidators([Validators.required, Validators.pattern("^[0-9+]*$"), , Validators.minLength(12), Validators.maxLength(20),]);
				(<FormGroup>loose_customer.get('card_details')).get('name').setValidators([Validators.required]);
				(<FormGroup>loose_customer.get('card_details')).get('cvv').setValidators([Validators.required, Validators.pattern("^[0-9+]*$")]);
				loose_customer.get('email').setValidators([Validators.required, Validators.pattern(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/i)])
				loose_customer.get('phone').setValidators([Validators.required, Validators.pattern("^[0-9+]*$"), Validators.minLength(4), Validators.maxLength(15)])
				loose_customer.get('first_name').setValidators([Validators.required])
				// loose_customer.get('middle_name').setValidators(this.customValidator.whitespace())
				loose_customer.get('last_name').setValidators([Validators.required])
				loose_customer.get('address').setValidators(this.customValidator.whitespace())
				loose_customer.updateValueAndValidity()

			}
			else {
				const loose_customer = (this.BookingForm.get('loose_customer') as FormGroup)
				// for every 'item' in loose_customer
				for (let item in loose_customer.controls) {
					// if 'item' in loose_customer is a formgroup, like card_details
					if (loose_customer.get(item) instanceof FormGroup) {
						// for every 'key' in card_details formgroup
						for (let key in (loose_customer.get(item) as FormGroup).controls) {
							// clear validators in card_details
							loose_customer.get(item).get(key).clearValidators()
							loose_customer.get(item).get(key).updateValueAndValidity()
						}
					}
					loose_customer.get(item).clearValidators()
					loose_customer.get(item).updateValueAndValidity()
				}

				this.fetchClientAccounts(value)
			}
		})

		this.BookingForm.get('acc_id').valueChanges.subscribe((value: number) => {
			if (value && this.updateType == 'repeat' && this.updateType == 'return' && this.updateType == 'edit') {
				this.chooseUser(value)
			}
		})

		// Affiliate Type
		this.BookingForm.get('affiliate_type').valueChanges.subscribe((value: string) => {
			if (value == 'loose_affiliate') {
				this.toggleDropdown(null)
				this.BookingForm.get('lose_affiliate_name').setValidators([Validators.required])
				this.BookingForm.get('lose_affiliate_phone').setValidators([Validators.required, Validators.pattern("^[0-9+]*$"), Validators.minLength(4), Validators.maxLength(15)])
				this.BookingForm.get('lose_affiliate_email').setValidators([Validators.required, Validators.pattern(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/i)])
				this.BookingForm.updateValueAndValidity()
				this.init_rates = true
				if (this.Form.service_type.value === 'round_trip') {
					this.init_return_rates = true;
				}
				if (this.Form.updateType.value != 'edit' && this.Form.updateType.value != 'repeat' && this.Form.updateType.value != 'return') {
					this.SetFormValue('vehicle_type_name', '');
					this.BookingForm.get('vehicle_make').setValue('')
					this.BookingForm.get('vehicle_make_name').setValue('')
					this.BookingForm.get('vehicle_model').setValue('')
					this.BookingForm.get('vehicle_model_name').setValue('')
					this.BookingForm.get('vehicle_year').setValue('')
					this.BookingForm.get('vehicle_year_name').setValue('')
					this.BookingForm.get('vehicle_color').setValue('')
					this.BookingForm.get('vehicle_color_name').setValue('')
					this.BookingForm.updateValueAndValidity();
				}
			}
			else {
				console.log('value--->> clearing validations for--> ', value)
				this.BookingForm.get('lose_affiliate_name').clearValidators()
				this.BookingForm.get('lose_affiliate_name').updateValueAndValidity()

				this.BookingForm.get('lose_affiliate_phone').clearValidators()
				this.BookingForm.get('lose_affiliate_phone').updateValueAndValidity()


				this.BookingForm.get('lose_affiliate_email').clearValidators()
				this.BookingForm.get('lose_affiliate_email').updateValueAndValidity()

				console.log('clear validation')
				this.init_rates = true;
				if (this.Form.service_type.value === 'round_trip') {
					this.init_return_rates = true;
				}
				this.fetchAffiliates('affiliate')
				this.chooseAffiliate()
			}
		})

		this.BookingForm.get('affiliate_id').valueChanges.subscribe((value: number) => {
			if (value) {
				this.chooseAffiliate()
				this.fetchAffiliateInformation(value)
				if (this.Form.updateType.value != 'edit' && this.Form.updateType.value != 'repeat' && this.Form.updateType.value != 'return') {
					this.scroll('booking_detail_section')
				}
			}
		})

		// this.BookingForm.get('vehicle_id').valueChanges.subscribe((value: any) =>
		// {
		// 	if (value && this.VehicleList)
		// 	{
		// 		let v = this.VehicleList.find(item => item.ID == value)
		// 		this.autofillData('vehicle', v);
		// 	}
		// })

		this.BookingForm.get('vehicle_type').valueChanges.subscribe((value: string) => {
			console.log('on change of vehicle type-->>> value', value)
			if (this.Form.affiliate_type.value == 'affiliate') {
				console.log('in function change value for affilliate vehicle_type', value)
				if (value) {
					this.VehicleList.map(i => (i.unique_key == this.unique_key) ? this.handleSelectVehicleType(i) : '')
				}
				else {
					this.SetFormValue('vehicle_type_name', '');
					this.BookingForm.get('vehicle_make').setValue('')
					this.BookingForm.get('vehicle_make_name').setValue('')
					this.BookingForm.get('vehicle_model').setValue('')
					this.BookingForm.get('vehicle_model_name').setValue('')
					this.BookingForm.get('vehicle_year').setValue('')
					this.BookingForm.get('vehicle_year_name').setValue('')
					this.BookingForm.get('vehicle_color').setValue('')
					this.BookingForm.get('vehicle_color_name').setValue('')
					this.BookingForm.updateValueAndValidity();
				}

			} else {
				if (value && this.BigData) {
					let name = this.BigData['vehicleCategories'].find(item => item.id == value)['name']
					this.SetFormValue('vehicle_type_name', name);
					this.BookingForm.get('vehicle_make').setValue('')
					this.BookingForm.get('vehicle_make_name').setValue('')
					this.BookingForm.get('vehicle_model').setValue('')
					this.BookingForm.get('vehicle_model_name').setValue('')
					this.BookingForm.get('vehicle_year').setValue('')
					this.BookingForm.get('vehicle_year_name').setValue('')
					this.BookingForm.get('vehicle_color').setValue('')
					this.BookingForm.get('vehicle_color_name').setValue('')
					this.BookingForm.updateValueAndValidity();
				}
			}
		})

		this.BookingForm.get('vehicle_make').valueChanges.subscribe((value: string) => {
			if (this.Form.affiliate_type.value == 'affiliate') {
				console.log('in function change value for affilliate  vehicle_make')
			} else {
				if (value && this.BigData) {
					this.BigData['vehicleModels'] = this.BigData_COPY?.vehicleModels.filter(item => item.make_id == value)
					let name = this.BigData['vehicleMakes'].find(item => item.id == value)['name']
					this.SetFormValue('vehicle_model', this.BigData?.vehicleModels[0]['id'])
					this.SetFormValue('vehicle_make_name', name)
				}
				else {
					this.BookingForm.get('vehicle_make_name').setValue('')
					this.BookingForm.updateValueAndValidity();
				}
			}
		})

		this.BookingForm.get('vehicle_model').valueChanges.subscribe((value: string) => {
			if (this.Form.affiliate_type.value == 'affiliate') {
				console.log('in function change value for affilliate vehicle_model')

			} else {
				if (value && this.BigData) {
					let name = this.BigData['vehicleModels'].find(item => item.id == value)['name']
					this.SetFormValue('vehicle_model_name', name)
				}
				else {
					this.BookingForm.get('vehicle_model_name').setValue('')
					this.BookingForm.updateValueAndValidity();
				}
			}
		})

		this.BookingForm.get('vehicle_year').valueChanges.subscribe((value: string) => {
			if (this.Form.affiliate_type.value == 'affiliate') {
				console.log('in function change value for affilliate vehicle_year')
			} else {
				if (value && this.BigData) {
					let name = this.BigData['vehicleYears'].find(item => item.id == value)['name']
					this.SetFormValue('vehicle_year_name', name)
				}
				else {
					this.BookingForm.get('vehicle_year_name').setValue('')
					this.BookingForm.updateValueAndValidity();
				}
			}
		})
		this.BookingForm.get('vehicle_color').valueChanges.subscribe((value: string) => {
			if (this.Form.affiliate_type.value == 'affiliate') {
				console.log('in function change value for affilliate vehicle_color')

			} else {
				if (value && this.BigData) {
					let name = this.BigData['vehicleColors'].find(item => item.id == value)['name']
					this.SetFormValue('vehicle_color_name', name)
				}
				else {
					this.BookingForm.get('vehicle_color_name').setValue('')
					this.BookingForm.updateValueAndValidity();

				}
			}
		})
		// Pickup Airport
		this.BookingForm.get('pickup_airport').valueChanges.subscribe((value: number) => {
			console.log("value in pickup_airport--->", value)
			if (value == 3283) {
				this.BookingForm.get('pickup_airline_option').clearValidators();
				this.BookingForm.get('pickup_airline_option').updateValueAndValidity();
			}
			setTimeout(() => this.initAllAutocompletes(), 200);
			if (value) {
				let airport_selected = this.BigData?.airportsData.find(item => item.id == value)
				const airport_display = this.Form.pickup_airport_option.value || this.getAirportDisplayValue(airport_selected);
				airport_selected && this.SetFormValue('pickup_airport_name', airport_display);
				airport_selected && this.SetFormValue('pickup_airport_latitude', this.Form.pickup_airport_latitude.value || airport_selected.lat);
				airport_selected && this.SetFormValue('pickup_airport_longitude', this.Form.pickup_airport_longitude.value || airport_selected.long);
				this.SetFormValue('return_dropoff_airport_option', airport_display);
				this.SetFormValue('return_dropoff_airport_name', this.Form.pickup_airport_name.value || airport_display);
				this.SetFormValue('return_dropoff_airport_latitude', this.Form.pickup_airport_latitude.value || airport_selected?.lat);
				this.SetFormValue('return_dropoff_airport_longitude', this.Form.pickup_airport_longitude.value || airport_selected?.long);
				this.SetFormValue('return_dropoff_airport', value);
				this.MapController();
				if (this.Form.service_type.value == 'round_trip') {
					setTimeout(() => {
						this.MapController(true);
					}, 2000);
				}
			}
		});

		// Pickup Airlines
		this.BookingForm.get('pickup_airline').valueChanges.subscribe((value: string) => {
			if (value) {
				let airline_selected = this.BigData?.airlinesData.find(item => item.id == value)
				this.SetFormValue('pickup_airline_name', airline_selected.formatted_name);
				this.SetFormValue('return_dropoff_airline_option', airline_selected);
				this.SetFormValue('return_dropoff_airline', value)
			}
		})

		// Dropoff Airport
		this.BookingForm.get('dropoff_airport').valueChanges.subscribe((value: string) => {
			if (value) {
				let airport_selected = this.BigData?.airportsData.find(item => item.id == value)
				const airport_display = this.Form.dropoff_airport_option.value || this.getAirportDisplayValue(airport_selected);
				airport_selected && this.SetFormValue('dropoff_airport_name', airport_display);
				airport_selected && this.SetFormValue('dropoff_airport_latitude', this.Form.dropoff_airport_latitude.value || airport_selected.lat)
				airport_selected && this.SetFormValue('dropoff_airport_longitude', this.Form.dropoff_airport_longitude.value || airport_selected.long)
				this.SetFormValue('return_pickup_airport_option', airport_display);
				this.SetFormValue('return_pickup_airport_name', this.Form.dropoff_airport_name.value || airport_display);
				this.SetFormValue('return_pickup_airport_latitude', this.Form.dropoff_airport_latitude.value || airport_selected?.lat);
				this.SetFormValue('return_pickup_airport_longitude', this.Form.dropoff_airport_longitude.value || airport_selected?.long);
				this.SetFormValue('return_pickup_airport', value)
				this.MapController()
				if (this.Form.service_type.value == 'round_trip') {
					setTimeout(() => {
						this.MapController(true)
					}, 2000)
				}
			}
		})

		// Dropoff Airlines
		this.BookingForm.get('dropoff_airline').valueChanges.subscribe((value: string) => {
			let airline_selected = this.BigData?.airlinesData.find(item => item.id == value)
			this.SetFormValue('dropoff_airline_name', airline_selected.formatted_name);
			this.SetFormValue('return_pickup_airline_option', airline_selected);
			this.SetFormValue('return_pickup_airline', value);
		})

		// Return Pickup Airport
		this.BookingForm.get('return_pickup_airport').valueChanges.subscribe((value: string) => {
			console.log("value in pickup_airport--->", value)
			if (value == '3283') {
				this.BookingForm.get('return_pickup_airline_option').clearValidators();
				this.BookingForm.get('return_pickup_airline_option').updateValueAndValidity();
			}
			setTimeout(() => this.initAllAutocompletes(), 200);
			if (value) {
				let airport_selected = this.BigData?.airportsData.find(item => item.id == value)
				const airport_display = this.Form.return_pickup_airport_option.value || this.getAirportDisplayValue(airport_selected);
				airport_selected && this.SetFormValue('return_pickup_airport_name', airport_display);
				airport_selected && this.SetFormValue('return_pickup_airport_latitude', this.Form.return_pickup_airport_latitude.value || airport_selected.lat);
				airport_selected && this.SetFormValue('return_pickup_airport_longitude', this.Form.return_pickup_airport_longitude.value || airport_selected.long);
				setTimeout(() => this.MapController(), 2000)
				if (this.Form.service_type.value == 'round_trip') {
					setTimeout(() => {
						this.MapController(true)
					}, 2000)
				}
			}
		})

		// Return Pickup Airlines
		this.BookingForm.get('return_pickup_airline').valueChanges.subscribe((value: string) => {
			if (value) {
				let airline_selected = this.BigData?.airlinesData.find(item => item.id == value)
				this.SetFormValue('return_pickup_airline_name', airline_selected.formatted_name);
			}
		})

		// Return Dropoff Airport
		this.BookingForm.get('return_dropoff_airport').valueChanges.subscribe((value: string) => {
			if (value) {
				let airport_selected = this.BigData?.airportsData.find(item => item.id == value);
				const airport_display = this.Form.return_dropoff_airport_option.value || this.getAirportDisplayValue(airport_selected);
				airport_selected && this.SetFormValue('return_dropoff_airport_name', airport_display);
				airport_selected && this.SetFormValue('return_dropoff_airport_latitude', this.Form.return_dropoff_airport_latitude.value || airport_selected.lat);
				airport_selected && this.SetFormValue('return_dropoff_airport_longitude', this.Form.return_dropoff_airport_longitude.value || airport_selected.long);
				setTimeout(() => this.MapController(), 2000)
				if (this.Form.service_type.value == 'round_trip') {
					setTimeout(() => {
						this.MapController(true)
					}, 2000)
				}
			}
		})

		// Return Dropoff Airlines
		this.BookingForm.get('return_dropoff_airline').valueChanges.subscribe((value: string) => {
			if (value) {
				let airline_selected = this.BigData?.airlinesData.find(item => item.id == value)
				this.SetFormValue('return_dropoff_airline_name', airline_selected.formatted_name);
			}
		})

		// Pickup Address
		this.BookingForm.get('pickup').valueChanges.subscribe((value: string) => {
			setTimeout(() => {
				this.SetFormValue('return_dropoff', value)
				this.SetFormValue('return_dropoff_latitude', this.Form.pickup_latitude.value)
				this.SetFormValue('return_dropoff_longitude', this.Form.pickup_longitude.value)
				this.SetFormValue('return_dropoff_place_id', this.Form.pickup_place_id.value)
				this.MapController()
			}, 1000)
			if (this.Form.service_type.value == 'round_trip') {
				setTimeout(() => {
					this.MapController(true)
				}, 2000)
			}
		})

		// Dropoff Address
		this.BookingForm.get('dropoff').valueChanges.subscribe((value: string) => {
			setTimeout(() => {
				this.SetFormValue('return_pickup', value)
				this.SetFormValue('return_pickup_latitude', this.Form.dropoff_latitude.value)
				this.SetFormValue('return_pickup_longitude', this.Form.dropoff_longitude.value)
				this.SetFormValue('return_pickup_place_id', this.Form.dropoff_place_id.value)
				this.MapController()
			}, 1000)
			if (this.Form.service_type.value == 'round_trip') {
				setTimeout(() => {
					this.MapController(true)
				}, 2000)
			}
		})
		// this.BookingForm.get('driver_id').valueChanges.subscribe((value: string) => {
		// 	this.DriverList
		// 	this.SetFormValue('driver_name', `${data.FirstName} ${data.MiddleName ?? ''} ${data.LastName}`)
		// 	this.SetFormValue('driver_gender', data.Gender)
		// 	this.SetFormValue('driver_cell', data.CellNumber)
		// 	this.SetFormValue('driver_cell_isd', data.CellIsd)
		// 	this.SetFormValue('driver_cell_country', data.CellNumberCountry)
		// 	this.SetFormValue('driver_email', data.Email)
		// 	this.SetFormValue('driver_phone_type', data.PhoneType ?? '');
		// 	this.DrvTelObject.setCountry(this.BookingForm.get('driver_cell_country').value);
		// })


	}

	resetDriverAndVehicle(affiliate_type: string) {
		if (affiliate_type == 'loose_affiliate') {
			['vehicle_type', 'vehicle_id', 'vehicle_make', 'vehicle_model', 'vehicle_color', 'vehicle_year', 'driver_name', 'driver_email', 'driver_gender', 'driver_cell', 'vehicle_license_plate'].forEach((item: any) => {
				this.BookingForm.get(item).reset();
				this.BookingForm.updateValueAndValidity();
			})
			this.SetFormValue('driver_cell_isd', '+1');
			this.SetFormValue('driver_cell_country', 'us');
		}
	}

	RateFormValue(data: any) {
		// console.log('Rates Form: ', data)
		this.RatesForm = data
	}
	ReturnRateFormValue(data: any) {
		// console.log('Return Rates Form: ', data)
		this.ReturnRatesForm = data
	}
	HandleReturnNumberOfHr(data: any) {
		console.log('____<><><><><><><><>', data)
		this.BookingForm.get('number_of_hours').setValue(data)
	}

	checkUniqueness() {
		this.$api.checkUniquePhoneNumberForLooseCustomer({
			phoneISD: this.LooseCustomer.phone_isd.value,
			phoneNumber: this.LooseCustomer.phone.value
		}).pipe(
			pluck('data'),
			pluck('is_exist')
		).subscribe((is_exist: boolean) => {
			// console.log(is_exist)
			this.is_loose_customer_unique = is_exist;
			return
		})
	}

	// fillLooseCustomerAddress(value: any) {
	// 	console.log('Addresss-->>>', value);
	// 	(<FormGroup>this.BookingForm.get('loose_customer')).get('address').setValue(value?.formatted_address);
	// 	value.address_components.forEach(component => {
	// 		const types = component.types;
	// 		if (types.includes('postal_code')) {
	// 			(<FormGroup>this.BookingForm.get('loose_customer')).get('zipCode').setValue(component.long_name);
	// 		} else if (types.includes('locality')) {
	// 			(<FormGroup>this.BookingForm.get('loose_customer')).get('city').setValue(component.long_name);
	// 		} else if (types.includes('administrative_area_level_1')) {
	// 			(<FormGroup>this.BookingForm.get('loose_customer')).get('state').setValue(component.long_name);
	// 		} else if (types.includes('country')) {
	// 			(<FormGroup>this.BookingForm.get('loose_customer')).get('country').setValue(component.long_name);
	// 		}
	// 	});
	// 	(<FormGroup>this.BookingForm.get('loose_customer')).updateValueAndValidity();
	// 	this.BookingForm.updateValueAndValidity();
	// }

	fillLooseCustomerAddress(place: any) {
		console.log('Addresss-->>>', place);

		const looseCustomerGroup = <FormGroup>this.BookingForm.get('loose_customer');
		const formattedAddress = place?.formatted_address ?? '';
		const placeName = place?.name ?? '';
		const displayAddress = (placeName && formattedAddress) ? `${placeName} - ${formattedAddress}` : (placeName || formattedAddress);

		looseCustomerGroup.get('address').setValue(displayAddress);
		looseCustomerGroup.get('place_id')?.setValue(place?.place_id ?? '');

		place?.address_components?.forEach(component => {
			const types = component.types;
			if (types.includes('postal_code')) {
				looseCustomerGroup.get('zipCode').setValue(component.long_name);
			} else if (types.includes('locality')) {
				looseCustomerGroup.get('city').setValue(component.long_name);
			} else if (types.includes('administrative_area_level_1')) {
				looseCustomerGroup.get('state').setValue(component.long_name);
			} else if (types.includes('country')) {
				looseCustomerGroup.get('country').setValue(component.long_name);
			}
		});

		looseCustomerGroup.updateValueAndValidity();
		this.BookingForm.updateValueAndValidity();
	}



	onLCTeleCountryChange(event: any) {

		(<FormGroup>this.BookingForm.get('loose_customer')).get('phone_country').setValue(event.iso2);
		(<FormGroup>this.BookingForm.get('loose_customer')).get('phone_isd').setValue('+' + event.dialCode);
		console.log("in mobile", event.dialCode, event.iso2)
		this.BookingForm.updateValueAndValidity()
		this.validateLooseCustomerPhone();
	}
	handleLooseCustomerPhone(event) {
		console.log('handleLooseCustomerPhone->>', event, event.target.value)
		const loose_customer = this.BookingForm.get('loose_customer') as FormGroup
		this.BookingForm.patchValue({
			passenger_cell: event.target.value,
			passenger_cell_isd: loose_customer.get('phone_isd').value,
			passenger_cell_country: loose_customer.get('phone_country').value
		})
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

	validatePhoneGeneric(control: any, telInputObject: any) {
		if (telInputObject) {
			const value = control.value;
			if (!value) {
				if (control.errors) {
					const { invalidIntl, ...otherErrors } = control.errors;
					control.setErrors(Object.keys(otherErrors).length > 0 ? otherErrors : null);
				}
				return;
			}
			const isValid = telInputObject.isValidNumber();
			if (!isValid) {
				const errorCode = telInputObject.getValidationError();
				const errorMsg = ["Invalid phone number", "Invalid country code", "Invalid phone number", "Invalid phone number", "Invalid phone number"][errorCode] || "Invalid phone number";
				const currentErrors = control.errors || {};
				control.setErrors({ ...currentErrors, 'invalidIntl': errorMsg });
			} else {
				if (control.errors) {
					const { invalidIntl, ...otherErrors } = control.errors;
					control.setErrors(Object.keys(otherErrors).length > 0 ? otherErrors : null);
				}
			}
		}
	}

	validateLooseCustomerPhone() {
		setTimeout(() => {
			this.validatePhoneGeneric(this.BookingForm.get('loose_customer').get('phone'), this.PaxTelObject);
		}, 100);
	}

	LCTelInputObject(event: any) {
		this.LCTelObject = event;
	}

	LCTelInputObjectUSA(event: any) {
		event.setCountry('us');
	}

	PaxTelInputObject(event: any) {
		this.PaxTelObject = event;
	}

	LATelInputObject(event: any) {
		this.LATelObject = event;
	}

	DrvTelInputObject(event: any) {
		this.DrvTelObject = event;
	}
	// addLineBreak(){
	// 	console.log('add line break __>>' , this.BookingForm.get('booking_instructions').value)
	// 	// this.BookingForm.patchValue({
	// 	// 	booking_instructions: this.BookingForm.get('booking_instructions').value +'\n'
	// 	// })
	// }

	EmailDomainValidator(): ValidatorFn {
		return (control: AbstractControl): ValidationErrors | null => {
			let value = control.value;
			console.log(value)
			if (!value) {
				return null
			}
			value = value.split('@')[1]
			let domain = value?.substring(value.indexOf('.') + 1)
			console.log(domain)
			const domains = ['com', 'net', 'in', 'co', 'uk', 'br', 'us']
			if (domains.includes(domain)) {
				return null
			}
			else if (domain?.includes('.')) {
				console.log(domain)
				return domain.split('.').every(item => domains.includes(item)) ? null : { domain: true }
			}
			else {
				return { domain: true }
			}
		}
	}

	iOS() {
		return [
			'iPad Simulator',
			'iPhone Simulator',
			'iPod Simulator',
			'iPad',
			'iPhone',
			'iPod'
		].includes(navigator.platform)
			// iPad on iOS 13 detection
			|| (navigator.userAgent.includes("Mac") && "ontouchend" in document)
	}


	showLocationPointOnMap(address: any) {
		let isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
		console.log('isSafari', isSafari)
		if (address) {
			let googleDirectionUrl;
			let iosDirectionUrl;
			googleDirectionUrl = 'https://www.google.com/maps/dir/?api=1' + '&destination=' +
				encodeURIComponent(address) + '&travelmode=driving'
			iosDirectionUrl = 'http://maps.apple.com/?daddr=' +
				encodeURIComponent(address)
			if (this.iOS()) {
				setTimeout(() => {
					window.location.href = iosDirectionUrl;
				})
			}
			else {
				window.open(googleDirectionUrl, '_blank');
			}
		} else {
			throw new Error('Error: Location Points Not Specified Properly. ');
		}
	}

	textFormatterTransferType(text: any) {
		try {
			return text.replace(/[\\\_$]+/g, ' ') + '?'
		}
		catch {
			return text
		}
	}

	change(event: any, form_control: string) {
		console.log(event, form_control)
		event && this.SetFormValue(form_control, event.id);
	}
	FormatTime(time: string) {
		return moment(time, "HH:mm:ss").format("LT");
	}

	setValueByBookNow() {
		try {
			let QB: any = JSON.parse(localStorage.getItem('quotebot_form'))
			console.log('QB-->>>', QB)
			let selected_vehicle: any = JSON.parse(sessionStorage.getItem('selected_vehicle'))
			const matchedPickupAirport = this.resolveInternalAirportRecord({
				name: QB?.other_details?.pickup_airport_name,
				formatted_address: QB?.other_details?.pickup_airport_name
			}, QB?.pickup_airport_lat, QB?.pickup_airport_long);
			const matchedDropoffAirport = this.resolveInternalAirportRecord({
				name: QB?.other_details?.dropoff_airport_name,
				formatted_address: QB?.other_details?.dropoff_airport_name
			}, QB?.dropoff_airport_lat, QB?.dropoff_airport_long);
			const matchedReturnPickupAirport = this.resolveInternalAirportRecord({
				name: QB?.other_details?.return_pickup_airport_name,
				formatted_address: QB?.other_details?.return_pickup_airport_name
			}, QB?.return_pickup_airport_lat, QB?.return_pickup_airport_long);
			const matchedReturnDropoffAirport = this.resolveInternalAirportRecord({
				name: QB?.other_details?.return_dropoff_airport_name,
				formatted_address: QB?.other_details?.return_dropoff_airport_name
			}, QB?.return_dropoff_airport_lat, QB?.return_dropoff_airport_long);

			console.group('affiliate/create-new-booking QB airport normalization');
			console.log('pickup', { raw: QB?.pickup_airport, matched: matchedPickupAirport, lat: QB?.pickup_airport_lat, lng: QB?.pickup_airport_long, display: QB?.other_details?.pickup_airport_name });
			console.log('dropoff', { raw: QB?.dropoff_airport, matched: matchedDropoffAirport, lat: QB?.dropoff_airport_lat, lng: QB?.dropoff_airport_long, display: QB?.other_details?.dropoff_airport_name });
			console.log('return_pickup', { raw: QB?.return_pickup_airport, matched: matchedReturnPickupAirport, lat: QB?.return_pickup_airport_lat, lng: QB?.return_pickup_airport_long, display: QB?.other_details?.return_pickup_airport_name });
			console.log('return_dropoff', { raw: QB?.return_dropoff_airport, matched: matchedReturnDropoffAirport, lat: QB?.return_dropoff_airport_lat, lng: QB?.return_dropoff_airport_long, display: QB?.other_details?.return_dropoff_airport_name });
			console.groupEnd();
			this.affiliate_id = selected_vehicle?.affiliate_id
			this.SetFormValue('service_type', QB?.service_type)
			if (QB?.service_type == 'charter_tour') {
				this.SetFormValue('number_of_hours', QB?.booking_hour)
				this.number_of_hours = QB?.booking_hour
			}
			//set no of vehicles
			this.SetFormValue('number_of_vehicles', selected_vehicle?.number_of_vehicles)
			let transfer_type_value = QB?.pickup_type + '_to_' + QB?.dropoff_type
			let return_transfer_type_value = QB?.dropoff_type + '_to_' + QB?.pickup_type
			console.log('transfer_type_value00>>>', transfer_type_value)
			this.SetFormValue('transfer_type', transfer_type_value)
			this.service_type = QB?.service_type
			this.transfer_type = transfer_type_value
			this.return_transfer_type = return_transfer_type_value
			// this.SetFormValue('return_transfer_type', return_transfer_type_value)
			this.SetFormValue('total_passengers', QB?.no_of_luggage)
			this.SetFormValue('luggage_count', QB?.no_of_passenger)
			this.SetFormValue('affiliate_type', 'affiliate')
			this.SetFormValue('affiliate_id', this.affiliate_id)
			//vehicle id when chossing vehicle from Quote bot screen
			this.QB_vehicle_id = selected_vehicle?.id || null
			//pickup
			this.SetFormValue('pickup_date', moment(QB?.pickup_date).format('YYYY-MM-DD'))
			this.SetFormValue('pickup', QB?.pickup_address)
			this.SetFormValue('pickup_latitude', QB?.pickup_address_lat)
			this.SetFormValue('pickup_longitude', QB?.pickup_address_long)
			this.SetFormValue('pickup_airport', matchedPickupAirport?.id ?? QB?.pickup_airport)
			this.SetFormValue('pickup_airport_option', QB?.other_details?.pickup_airport_name || this.getAirportDisplayValue(matchedPickupAirport))
			this.SetFormValue('pickup_airport_latitude', QB?.pickup_airport_lat)
			this.SetFormValue('pickup_airport_longitude', QB?.pickup_airport_long)
			this.SetFormValue('dropoff', QB?.dropoff_address)
			this.SetFormValue('dropoff_latitude', QB?.dropoff_address_lat)
			this.SetFormValue('dropoff_longitude', QB?.dropoff_address_long)
			this.SetFormValue('dropoff_airport', matchedDropoffAirport?.id ?? QB?.dropoff_airport)
			this.SetFormValue('dropoff_airport_option', QB?.other_details?.dropoff_airport_name || this.getAirportDisplayValue(matchedDropoffAirport))
			this.SetFormValue('dropoff_airport_latitude', QB?.dropoff_airport_lat)
			this.SetFormValue('dropoff_airport_longitude', QB?.dropoff_airport_long)


			//return pickup
			this.SetFormValue('return_pickup_date', moment(QB?.return_pickup_date).format('YYYY-MM-DD'))
			this.SetFormValue('return_pickup', QB?.return_pickup_address ?? QB?.return_dropoff_address)
			this.SetFormValue('return_pickup_latitude', QB?.return_pickup_address_lat ?? QB?.return_dropoff_address_lat)
			this.SetFormValue('return_pickup_longitude', QB?.return_pickup_address_long ?? QB?.return_dropoff_address_long)
			this.SetFormValue('return_pickup_airport', matchedReturnPickupAirport?.id ?? QB?.return_pickup_airport)
			this.SetFormValue('return_pickup_airport_option', QB?.other_details?.return_pickup_airport_name || this.getAirportDisplayValue(matchedReturnPickupAirport))
			this.SetFormValue('return_pickup_airport_latitude', QB?.return_pickup_airport_lat)
			this.SetFormValue('return_pickup_airport_longitude', QB?.return_pickup_airport_long)

			//return dropOff
			this.SetFormValue('return_dropoff', QB?.return_dropoff_address)
			this.SetFormValue('return_dropoff_latitude', QB?.return_dropoff_address_lat)
			this.SetFormValue('return_dropoff_longitude', QB?.return_dropoff_address_long)
			this.SetFormValue('return_dropoff_airport', matchedReturnDropoffAirport?.id ?? QB?.return_dropoff_airport)
			this.SetFormValue('return_dropoff_airport_option', QB?.other_details?.return_dropoff_airport_name || this.getAirportDisplayValue(matchedReturnDropoffAirport))
			this.SetFormValue('return_dropoff_airport_latitude', QB?.return_dropoff_airport_lat)
			this.SetFormValue('return_dropoff_airport_longitude', QB?.return_dropoff_airport_long)
			this.SetFormValue('pickup_time', this.FormatTime(QB?.pickup_time))
			this.SetFormValue('return_pickup_time', this.FormatTime(QB?.return_pickup_time))
			this.SetFormValue('cruise_time', this.FormatTime(QB?.pickup_time))
			this.SetFormValue('return_cruise_time', this.FormatTime(QB?.return_pickup_time))

			//driver information from selected vehicle
			const driverPhone = selected_vehicle?.driverInformation?.phone;
			this.SetFormValue('driver_id', selected_vehicle?.driverInformation?.id)
			this.SetFormValue('driver_name', selected_vehicle?.driverInformation?.name)
			this.SetFormValue('driver_email', selected_vehicle?.driverInformation?.email)
			this.SetFormValue('driver_cell', typeof driverPhone === 'string' ? driverPhone.replace(/\+/g, '') : '')
			this.SetFormValue('driver_gender', selected_vehicle?.driverInformation?.gender)
			this.SetFormValue('vehicle_id', selected_vehicle?.id)
			this.driverImgUrl = selected_vehicle?.driverInformation?.imageUrl || "../../../../assets/images/driverImg.jpg"
			this.vehicleImgUrl = selected_vehicle?.vehicle_images?.[0] || this.vehicleImgUrl
			this.driver_info = selected_vehicle?.driverInformation ? { ...selected_vehicle.driverInformation } : {}
			this.driver_info['type'] = selected_vehicle?.name || ""
			this.driver_info['make'] = selected_vehicle?.vehicle_details?.make || ""
			this.driver_info['model'] = selected_vehicle?.vehicle_details?.model || ""
			this.driver_info['year'] = selected_vehicle?.vehicle_details?.year || ""
			if (QB?.pickup_type == 'airport') {
				let location = {
					latitude: QB?.pickup_airport_lat,
					longitude: QB?.pickup_airport_long
				}
				this.fillLocationPoints('pickup_airport', location)
			}
			console.log('affiliate/create-new-booking map prefill snapshot', {
				transfer_type: this.Form.transfer_type.value,
				pickup_airport_latitude: this.Form.pickup_airport_latitude.value,
				pickup_airport_longitude: this.Form.pickup_airport_longitude.value,
				dropoff_airport_latitude: this.Form.dropoff_airport_latitude.value,
				dropoff_airport_longitude: this.Form.dropoff_airport_longitude.value,
				pickup_latitude: this.Form.pickup_latitude.value,
				pickup_longitude: this.Form.pickup_longitude.value,
				dropoff_latitude: this.Form.dropoff_latitude.value,
				dropoff_longitude: this.Form.dropoff_longitude.value
			})
			// Pre-populate extra stops from quotebot form
				if (Array.isArray(QB?.extra_stops) && QB.extra_stops.length > 0) {
					QB.extra_stops.forEach((stop: any) => {
						if (stop?.address) {
							this.addExtraStop(false);
						const idx = this.ExtraStops.length - 1;
						// Use fillExtraStop so checkExtraStopInTown runs, sets rate,
						// and triggers buildBookingData() once the town check resolves.
						this.fillExtraStop(false, idx, {
							formatted_address: stop.address,
							display_address: stop.address,
							place_id: stop.place_id || ''
						}, {
							latitude: stop.latitude,
							longitude: stop.longitude
						});
						}
					});
				}

				if (QB?.service_type === 'round_trip' && Array.isArray(QB?.return_extra_stops) && QB.return_extra_stops.length > 0) {
					QB.return_extra_stops.forEach((stop: any) => {
						if (stop?.address) {
							this.addExtraStop(true);
							const idx = this.ReturnExtraStops.length - 1;
							this.fillExtraStop(true, idx, {
								formatted_address: stop.address,
								display_address: stop.address,
								place_id: stop.place_id || ''
							}, {
								latitude: stop.latitude,
								longitude: stop.longitude
							});
						}
					});
				}

				// Pre-populate amenities from quotebot form
				if (Array.isArray(QB?.amenities) && QB.amenities.length > 0) {
				QB.amenities.forEach((id: any) => {
					this.select(true, 'amenities', id);
				});
			}

			this.MapController()
			if (this.BookingForm.get('service_type')?.value === 'round_trip') {
				this.MapController(true)
			}
		} catch (error) {
			console.log('error--->>>', error)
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
