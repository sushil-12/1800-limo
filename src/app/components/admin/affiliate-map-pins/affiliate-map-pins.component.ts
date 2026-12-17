import { Component, ViewChild, ElementRef } from '@angular/core';
import { AdminService } from 'src/app/services/admin.service';
import { UploadService } from 'src/app/services/upload.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';

declare var $: any;

@Component({
  selector: 'app-affiliate-map-pins',
  templateUrl: './affiliate-map-pins.component.html',
  styleUrls: ['./affiliate-map-pins.component.scss']
})
export class AffiliateMapPinsComponent {
  /** The search place from the map, for the distance / "In area" tags in the contact modal header. */
  geoPlace: any = null;

  // Contact modal state
  selectedAffiliate: any = null;
  show: boolean = false;
  sendMessageField: boolean = true; // true = SMS, false = Email
  smsMessage: string = '';
  editorContent: string = '';
  uploadedFile: any[] | null = null;
  fileUrl: any = null;
  fileType: any = null;
  successMessage: string = '';

  @ViewChild('inputmsg') message!: ElementRef;
  @ViewChild('fileInput') fileInput!: ElementRef;
  @ViewChild('messageEditor') messageEditor: any;
  private quillMessageInstance: any;

  quillModules = {
    toolbar: [
      ['bold', 'italic', 'underline', 'strike'],
      [{ 'list': 'ordered' }, { 'list': 'bullet' }],
      [{ 'color': [] }, { 'background': [] }],
      ['link'],
      ['clean']
    ]
  };

  /** Admin vehicle listing for the map's vehicle-class filter (arrow fn so `this` survives being passed as an input). */
  loadVehicles = () => this.adminService.getOurVehicles();

  constructor(
    private adminService: AdminService,
    private uploadService: UploadService,
    private spinner: NgxSpinnerService,
  ) { }

  onContactRequested(event: { affiliate: any; channel: 'Phone' | 'Email'; place: any }): void {
    this.geoPlace = event.place;
    this.openModal(event.affiliate, event.channel);
  }

  openModal(affiliate: any, format: string = 'Phone') {
    this.selectedAffiliate = affiliate;
    this.messageField(format);
    $('#sendEmailModal').modal('show');
  }

  messageField(format: string) {
    this.show = true;
    this.sendMessageField = format === 'Phone';

    setTimeout(() => {
      const defaultMsg = 'Hi, Please check your email for new bookings. Click Accept/Reject. Thanks, Text Joe at 7082056607 with any questions.';
      if (this.sendMessageField) {
        this.smsMessage = defaultMsg;
        if (this.message?.nativeElement) {
          this.message.nativeElement.value = defaultMsg;
          this.message.nativeElement.focus();
        }
      } else {
        this.editorContent = defaultMsg;
        const quillEditor = document.querySelector('.ql-editor') as HTMLElement;
        if (quillEditor) quillEditor.focus();
      }
    }, 50);
  }

  onMessageEditorCreated(quill: any) {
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

  myUploader(event: any) {
    this.uploadedFile = Array.from(event.target.files);
    console.log('file', this.uploadedFile);
  }

  getEditorContent(): string {
    if (this.sendMessageField) {
      return this.message?.nativeElement?.value || this.smsMessage || '';
    } else {
      return this.editorContent;
    }
  }

  async submit(message: string, format: boolean) {
    this.spinner.show();
    const sendInformation = format
      ? (this.selectedAffiliate?.mobile || this.selectedAffiliate?.phone || '')
      : (this.selectedAffiliate?.email || this.selectedAffiliate?.dispatch_email || this.selectedAffiliate?.dispatchEmail || this.selectedAffiliate?.affiliate_email || '');
    const reciptentName = this.selectedAffiliate?.affiliate_name || '';

    let fileData: any[] = [];
    if (this.uploadedFile && this.uploadedFile.length) {
      for (let file of this.uploadedFile) {
        let dataS = await this.uploadService.uploadFile(file);
        fileData.push({
          fileUrl: dataS.Location,
          fileType: file.type
        });
      }
    }

    let obj = {
      bookingId: this.selectedAffiliate?.booking_id || null,
      reciptentName: reciptentName,
      sendTo: 'Affiliate',
      sendThrough: format ? 'Phone' : 'Email',
      sendValue: sendInformation,
      sendContent: message,
      fileData: fileData
    };

    this.adminService
      .adminNotification(obj)
      .pipe(
        catchError((err) => {
          this.spinner.hide();
          return throwError(err);
        })
      )
      .subscribe({
        next: (res: any) => {
          this.spinner.hide();
          this.successMessage = res?.message || 'Message sent successfully';
          $('#sendEmailModal').modal('hide');
          $('#successModal').modal('show');
          setTimeout(() => {
            $('#successModal').modal('hide');
          }, 2000);
          this.closeModal();
        },
        error: (err: any) => {
          this.spinner.hide();
          console.error('Error sending message:', err);
        }
      });
  }

  closeModal() {
    $('#sendEmailModal').modal('hide');
    if (this.message?.nativeElement) {
      this.message.nativeElement.value = '';
    }
    if (this.fileInput?.nativeElement) {
      this.fileInput.nativeElement.value = '';
    }
    this.smsMessage = '';
    this.uploadedFile = null;
    this.fileType = null;
    this.editorContent = '';
    this.fileUrl = null;
    this.show = false;
  }
}
