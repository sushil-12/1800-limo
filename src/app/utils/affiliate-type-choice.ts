/**
 * "What kind of affiliate are you?" — asked once after a new affiliate verifies
 * their OTP. The choice is kept in localStorage until step 1 saves it to the
 * account (step 1 preselects its business-type cards from it).
 */

export type AffiliateTypeChoice = 'fleet_operator' | 'taxi_operator' | 'black_limo_operator' | 'gig_operator';

export interface AffiliateTypeOption {
	value: AffiliateTypeChoice;
	title: string;
	description: string;
	icon: string;
}

export const AFFILIATE_TYPE_STORAGE_KEY = 'selected_affiliate_type';

export const AFFILIATE_TYPE_OPTIONS: AffiliateTypeOption[] = [
	{
		value: 'black_limo_operator',
		title: 'Black car',
		description: 'Licensed sedan, SUV or limo chauffeur (TLC / for-hire).',
		icon: 'bi-car-front',
	},
	{
		value: 'fleet_operator',
		title: 'Fleet/Driver',
		description: 'You own 2+ vehicles that are insured and permitted, with drivers.',
		icon: 'bi-car-front-fill',
	},
	{
		value: 'gig_operator',
		title: 'Gig operator',
		description: 'You drive on apps like Uber or Lyft and want extra jobs.',
		icon: 'bi-phone',
	},
	{
		value: 'taxi_operator',
		title: 'Taxi/NEMT',
		description: 'Licensed yellow/green cab or taxi company.',
		icon: 'bi-taxi-front-fill',
	}
];

export function getStoredAffiliateType(): AffiliateTypeChoice | null {
	const value = localStorage.getItem(AFFILIATE_TYPE_STORAGE_KEY);
	return AFFILIATE_TYPE_OPTIONS.some(option => option.value === value) ? value as AffiliateTypeChoice : null;
}

export function storeAffiliateType(value: AffiliateTypeChoice): void {
	localStorage.setItem(AFFILIATE_TYPE_STORAGE_KEY, value);
}

export function affiliateTypeOption(value: string | null | undefined): AffiliateTypeOption | undefined {
	return AFFILIATE_TYPE_OPTIONS.find(option => option.value === value);
}
