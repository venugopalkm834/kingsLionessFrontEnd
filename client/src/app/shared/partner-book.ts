import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Api, Auth, ToastService } from '../core/core';
import { ModalComponent } from './ui';
import { LocationPickerComponent, LatLng } from './location-picker';

/**
 * Booking window for a partner's business. The booking goes to that partner, who confirms and completes it,
 * the same way ordinary service bookings go to the admin team. Used on the landing page and on the Partners page.
 */
@Component({ selector: 'app-partner-book', standalone: true, imports: [FormsModule, ModalComponent, LocationPickerComponent], template: `
  <app-modal [open]="!!biz" [title]="done() ? 'Booking sent' : 'Book ' + (biz?.name || '')" (close)="close()">
    @if (biz) {
      @if (done(); as d) {
        <p style="margin:0 0 6px"><b>Your booking ID is <span class="mono">{{d.bookingId}}</span>.</b></p>
        <p class="muted sm">It has been sent to {{biz.owner || biz.name}}. You will get a notification when they confirm it. You can follow it, or cancel it while it is pending, in My Bookings.</p>
        <div class="row wrap" style="gap:8px"><button type="button" class="btn btn-gold" (click)="goBookings()">My bookings</button><button type="button" class="btn btn-ghost" (click)="close()">Close</button></div>
      } @else {
        <p class="muted sm mb">{{biz.kind === 'enterprise' ? 'Enterprise' : 'Service'}} · {{biz.category}}@if (biz.owner) { · by {{biz.owner}} }</p>
        <div class="field"><label for="pb-m">Your mobile number</label><input id="pb-m" type="tel" inputmode="numeric" maxlength="10" [(ngModel)]="f.mobile" (ngModelChange)="f.mobile = digits(f.mobile)"></div>
        <div class="field"><label for="pb-a">Your address (where the service is needed)</label><textarea id="pb-a" style="min-height:70px" [(ngModel)]="f.address"></textarea></div>
        <div class="field"><label>Your location on the map <span class="muted">(optional)</span></label>
          <app-location-picker [(value)]="loc" [addressParts]="[f.address]" [wantAddress]="true" resolveUrl="/resolve-map-link" (addressFound)="onFound($event)"/></div>
        <div class="grid g2"><div class="field"><label for="pb-d">Preferred date</label><input id="pb-d" type="date" [min]="today" [(ngModel)]="f.preferredDate"></div>
          <div class="field"><label for="pb-q">How many (units / items)</label><input id="pb-q" type="number" min="1" max="1000" [(ngModel)]="f.quantity"></div></div>
        <div class="field"><label for="pb-n">What do you need? <span class="muted">(optional)</span></label><textarea id="pb-n" style="min-height:70px" maxlength="1000" placeholder="Describe the work, brand, problem…" [(ngModel)]="f.description"></textarea></div>
        <button type="button" class="btn btn-gold btn-block" [disabled]="busy()" (click)="submit()">{{busy() ? 'Sending…' : 'Send booking'}}</button>
      } }
  </app-modal>`,
})
export class PartnerBookComponent {
  private api = inject(Api); private auth = inject(Auth); private toast = inject(ToastService); private router = inject(Router);
  private _biz: any = null;
  @Input() set biz(v: any) { this._biz = v; if (v) { this.done.set(null); this.loc = null; this.f = { mobile: this.auth.me()?.mobile || '', address: '', preferredDate: this.today, quantity: 1, description: '' }; } }
  get biz() { return this._biz; }
  @Output() closed = new EventEmitter<void>();
  busy = signal(false); done = signal<any>(null); today = new Date().toISOString().slice(0, 10);
  f = { mobile: '', address: '', preferredDate: this.today, quantity: 1, description: '' };
  loc: LatLng | null = null;
  onFound(r: { address: string; city: string; pincode: string; auto: boolean }) {
    if (r.auto && this.f.address.trim()) return;
    const t = [r.address, r.city].filter(Boolean).join(', ') + (r.pincode ? ' - ' + r.pincode : ''); if (t.trim().length >= 5) this.f.address = t;
  }
  digits(v: string) { return (v || '').replace(/\D/g, '').slice(0, 10); }
  close() { this.closed.emit(); }
  goBookings() { this.closed.emit(); this.router.navigate(['/bookings']); }
  submit() {
    const f = this.f;
    if (!/^[6-9]\d{9}$/.test(f.mobile)) return this.toast.err('Enter a valid 10-digit mobile number');
    if (f.address.trim().length < 5) return this.toast.err('Enter your full address');
    if (!f.preferredDate || f.preferredDate < this.today) return this.toast.err('Choose today or a later date');
    const q = Math.floor(Number(f.quantity)); if (!(q >= 1 && q <= 1000)) return this.toast.err('Enter how many, between 1 and 1000');
    this.busy.set(true);
    this.api.post<any>(`/partner-businesses/${this.biz.id}/book`, { mobile: f.mobile, address: f.address.trim(), preferredDate: f.preferredDate, quantity: q, description: (f.description || '').trim(), ...(this.loc ? { lat: this.loc.lat, lng: this.loc.lng } : {}) })
      .subscribe({ next: (b) => { this.busy.set(false); this.done.set(b); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
}
