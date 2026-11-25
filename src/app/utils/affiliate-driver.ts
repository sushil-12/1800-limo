/**
 * The vehicle and driver screens are shared by affiliates (/affiliate/...) and
 * company drivers (/affiliate_driver/...).
 */
export function isAffiliateDriver(): boolean {
	return storedUser()?.roleName === 'affiliate_driver';
}

/** Base URL of the vehicle settings screens for the logged in user. */
export function vehicleSettingsUrl(): string {
	return isAffiliateDriver() ? '/affiliate_driver/vehicle-settings' : '/affiliate/step5';
}

/**
 * Invited driver onboarding: account settings -> vehicle settings/rates -> bookings.
 * 'account' comes from the API (onboarding_status); 'vehicle' is kept on the stored
 * user after the profile is saved, until the first rates are saved or the next login.
 */
export function driverOnboardingStep(user: any = storedUser()): 'account' | 'vehicle' | null {
	if (user?.roleName !== 'affiliate_driver') {
		return null;
	}
	if (user.onboarding_status === 'profile_pending') {
		return 'account';
	}
	return user.onboarding_step === 'vehicle' ? 'vehicle' : null;
}

/** Where a driver goes after login. */
export function driverLandingUrl(): string {
	switch (driverOnboardingStep()) {
		case 'account': return '/affiliate_driver/account-settings';
		case 'vehicle': return '/affiliate_driver/vehicle-settings';
		default: return '/affiliate_driver/my-bookings';
	}
}

function storedUser(): any {
	try {
		return JSON.parse(localStorage.getItem('currentUser'));
	} catch {
		return null;
	}
}
