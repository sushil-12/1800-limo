import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';

interface RegisterStep {
	/** Form group key inside `registerForm`. */
	key: string;
	title: string;
	/** Short name shown in the stepper. */
	subtitle: string;
	/** Line shown under the section heading. */
	description: string;
	/** Font Awesome icon class. */
	icon: string;
}

interface VehicleTypeOption {
	label: string;
	icon: string;
}

/**
 * Public "Register with us" page (/registerwithus).
 * Multi-step driver registration form. UI only for now: submission is not wired to an API.
 */
@Component({
	selector: 'app-register-with-us',
	templateUrl: './register-with-us.component.html',
	styleUrls: ['./register-with-us.component.scss']
})
export class RegisterWithUsComponent implements OnInit {

	readonly steps: RegisterStep[] = [
		{ key: 'driverInfo', title: 'Step 1', subtitle: 'Driver Information', icon: 'fa-solid fa-user', description: 'Your contact information' },
		{ key: 'serviceLocation', title: 'Step 2', subtitle: 'Service Location', icon: 'fa-solid fa-location-dot', description: 'Where you provide transportation service' },
		{ key: 'vehicleInfo', title: 'Step 3', subtitle: 'Vehicle Information', icon: 'fa-solid fa-car', description: 'Tell us about the vehicle you operate' },
		{ key: 'rates', title: 'Step 4', subtitle: 'Your Rates', icon: 'fa-solid fa-dollar-sign', description: 'Enter your standard minimum rates in USD' },
		{ key: 'submission', title: 'Step 5', subtitle: 'Submission', icon: 'fa-solid fa-paper-plane', description: 'Review your details and submit your registration' },
	];

	readonly vehicleTypes: VehicleTypeOption[] = [
		{ label: 'Sedan', icon: 'fa-solid fa-car-side' },
		{ label: 'SUV', icon: 'fa-solid fa-truck-pickup' },
		{ label: 'Sprinter Van', icon: 'fa-solid fa-van-shuttle' },
		{ label: 'Stretch Limousine', icon: 'fa-solid fa-car' },
		{ label: 'Executive Vehicle', icon: 'fa-solid fa-briefcase' },
		{ label: 'Party Bus', icon: 'fa-solid fa-bus' },
		{ label: 'Other', icon: 'fa-solid fa-ellipsis' },
	];

	readonly maxYear = new Date().getFullYear() + 1;

	registerForm: FormGroup;
	currentStep = 0;
	/** Steps whose Next button was pressed with a valid form. */
	completedSteps = new Set<number>();
	/** Steps where Next was attempted, so their errors are shown. */
	attemptedSteps = new Set<number>();
	submitted = false;

	constructor(private fb: FormBuilder) { }

	ngOnInit() {
		this.registerForm = this.fb.group({
			driverInfo: this.fb.group({
				fullName: ['', [Validators.required, Validators.maxLength(100)]],
				companyName: ['', Validators.maxLength(100)],
				cellPhone: ['', [Validators.required, Validators.pattern(/^\+?[\d\s().-]{10,20}$/)]],
				dispatchEmail: ['', [Validators.required, Validators.email]],
			}),
			serviceLocation: this.fb.group({
				city: ['', Validators.required],
				state: ['', Validators.required],
				zipCode: ['', Validators.pattern(/^\d{5}(-\d{4})?$/)],
				additionalCities: [''],
			}),
			vehicleInfo: this.fb.group({
				vehicleType: ['', Validators.required],
				make: ['', Validators.required],
				model: ['', Validators.required],
				year: ['', [Validators.required, Validators.pattern(/^\d{4}$/), Validators.min(1980), Validators.max(this.maxYear)]],
				exteriorColor: [''],
				seatingCapacity: ['', [Validators.required, Validators.pattern(/^\d+$/), Validators.min(1)]],
				luggageCapacity: ['', [Validators.required, Validators.pattern(/^\d+$/), Validators.min(0)]],
			}),
			rates: this.fb.group({
				minimumTripRate: ['', [Validators.required, Validators.min(0)]],
				hourlyRate: ['', [Validators.required, Validators.min(0)]],
				mileageRate: ['', [Validators.required, Validators.min(0)]],
			}),
			submission: this.fb.group({
				confirm: [false, Validators.requiredTrue],
			}),
		});
	}

	get currentStepInfo(): RegisterStep {
		return this.steps[this.currentStep];
	}

	/** Width of the progress bar under the stepper, in percent. */
	get progress(): number {
		return Math.round((this.currentStep / (this.steps.length - 1)) * 100);
	}

	get isLastStep(): boolean {
		return this.currentStep === this.steps.length - 1;
	}

	stepGroup(index: number): FormGroup {
		return this.registerForm.get(this.steps[index].key) as FormGroup;
	}

	/** Same class names as the admin affiliate stepper: md-step + completed/error + active. */
	stepClass(index: number): string {
		return `md-step ${this.stepState(index)}${this.currentStep === index ? ' active' : ''}`;
	}

	stepState(index: number): 'completed' | 'error' | 'uncompleted' {
		let state: 'completed' | 'error' | 'uncompleted' = 'uncompleted';
		if (this.completedSteps.has(index) && this.stepGroup(index).valid) {
			state = 'completed';
		} else if (this.attemptedSteps.has(index) && this.stepGroup(index).invalid) {
			state = 'error';
		}
		return state;
	}

	/** Show a field's error once it was touched or the user tried to leave its step. */
	showError(path: string): boolean {
		const control = this.registerForm.get(path);
		if (!control || control.valid) {
			return false;
		}
		const stepKey = path.split('.')[0];
		const stepIndex = this.steps.findIndex(s => s.key === stepKey);
		return control.touched || this.attemptedSteps.has(stepIndex);
	}

	hasError(path: string, error: string): boolean {
		return !!this.registerForm.get(path)?.hasError(error);
	}

	next() {
		this.attemptedSteps.add(this.currentStep);
		const group = this.stepGroup(this.currentStep);
		if (group.invalid) {
			group.markAllAsTouched();
			return;
		}
		this.completedSteps.add(this.currentStep);
		if (!this.isLastStep) {
			this.goTo(this.currentStep + 1);
		}
	}

	previous() {
		if (this.currentStep > 0) {
			this.goTo(this.currentStep - 1);
		}
	}

	/** Stepper click: going back is always allowed, going forward only past completed steps. */
	stepClicked(index: number) {
		if (index <= this.currentStep) {
			this.goTo(index);
			return;
		}
		for (let i = 0; i < index; i++) {
			if (!this.completedSteps.has(i) || this.stepGroup(i).invalid) {
				this.attemptedSteps.add(i);
				this.stepGroup(i).markAllAsTouched();
				this.goTo(i);
				return;
			}
		}
		this.goTo(index);
	}

	submit() {
		this.next();
		if (this.registerForm.invalid) {
			const firstInvalid = this.steps.findIndex((_, i) => this.stepGroup(i).invalid);
			if (firstInvalid > -1) {
				this.stepClicked(firstInvalid);
			}
			return;
		}
		// TODO: send to API. For now just show the success state.
		console.log('[register-with-us] payload', this.buildPayload());
		this.submitted = true;
		window.scrollTo({ top: 0, behavior: 'smooth' });
	}

	resetForm() {
		this.registerForm.reset({ submission: { confirm: false } });
		this.completedSteps.clear();
		this.attemptedSteps.clear();
		this.currentStep = 0;
		this.submitted = false;
	}

	private goTo(index: number) {
		this.currentStep = index;
		window.scrollTo({ top: 0, behavior: 'smooth' });
	}

	private buildPayload() {
		const value = this.registerForm.value;
		return {
			...value.driverInfo,
			...value.serviceLocation,
			...value.vehicleInfo,
			...value.rates,
		};
	}
}
