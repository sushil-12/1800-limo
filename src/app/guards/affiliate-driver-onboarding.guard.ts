import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { driverLandingUrl, driverOnboardingStep } from '../utils/affiliate-driver';

/** Keeps a driver who is still onboarding on the steps they have reached. */
export const affiliateDriverOnboardingGuard: CanActivateChildFn = (_route, state) => {
	const step = driverOnboardingStep();
	const path = state.url.split(/[?#]/)[0];
	const isAccount = path === '/affiliate_driver/account-settings';
	const isVehicle = path.startsWith('/affiliate_driver/vehicle-settings');

	if (!step || isAccount || (step === 'vehicle' && isVehicle)) {
		return true;
	}
	return inject(Router).parseUrl(driverLandingUrl());
};
