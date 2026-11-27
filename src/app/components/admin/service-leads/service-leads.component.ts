import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { AdminService } from '../../../services/admin.service';
import { UploadService } from 'src/app/services/upload.service';
import { NgxSpinnerService } from "ngx-spinner";
declare var $: any;

@Component({
	selector: 'app-service-leads',
	templateUrl: './service-leads.component.html',
	styleUrls: ['./service-leads.component.scss']
})
export class ServiceLeadsComponent implements OnInit {

	public leadsRes: any;
	public leads: any = [];
	public isLoading: boolean = false;

	public lastPage: number;
	public totalPage: number;
	public currentPage: any;
	public total: number;
	public path: string;
	public firstPageUrl: string;
	public lastPageUrl: string;
	public prevPageUrl: string;
	public nextPageUrl: string;

	// communication modal
	@ViewChild('fileInput') fileInput: ElementRef;
	public messageType: 'email' | 'sms' = 'email';
	public selectedLead: any = null;
	public messageText: string = '';
	public messageError: string = '';
	public uploadedFiles: File[] = [];
	public successMessage: string = '';
	quillModules = {
		toolbar: [
			['bold', 'italic', 'underline', 'strike'],
			[{ 'list': 'ordered' }, { 'list': 'bullet' }],
			[{ 'color': [] }, { 'background': [] }],
			['link'],
			['clean']
		]
	};

	constructor(
		private adminService: AdminService,
		private uploadService: UploadService,
		private spinner: NgxSpinnerService) { }

	ngOnInit(): void {
		this.loadLeads();
	}

	loadLeads(pageUrl = null) {
		this.isLoading = true;
		this.spinner.show();
		if (pageUrl) {
			document.getElementById('leads_table')?.scrollIntoView({ behavior: 'smooth' });
		}
		this.adminService.serviceLeads(pageUrl).then(result => {
			this.leadsRes = result;
			this.leads = this.leadsRes?.data?.data || [];
			this.lastPage = this.leadsRes?.data?.last_page;
			this.totalPage = this.leadsRes?.data?.last_page;
			this.currentPage = this.leadsRes?.data?.current_page;
			this.total = this.leadsRes?.data?.total;
			this.path = this.leadsRes?.data?.path;
			this.firstPageUrl = this.leadsRes?.data?.first_page_url;
			this.lastPageUrl = this.leadsRes?.data?.last_page_url;
			this.prevPageUrl = this.leadsRes?.data?.prev_page_url;
			this.nextPageUrl = this.leadsRes?.data?.next_page_url;
			this.isLoading = false;
			this.spinner.hide();
		})
			.catch(err => {
				this.isLoading = false;
				this.spinner.hide();
			});
	}

	//for pagination
	counter() {
		var startFrom;
		var endTo;

		if (this.currentPage < 5) {
			startFrom = 0;
			endTo = this.totalPage;
		}
		else if (this.currentPage < this.totalPage) {
			endTo = this.currentPage + 1;
			startFrom = endTo - 5;
		}
		else {
			endTo = this.totalPage;
			startFrom = endTo - 5;
		}

		var udpArr = new Array();
		for (var i = startFrom; i < endTo; i++) {
			udpArr.push(i + 1);
		}
		return udpArr;
	}

	openMessageModal(type: 'email' | 'sms', lead: any) {
		this.resetMessageModal();
		this.messageType = type;
		this.selectedLead = lead;
		$('#leadMessageModal').modal('show');
	}

	closeMessageModal() {
		this.resetMessageModal();
		$('#leadMessageModal').modal('hide');
	}

	resetMessageModal() {
		this.messageText = '';
		this.messageError = '';
		this.uploadedFiles = [];
		if (this.fileInput) {
			this.fileInput.nativeElement.value = '';
		}
	}

	onFilesSelected(event: any) {
		this.uploadedFiles = Array.from(event.target.files || []);
	}

	// uses the same notification API as loose affiliate accounts
	async sendMessage() {
		if (!this.messageText?.trim()) {
			this.messageError = 'Please enter a message.';
			return;
		}
		const type = this.messageType;
		const lead = this.selectedLead;
		const message = this.messageText;
		const files = this.uploadedFiles;

		this.spinner.show();
		$('#leadMessageModal').modal('hide');
		try {
			const fileData = [];
			for (const file of files) {
				const uploaded = await this.uploadService.uploadFile(file);
				fileData.push({ fileUrl: uploaded.Location, fileType: file.type });
			}

			const body: any = {
				text_message: message,
				account_type: 'loose_affiliate',
				fileData: fileData
			};
			if (type == 'email') {
				body.email_address = lead?.email;
			} else {
				body.phone_number = lead?.phone;
			}

			this.adminService.sendNotificationAllAccounts(type, lead?.id, body).subscribe((response: any) => {
				this.spinner.hide();
				this.showSuccess(response?.message || 'Sent successfully');
			}, () => this.spinner.hide());
		} catch (err) {
			this.spinner.hide();
		}
		this.resetMessageModal();
	}

	showSuccess(message: string) {
		this.successMessage = message;
		$('#leadSuccessModal').modal('show');
		setTimeout(() => $('#leadSuccessModal').modal('hide'), 2000);
	}
}
