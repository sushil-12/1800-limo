import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import {
	AFFILIATE_TYPE_OPTIONS,
	AffiliateTypeChoice,
	affiliateTypeOption,
	getStoredAffiliateType,
	storeAffiliateType,
} from '../../../utils/affiliate-type-choice';

/** One-time question for a new affiliate, between the OTP page and step 0. */
@Component({
	selector: 'app-affiliate-type',
	templateUrl: './affiliate-type.component.html',
	styleUrls: ['./affiliate-type.component.scss']
})
export class AffiliateTypeComponent implements OnInit {
	readonly options = AFFILIATE_TYPE_OPTIONS;
	selected: AffiliateTypeChoice | null = null;

	constructor(private router: Router, private authService: AuthService) { }

	ngOnInit(): void {
		// Preselect an earlier answer, or the type already on the account.
		const accountType = this.authService.currentUserValue?.affiliate_type;
		this.selected = getStoredAffiliateType()
			|| (affiliateTypeOption(accountType) ? accountType as AffiliateTypeChoice : null);
	}

	select(value: AffiliateTypeChoice) {
		this.selected = value;
	}

	continue() {
		if (!this.selected) {
			return;
		}
		storeAffiliateType(this.selected);
		this.router.navigate(['/affiliate/step0']);
	}
}
