import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HomeAffiliateMapComponent } from './home-affiliate-map.component';

/** Shared so both the homepage (AppModule) and the admin "See All Affiliates On Map" page can use it. */
@NgModule({
	declarations: [HomeAffiliateMapComponent],
	imports: [CommonModule],
	exports: [HomeAffiliateMapComponent],
})
export class HomeAffiliateMapModule { }
