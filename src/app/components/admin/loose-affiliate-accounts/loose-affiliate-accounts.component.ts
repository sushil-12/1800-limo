import { Component, ElementRef, OnInit, ViewChild, isDevMode } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { ThemePalette } from '@angular/material/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AdminService } from 'src/app/services/admin.service';
import { UploadService } from 'src/app/services/upload.service';
import { ErrorDialogService } from 'src/app/services/error-dialog/errordialog.service';
declare var $: any;
import Quill from 'quill';

@Component({
  selector: 'app-loose-affiliate-accounts',
  templateUrl: './loose-affiliate-accounts.component.html',
  styleUrls: ['./loose-affiliate-accounts.component.scss'],
})
export class LooseAffiliateAccountsComponent implements OnInit {
  @ViewChild('fileInput') fileInput!: ElementRef;
  @ViewChild('fileInput1') fileInput1!: ElementRef;
  dialogMessageCtrl = new FormControl('');
  color: ThemePalette = 'accent';
  checked = false;
  disabled = false;

  public paramResponse: any;
  public LooseAffiliateAccRes: any;
  public LooseAffiliateAcc: any;

  public firstPage: Number;
  public lastPage: Number;
  public totalPage: Number;
  public currentPage: any;
  public from: Number;
  public to: Number;
  public path: string;
  public firstPageUrl: string;
  public lastPageUrl: string;
  public prevPageUrl: string;
  public nextPageUrl: string;
  searchText: any;
  looseAffiliateAccountCount: any;
  loginAsUserResponse: any;
  alertMessage: string = '';
  looseAffId: any;
  sendEmailForm: FormGroup;
  show: boolean;
  allSelected = false;
  emails = new FormControl('');
  phone_numbers = new FormControl();
  audit_Trail: any = [];
  public sendMessageForm: FormGroup;
  fileUrl: any;
  fileName: any;
  fileType: any;
  uploadedFile: any;
  successMessage: any;

  @ViewChild('messageEditor') messageEditor: any;
   private quillMessageInstance: Quill;


  quillModules = {
    toolbar: [
      ['bold', 'italic', 'underline', 'strike'],
      [{ 'list': 'ordered' }, { 'list': 'bullet' }],
      [{ 'color': [] }, { 'background': [] }],
      ['link'],
      ['clean']
    ]
  };

  selectedIds: Set<number> = new Set();


  constructor(
    private adminService: AdminService,
    private uploadService: UploadService,
    private router: Router,
    private errorDialog: ErrorDialogService,
    private $form: FormBuilder,
    private $routeurl: ActivatedRoute,
    private spinner: NgxSpinnerService) { }

  ngOnInit(): void {
    this.searchText = localStorage.getItem('looseAffiliateSearch') ? (localStorage.getItem('looseAffiliateSearch') || '') : ''
    this.sendMessageForm = this.$form.group({
      file: [null]
    })
    this.loadSubLooseAffiliateAcc();//load LooseAffiliateAcc
    this.buildSendEmailForm();
  }
  
  onMessageEditorCreated(quill: Quill) {
    this.quillMessageInstance = quill;
    
    const selectAllText = () => {
      setTimeout(() => {
        const textLength = quill.getText().trim().length;
        if (textLength > 0) {
          quill.setSelection(0, quill.getLength());
        }
      }, 10);
    };
    
    quill.root.addEventListener('focus', selectAllText);
  }

  // Email uses the quill editor (HTML); SMS uses a plain textarea
  getDialogMessage(type: 'email' | 'sms'): string {
    return this.dialogMessageCtrl.value || '';
  }

  toggleSelect(id: number) {
    if (this.selectedIds.has(id)) {
      this.selectedIds.delete(id);
    } else {
      this.selectedIds.add(id);
    }
  }

  toggleSelectAll(event: Event) {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.LooseAffiliateAcc?.forEach(item => this.selectedIds.add(item.id));
    } else {
      this.selectedIds.clear();
    }
  }

  isSelected(id: number): boolean {
    return this.selectedIds.has(id);
  }

  isAllSelected(): boolean {
    return this.LooseAffiliateAcc?.length > 0 &&
      this.LooseAffiliateAcc.every(item => this.selectedIds.has(item.id));
  }

  adjustTextareaHeight(textarea: HTMLTextAreaElement) {
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 'px';
  }

  timer: any
  handleSearchKeyword(text: any) {
    console.log('on change search text-->>', text)
    this.searchText = text || ''
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      localStorage.setItem('looseAffiliateSearch', this.searchText || '')
      // this.loadSubLooseAffiliateAcc()
    }, 700)
  }


  scroll(id) {
    // let el = document.getElementById(id);
    // let elementRect = el.getBoundingClientRect();
    // let absoluteElementTop = elementRect.top + window.pageYOffset;
    // let topElement = absoluteElementTop - 200;

    // console.log(`scrolling to ${id}`, el , absoluteElementTop ,window.innerHeight);
    // window.scrollTo({
    // 	top: topElement,
    // 	behavior: 'smooth'
    // });

    let el = document.getElementById(id);
    console.log(`scrolling to ${id}`, el);
    el.scrollIntoView({ behavior: 'smooth' });
  }

  loadSubLooseAffiliateAcc(pageUrl = null) {
    /** spinner starts on init */
    if (pageUrl) {
      console.log("pageurl", pageUrl)
      this.scroll('loose_affiliae_table')
    }
    this.spinner.show();

    localStorage.setItem('looseAffiliateSearch', this.searchText || '');

    var keyword = this.searchText?.replace(/&/g, '%26')

    // Load Our LooseAffiliateAcc using API
    this.adminService.getLooseAffiliaeAccounts(pageUrl, keyword).then(result => {
      this.LooseAffiliateAccRes = result;
      this.LooseAffiliateAcc = this.LooseAffiliateAccRes?.data?.loose_affiliates?.data;
      console.log('loose aff acc--->', this.LooseAffiliateAcc)
      this.firstPage = 1;
      this.looseAffiliateAccountCount = this.LooseAffiliateAccRes?.data?.count
      this.lastPage = this.LooseAffiliateAccRes?.data?.loose_affiliates?.last_page;
      this.totalPage = this.LooseAffiliateAccRes?.data?.loose_affiliates?.last_page;
      this.currentPage = this.LooseAffiliateAccRes?.data?.loose_affiliates?.current_page;
      this.from = this.LooseAffiliateAccRes?.data?.loose_affiliates?.from;
      this.to = this.LooseAffiliateAccRes?.data?.loose_affiliates?.to;
      this.path = this.LooseAffiliateAccRes?.data?.loose_affiliates?.path;
      this.firstPageUrl = this.LooseAffiliateAccRes?.data?.loose_affiliates?.first_page_url;
      this.lastPageUrl = this.LooseAffiliateAccRes?.data?.loose_affiliates?.last_page_url;
      this.prevPageUrl = this.LooseAffiliateAccRes?.data?.loose_affiliates?.prev_page_url;
      this.nextPageUrl = this.LooseAffiliateAccRes?.data?.loose_affiliates?.next_page_url;
      const emails = [];
      let withEmail = 0;
      let withoutEmail = 0;

      this.LooseAffiliateAcc?.forEach(item => {
        if (item?.email) {
          emails.push(item.email);
          withEmail++;
        } else {
          withoutEmail++;
        }
      });

      console.log('Emails:', emails);
      console.log('With Email:', withEmail);
      console.log('Without Email:', withoutEmail);
      // sessionStorage.setItem('LooseAffiliateAcc',JSON.stringify(this.LooseAffiliateAcc));
      this.spinner.hide();//hide spinner
    })
      .catch(err => {
        this.spinner.hide();//hide spinner
      });
  }

  get Form() {
    return this.sendEmailForm.controls;
  }

  getSelectedAccounts() {
    return this.LooseAffiliateAcc?.filter(item => this.selectedIds.has(item.id)) ?? [];
  }


  //build email modal
  buildSendEmailForm() {
    this.sendEmailForm = this.$form.group({
      subject: ['', Validators.required],
      text_message: ['', Validators.required]
    });

    // Add validator for emails FormControl
    this.emails.setValidators(Validators.required);

    const selected = this.getSelectedAccounts();
    // Only pre-select accounts that actually have an email
    this.emails.setValue(
      selected.filter(o => !!o.email).map(o => this.stringifyOption(o))
    );
    this.phone_numbers.setValue(
      selected.map(o => this.stringifyOptionNumber(o))
    );
  }

  //close email modal
  closeModal() {
    this.fileInput.nativeElement.value = '';
    this.fileInput1.nativeElement.value = '';
    this.dialogMessageCtrl.reset('');
    this.uploadedFile = null
    this.fileUrl = null
    this.fileType = null
    this.sendEmailForm.patchValue({
      subject: "",
      text_message: ''
    })
    this.emails.setValue('')
    this.phone_numbers.setValue('')

    this.show = false
    $("#sendEmailModal").modal("hide");
    $("#sendsmsModal").modal("hide");
  }

  selectAll() {
    const selected = this.getSelectedAccounts();
    if (this.allSelected) {
      this.emails.patchValue('');
    } else {
      this.emails.setValue(selected.map(option => this.stringifyOption(option)));
    }
    this.allSelected = !this.allSelected;
  }

  stringifyOption(option: any): string {
    return JSON.stringify({ id: option.id, email: option.email });
  }

  /** Select Emails dropdown label: the account's name, or its email when it has no name. */
  emailOptionLabel(option: any): string {
    const name = [option?.name].filter(Boolean).join(' ').trim();
    return name || option?.email || '';
  }


  selectAllNumbers() {
    if (this.allSelected) {
      this.phone_numbers.patchValue('');
    } else {
      const allValues = this.LooseAffiliateAcc.map(option => this.stringifyOptionNumber(option));
      this.phone_numbers.setValue(allValues);
    }
    this.allSelected = !this.allSelected;
  }

  stringifyOptionNumber(option: any): string {
    return JSON.stringify({ id: option.id, phoneNumber: (option?.phone_isd + option?.phone) });
  }


  sendEmailSms() {
    this.spinner.show()
    let body = {
      message: this.sendEmailForm.get('text_message')?.value,
      recipents: this.phone_numbers.value,
      account_type: 'loose_affiliate',
    }
    console.log("in sms", body)

    this.adminService.sendSmsAffiliate(body).subscribe((response: any) => {
      $('#successModal').modal('show')
      this.successMessage = response?.message
      setTimeout(() => {
        $('#successModal').modal('hide')
      }, 2000)
      this.spinner.hide()
      console.log("response-------->", response)
    })

    this.show = false
    this.sendEmailForm.patchValue({
      text_message: ''
    })
    this.phone_numbers.setValue('');

    $("#sendsmsModal").modal("hide");
    this.selectedIds.clear();

  }

  getSelectedAccountsMissingEmail(): any[] {
    return this.getSelectedAccounts().filter(item => !item?.email);
  }

  /** Ticked rows with no phone number — listed as a warning in the Send Sms dialog; they are skipped. */
  getSelectedAccountsMissingPhone(): any[] {
    return this.getSelectedAccounts().filter(a => !a?.phone);
  }

  /** How a ticked account is named in the "No email / phone number found for" warnings. */
  accountLabel(a: any): string {
    const name = [a?.name].filter(Boolean).join(' ').trim();
    return name || a?.email || (a?.phone ? (a?.phone_isd || '') + a?.phone : '') || 'Unnamed account';
  }


  //submit email modal
  async sendEmail() {
    this.sendEmailForm.markAllAsTouched();
    this.emails.markAsTouched();

    // Guard: stop if invalid
    const allSelectedHaveNoEmail =
      this.getSelectedAccounts().length > 0 &&
      this.getSelectedAccountsMissingEmail().length === this.getSelectedAccounts().length;

    if (this.sendEmailForm.invalid || !this.emails.value?.length || allSelectedHaveNoEmail) {
      return;
    }

    this.spinner.show()
    let fileData = []
    if (this.uploadedFile) {
      for (let file of this.uploadedFile) {
        let dataS = await this.uploadService.uploadFile(file);
        fileData.push({
          fileUrl: dataS.Location,
          fileType: file.type
        });
      }
    }
    console.log("fileData", fileData)
    let body = {
      subject: this.sendEmailForm.get('subject').value,
      message: this.sendEmailForm.get('text_message').value,
      recipents: this.emails.value,
      account_type: 'loose_affiliate',
      fileData: fileData
    }
    console.log("body-------->", body)
    this.adminService.sendEmailAffiliate(body).subscribe((response: any) => {
      $('#successModal').modal('show')
      this.successMessage = response?.message
      setTimeout(() => {
        $('#successModal').modal('hide')
      }, 2000)
      this.spinner.hide()
      console.log("response-------->", response)
      this.selectedIds.clear();
    })

    this.show = false
    this.sendEmailForm.patchValue({
      subject: "",
      text_message: ''
    })
    this.emails.setValue('');

    // Clear file input after success
    this.uploadedFile = null;
    this.fileUrl = null;
    this.fileType = null;
    if (this.fileInput) {
      this.fileInput.nativeElement.value = ''; // Reset file input
    }

    $("#sendEmailModal").modal("hide");
  }


  counter() {
    var currentPage;
    var startFrom;
    var endTo;

    if (this.currentPage as number < 5) {
      startFrom = 0;
      endTo = this.totalPage;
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

  auditTrail(id: any) {
    console.log("In function audit trail", id);
    this.spinner.show();
    this.adminService
      .communicationLogs(id, 'loose_affiliate')
      .pipe(
        catchError((err) => {
          return throwError(err);
        })
      )
      .subscribe((response: any) => {
        this.spinner.hide();
        console.log("audit trail --->>>>>>>>", response);
        this.audit_Trail = response?.data?.logs;
        // $("#AuditTrailModal").modal("hide");
      });
  }

  viewEmailContent(id: any) {
    console.log("In function view email content", id);
    const url = isDevMode() ? `https://1800limoapi.infodevbox.com/log-content/${id}` : `https://api.1800limo.com/log-content/${id}`;
    window.open(url, '_blank');
  }

  highlighText(args: string) {
    if (!this.searchText) { return args; }
    if (args) {
      args = args.toString()
      const escapedSearchText = this.searchText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      var re = new RegExp(escapedSearchText, 'gi'); //'gi' for case insensitive and can use 'g' if you want the search to be case sensitive.
      return args.replace(re, '<mark class="font-weight-bold">$&</mark>');
    }
  }

  addLooseAffiliateClick() {
    this.router.navigate(['/admin/add-loose-affiliate-account']);
  }

  editLooseAffClick(looseAffId) {
    this.router.navigate(['/admin/edit-loose-affiliate-account'], { queryParams: { looseAffId: looseAffId } });
  }

  enableDisableClicked(id: any) {
    this.alertMessage = 'Are you sure you want to delete this account?'
    this.looseAffId = id
  }

  delete() {
    $('#deleteConfirmationModal').modal('hide');
    this.adminService.deleteLooseAffAccount(this.looseAffId)
      .pipe(
        catchError(err => {
          // this.stateManagementService.setprogressBar(false);
          return throwError(err);
        })
      ).subscribe(result => {
        this.loadSubLooseAffiliateAcc()
        // this.stateManagementService.setprogressBar(false);
      });
  }


  messagetype: Record<string, any>
  async sendMessage(type: 'email' | 'sms', travelPlanner: any, message: string = null) {
    console.log('Request to send a Message to travel advisor id: ', type, travelPlanner, message)
    let fileData = [];
    this.messagetype = { type, travelPlanner }
    $('#messageModal').modal('show')
    $('#messageModal').find('.modal-header').find('h4').text('Contact to User via ' + type.toUpperCase())
    $('#messageModal').find('.modal-body').find('p#affiliate-details').html(`User Name: ${travelPlanner['name']}<br/>User Email: ${travelPlanner['email']}`)
    if (message != null) {
      this.spinner.show()
      if (this.uploadedFile) {
        for (let file of this.uploadedFile) {
          let dataS = await this.uploadService.uploadFile(file);
          fileData.push({
            fileUrl: dataS.Location,
            fileType: file.type
          });
        }
      }
      console.log("fileData", fileData)
      let body = {
        text_message: message,
        account_type: 'loose_affiliate',
        fileData: fileData
      }
      if (type == 'email') {
        body['email_address'] = travelPlanner?.email
      }
      else {
        body['phone_number'] = travelPlanner?.phone_isd + travelPlanner?.phone
      }

      console.log("bodyy in send message", body)

      this.adminService.sendNotificationAllAccounts(type, travelPlanner?.id, body).subscribe((response: any) => {
        this.spinner.hide()
        $('#successModal').modal('show')
        this.successMessage = response?.message
        setTimeout(() => {
          $('#successModal').modal('hide')
        }, 2000)
        console.log("response-------->", response)
      })

      // Clear file input after success
      this.uploadedFile = null;
      this.fileUrl = null;
      this.fileType = null;
      if (this.fileInput1) {
        this.fileInput1.nativeElement.value = ''; // Reset file input
      }
      this.dialogMessageCtrl.reset(''); // Reset message editor

      $("#messageModal").modal("hide");

    }
  }

  myUploader(event) {
    // this.loader = true;

    this.uploadedFile = Array.from(event.target.files);
    console.log("file", this.uploadedFile)
    // if (this.uploadedFile) {
    //   this.fileName = this.uploadedFile['name'];
    //   this.fileType = this.uploadedFile['type'];
    //   console.log("file", this.fileName, this.fileType)
    // }
  }

  viewVehicles(id) {
    this.router.navigate(['/admin/loose-affliate-vehicles'], { queryParams: { looseAffId: id } });
  }

  reset() {
    this.searchText = ""
    localStorage.removeItem('looseAffiliateSearch')
    this.selectedIds.clear();
  }
}
