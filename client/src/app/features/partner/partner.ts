import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { COMMON } from '../../shared/common';
import { Confirm } from '../../shared/ui';
import { Api, ToastService, PartnerAuth, fileUrl, inr, toPaise } from '../../core/core';
import { LocationPickerComponent } from '../../shared/location-picker';
import { PartnerProductsSection, PartnerOrdersSection } from './store';

const MOBILE = /^[6-9]\d{9}$/;
const PASSWORD = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
const PIN = /^[1-9]\d{5}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ============ PUBLIC: partner registration + sign in ============ */
@Component({ standalone: true, imports: COMMON, template: `
  <section class="container pp">
    <div class="intro"><span class="eyebrow"><lucide-icon name="briefcase" [size]="16"/> For service providers and enterprises</span>
      <h1>Become a Kings Lioness partner</h1>
      <p class="muted">Register, get approved by our team, then list your business or service. Home appliances, repairs, cleaning, beauty and many more categories.</p></div>
    <div class="card box">
      <div class="tabs" role="tablist"><button type="button" role="tab" [attr.aria-selected]="tab() === 'login'" [class.on]="tab() === 'login'" (click)="tab.set('login')">Partner sign in</button>
        <button type="button" role="tab" [attr.aria-selected]="tab() === 'register'" [class.on]="tab() === 'register'" (click)="tab.set('register')">Register</button></div>
      @if (done()) {
        <div class="note ok"><lucide-icon name="check" [size]="20"/><div><b>Registration received.</b><br>Your partner ID is <b class="mono">{{done()}}</b>. Our team will review it. You can sign in once it is approved.</div></div>
        <button type="button" class="btn btn-gold btn-block" style="margin-top:14px" (click)="done.set(''); tab.set('login')">Go to sign in</button>
      } @else if (tab() === 'login') {
        <form (ngSubmit)="login()" novalidate>
          <div class="field" [class.err]="t.l && !mobileOk(l.mobile)"><label for="p-lm">Mobile number</label><input id="p-lm" name="lm" type="tel" inputmode="numeric" maxlength="10" autocomplete="tel-national" [(ngModel)]="l.mobile" (input)="l.mobile = digits(l.mobile)"><span class="err-t">{{t.l && !mobileOk(l.mobile) ? 'Enter your 10-digit mobile number' : ''}}</span></div>
          <div class="field" [class.err]="t.l && !l.password"><label for="p-lp">Password</label><div class="pwbox"><input id="p-lp" name="lp" [type]="show() ? 'text' : 'password'" autocomplete="current-password" [(ngModel)]="l.password"><button type="button" class="eye" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Hide password' : 'Show password'"><lucide-icon [name]="show() ? 'eye-off' : 'eye'" [size]="18"/></button></div><span class="err-t">{{t.l && !l.password ? 'Enter your password' : ''}}</span></div>
          <button class="btn btn-gold btn-block" [disabled]="busy()">{{busy() ? 'Signing in…' : 'Sign in'}}</button>
          <p class="muted sm center">New here? <button type="button" class="lnk" (click)="tab.set('register')">Register as a partner</button></p>
        </form>
      } @else {
        <form (ngSubmit)="register()" novalidate>
          <div class="grid g2"><div class="field" [class.err]="t.r && r.name.trim().length < 2"><label for="p-nm">Your name</label><input id="p-nm" name="nm" autocomplete="name" [(ngModel)]="r.name"><span class="err-t">{{t.r && r.name.trim().length < 2 ? 'Enter your name' : ''}}</span></div>
            <div class="field"><label for="p-bn">Business / company name <span class="muted">(optional)</span></label><input id="p-bn" name="bn" autocomplete="organization" [(ngModel)]="r.businessName"></div></div>
          <div class="grid g2"><div class="field" [class.err]="t.r && !mobileOk(r.mobile)"><label for="p-mb">Mobile number</label><input id="p-mb" name="mb" type="tel" inputmode="numeric" maxlength="10" autocomplete="tel-national" [(ngModel)]="r.mobile" (input)="r.mobile = digits(r.mobile)"><span class="err-t">{{t.r && !mobileOk(r.mobile) ? 'Enter a valid 10-digit mobile number' : ''}}</span></div>
            <div class="field" [class.err]="t.r && r.email && !emailOk(r.email)"><label for="p-em">Email <span class="muted">(optional)</span></label><input id="p-em" name="em" type="email" autocomplete="email" [(ngModel)]="r.email"><span class="err-t">{{t.r && r.email && !emailOk(r.email) ? 'Enter a valid email' : ''}}</span></div></div>
          <div class="field" [class.err]="t.r && r.address.trim().length < 5"><label for="p-ad">Address</label><textarea id="p-ad" name="ad" autocomplete="street-address" style="min-height:70px" [(ngModel)]="r.address"></textarea><span class="err-t">{{t.r && r.address.trim().length < 5 ? 'Enter your full address' : ''}}</span></div>
          <div class="grid g2"><div class="field"><label for="p-ci">City / area</label><input id="p-ci" name="ci" [(ngModel)]="r.city"></div>
            <div class="field" [class.err]="t.r && r.pincode && !pinOk(r.pincode)"><label for="p-pc">Pincode</label><input id="p-pc" name="pc" inputmode="numeric" maxlength="6" [(ngModel)]="r.pincode" (input)="r.pincode = digits6(r.pincode)"><span class="err-t">{{t.r && r.pincode && !pinOk(r.pincode) ? 'Enter a 6-digit pincode' : ''}}</span></div></div>
          <div class="field" [class.err]="t.r && !passOk(r.password)"><label for="p-pw">Password</label><div class="pwbox"><input id="p-pw" name="pw" [type]="show() ? 'text' : 'password'" autocomplete="new-password" [(ngModel)]="r.password"><button type="button" class="eye" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Hide password' : 'Show password'"><lucide-icon [name]="show() ? 'eye-off' : 'eye'" [size]="18"/></button></div><span class="err-t">{{t.r && !passOk(r.password) ? 'At least 8 characters with a letter and a number' : ''}}</span></div>
          <p class="muted sm mb">After you register, the admin reviews your account. You can sign in and add your businesses once it is approved.</p>
          <button class="btn btn-gold btn-block" [disabled]="busy()">{{busy() ? 'Registering…' : 'Register as partner'}}</button>
          <p class="muted sm center">Already registered? <button type="button" class="lnk" (click)="tab.set('login')">Sign in</button></p>
        </form>
      }
    </div>
  </section>`,
  styles: [`.pp{padding:36px 0 72px;display:grid;gap:22px;max-width:640px}.intro h1{margin:6px 0 8px}.eyebrow{display:inline-flex;gap:6px;align-items:center;color:var(--gold-deep);font-weight:700;font-size:.85rem}
  .box{padding:22px}.tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;background:var(--bg);padding:5px;border-radius:14px;margin-bottom:18px}
  .tabs button{border:0;background:none;padding:11px;border-radius:10px;font:700 .95rem var(--font);color:var(--muted);cursor:pointer}.tabs button.on{background:#fff;color:var(--ink);box-shadow:0 1px 4px rgba(0,0,0,.1)}
  .pwbox{position:relative}.pwbox input{width:100%;padding-right:48px}.eye{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:38px;height:38px;border:0;background:none;color:var(--muted);cursor:pointer;display:grid;place-items:center;border-radius:10px}
  .center{text-align:center;margin-top:14px}.lnk{background:none;border:0;padding:0;color:var(--gold-deep);font:inherit;font-weight:700;text-decoration:underline;cursor:pointer}
  .note{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:14px;font-size:.92rem}.note.ok{background:#E8F7EE;border:1px solid #A8DDBC;color:#14532D}`] })
export class PartnerPortalPage implements OnInit {
  private toast = inject(ToastService); private router = inject(Router); private pa = inject(PartnerAuth); private route = inject(ActivatedRoute);
  tab = signal<'login' | 'register'>('login'); busy = signal(false); show = signal(false); done = signal('');
  l = { mobile: '', password: '' }; r = { name: '', businessName: '', mobile: '', email: '', address: '', city: '', pincode: '', password: '' }; t = { l: false, r: false };
  ngOnInit() { if (this.pa.me()) { this.router.navigate(['/partner-portal/dashboard']); return; } if (this.route.snapshot.queryParamMap.get('tab') === 'register') this.tab.set('register'); }
  digits(v: string) { return (v || '').replace(/\D/g, '').slice(0, 10); }
  digits6(v: string) { return (v || '').replace(/\D/g, '').slice(0, 6); }
  mobileOk(v: string) { return MOBILE.test(v || ''); }
  passOk(v: string) { return PASSWORD.test(v || ''); }
  pinOk(v: string) { return PIN.test(v || ''); }
  emailOk(v: string) { return EMAIL.test(v || ''); }
  login() {
    this.t.l = true; if (!this.mobileOk(this.l.mobile) || !this.l.password) return; this.busy.set(true);
    this.pa.login(this.l.mobile, this.l.password).subscribe({ next: () => { this.busy.set(false); this.router.navigate(['/partner-portal/dashboard']); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
  register() {
    this.t.r = true; const r = this.r;
    if (r.name.trim().length < 2 || !this.mobileOk(r.mobile) || (r.email && !this.emailOk(r.email)) || r.address.trim().length < 5 || (r.pincode && !this.pinOk(r.pincode)) || !this.passOk(r.password)) return;
    this.busy.set(true);
    this.pa.register({ name: r.name.trim(), businessName: r.businessName.trim(), mobile: r.mobile, email: r.email.trim(), address: r.address.trim(), city: r.city.trim(), pincode: r.pincode, password: r.password })
      .subscribe({ next: (x) => { this.busy.set(false); this.done.set(x.partnerId); this.r = { name: '', businessName: '', mobile: '', email: '', address: '', city: '', pincode: '', password: '' }; this.t.r = false; }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
}

/* ============ PARTNER DASHBOARD: totals, my businesses (add / edit / photos / on-off), my details, password ============ */
const blank = () => ({ id: '', kind: 'service', catSel: 'Home Appliances', catOther: '', name: '', description: '', offeringsText: '', address: '', city: '', pincode: '', contactMobile: '', whatsapp: '', email: '', website: '', hours: '', priceInfo: '', establishedYear: '' as any, teamSize: '' as any, status: 'active', images: [] as string[], location: null as { lat: number; lng: number } | null });

@Component({ standalone: true, imports: [...COMMON, RouterLink, LocationPickerComponent, PartnerProductsSection, PartnerOrdersSection], template: `
  <section class="container pd">
    <div class="row between wrap"><div><span class="eyebrow">Partner dashboard</span><h1 style="margin:4px 0 2px">{{me()?.businessName || me()?.name}}</h1><p class="muted sm" style="margin:0">Partner ID <b class="mono">{{me()?.partnerId}}</b> · {{me()?.name}} · {{me()?.mobile}}</p></div>
      <div class="row wrap" style="gap:8px"><a class="btn btn-primary" routerLink="/partner-portal/wallet"><lucide-icon name="wallet" [size]="16"/> Wallet {{money(sum()?.wallet?.balance)}}</a><button type="button" class="btn btn-gold" (click)="openNew()"><lucide-icon name="plus" [size]="16"/> Add business</button></div></div>

    <div class="stats">
      <div class="stat"><b>{{sum()?.total || 0}}</b><span>Total businesses</span></div>
      <div class="stat"><b>{{sum()?.active || 0}}</b><span>Live for customers</span></div>
      <div class="stat"><b>{{sum()?.inactive || 0}}</b><span>Switched off</span></div>
      <div class="stat"><b>{{sum()?.enterprises || 0}} / {{sum()?.services || 0}}</b><span>Enterprise / Service</span></div>
      <div class="stat"><b>{{sum()?.photos || 0}}</b><span>Photos</span></div>
      <div class="stat"><b>{{sum()?.bookings?.total || 0}}</b><span>Bookings</span></div>
      <div class="stat"><b>{{sum()?.bookings?.pending || 0}}</b><span>New (pending)</span></div>
      <div class="stat"><b>{{money(sum()?.bookings?.value)}}</b><span>Completed job value</span></div>
      <div class="stat"><b>{{money(sum()?.wallet?.balance)}}</b><span>Wallet balance</span></div>
      <div class="stat"><b>{{sum()?.products || 0}}</b><span>Products</span></div>
      <div class="stat"><b>{{sum()?.orders?.total || 0}}</b><span>Product orders</span></div>
      <div class="stat"><b>{{sum()?.orders?.new || 0}}</b><span>New orders</span></div></div>
    @if (sum()?.categories?.length) { <div class="chips">@for (c of sum().categories; track c.name) { <span class="chip">{{c.name}} · {{c.count}}</span> }</div> }
    @if (sum()?.hidden) { <div class="note warn"><lucide-icon name="info" [size]="18"/><div>{{sum().hidden}} of your listing(s) are hidden by the admin and not shown to customers. Contact support if you think this is a mistake.</div></div> }

    <h2 class="h2" id="bookings">Customer bookings</h2>
    <div class="chips fl">@for (f of bfilters; track f.v) { <button type="button" class="chip btn-chip" [class.on]="bfilter() === f.v" (click)="bfilter.set(f.v)">{{f.t}}</button> }</div>
    @if (!shownBookings().length) { <div class="card"><app-empty title="No bookings here" text="When a customer books one of your businesses it appears here, and they are notified when you confirm it."/></div> }
    @else { <div class="grid g2">@for (k of shownBookings(); track k.id) {
      <article class="card bz">
        <div class="row between wrap"><b class="mono">{{k.bookingId}}</b><span class="pill" [class.off]="k.status === 'pending' || k.status === 'cancelled'">{{label(k.status)}}</span></div>
        <p style="margin:0"><b>{{k.businessName}}</b> · {{k.quantity}} unit(s)</p>
        <p class="sm" style="margin:0">{{k.customerName}} · <a class="mono" [href]="'tel:+91' + k.mobile">{{k.mobile}}</a></p>
        <p class="sm" style="margin:0">{{k.address}}</p>
        @if (k.location?.lat != null) { <a class="sm" target="_blank" rel="noopener" [href]="'https://www.google.com/maps/search/?api=1&query=' + k.location.lat + ',' + k.location.lng">Open customer's location in Maps</a> }
        <p class="sm muted" style="margin:0">For {{k.preferredDate | date:'mediumDate'}} · booked {{k.createdAt | date:'medium'}}</p>
        @if (k.description) { <p class="sm" style="margin:0">{{k.description}}</p> }
        @if (k.amount) { <p class="sm" style="margin:0"><b>Amount:</b> {{money(k.amount)}}</p> }
        @if (k.paidAmount) { <p class="sm" style="margin:0"><b>Paid by customer:</b> {{money(k.paidAmount)}}</p> }
        @if (k.remarks) { <p class="sm muted" style="margin:0">Your note: {{k.remarks}}</p> }
        @if (k.next.length) {
          <div class="field" style="margin:4px 0 0"><input [(ngModel)]="bnote[k.id]" placeholder="Note for the customer (needed to decline)" maxlength="500"></div>
          @if (k.next.includes('completed')) { <div class="field" style="margin:0"><input type="number" min="0" inputmode="decimal" [(ngModel)]="bamt[k.id]" placeholder="Amount charged in ₹ (optional)"></div> }
          <div class="row wrap" style="gap:8px">
            @if (k.next.includes('confirmed')) { <button type="button" class="btn btn-primary btn-sm" (click)="act(k, 'confirmed')">Accept</button> }
            @if (k.next.includes('in_progress')) { <button type="button" class="btn btn-primary btn-sm" (click)="act(k, 'in_progress')">Start work</button> }
            @if (k.next.includes('completed')) { <button type="button" class="btn btn-gold btn-sm" (click)="act(k, 'completed')">Mark completed</button> }
            @if (k.next.includes('cancelled')) { <button type="button" class="btn btn-danger btn-sm" (click)="act(k, 'cancelled')">{{k.status === 'pending' ? 'Decline' : 'Cancel'}}</button> }</div> }
      </article> }</div> }

    <app-partner-orders (changed)="reload()"/>
    <app-partner-products (changed)="reload()"/>

    <h2 class="h2">My businesses</h2>
    @if (loading()) { <app-skeleton [n]="2" [h]="110"/> }
    @else if (!items().length) { <div class="card"><app-empty title="No business added yet" text="Press Add business to list your enterprise or service, for example home appliances repair."/></div> }
    @else { <div class="grid g2">@for (b of items(); track b.id) {
      <article class="card bz">
        @if (b.images.length) { <img class="cover" [src]="file(b.images[0])" [alt]="b.name"> }
        <div class="row between wrap"><h3 style="margin:0">{{b.name}}</h3><span class="pill" [class.off]="b.status !== 'active' || b.hidden">{{b.hidden ? 'Hidden by admin' : b.status === 'active' ? 'Live' : 'Switched off'}}</span></div>
        <p class="sm muted" style="margin:0"><b>{{b.kind === 'enterprise' ? 'Enterprise' : 'Service'}}</b> · {{b.category}} · <span class="mono">{{b.businessId}}</span></p>
        <p class="sm" style="margin:0">{{b.address}}{{b.city ? ', ' + b.city : ''}}{{b.pincode ? ' - ' + b.pincode : ''}}</p>
        <p class="sm muted" style="margin:0">Call {{b.contactMobile}} · {{b.images.length}} photo(s)</p>
        @if (b.hidden && b.hiddenReason) { <p class="sm" style="margin:0;color:#B42318">Reason: {{b.hiddenReason}}</p> }
        <div class="row wrap" style="gap:8px;margin-top:6px">
          <button type="button" class="btn btn-primary btn-sm" (click)="openEdit(b)">Edit</button>
          <button type="button" class="btn btn-ghost btn-sm" (click)="toggle(b)">{{b.status === 'active' ? 'Switch off' : 'Switch on'}}</button>
          <button type="button" class="btn btn-danger btn-sm" (click)="del(b)">Delete</button></div>
      </article> }</div> }

    <div class="card sec"><h3 class="mb">My details</h3>
      <div class="grid g2"><div class="field"><label for="d-nm">Your name</label><input id="d-nm" [(ngModel)]="p.name"></div><div class="field"><label for="d-bn">Business / company name</label><input id="d-bn" [(ngModel)]="p.businessName"></div></div>
      <div class="grid g2"><div class="field"><label for="d-em">Email</label><input id="d-em" type="email" [(ngModel)]="p.email"></div><div class="field"><label for="d-mb">Mobile (sign in)</label><input id="d-mb" [value]="me()?.mobile" disabled></div></div>
      <div class="field"><label for="d-ad">Address</label><textarea id="d-ad" style="min-height:64px" [(ngModel)]="p.address"></textarea></div>
      <div class="grid g2"><div class="field"><label for="d-ci">City / area</label><input id="d-ci" [(ngModel)]="p.city"></div><div class="field"><label for="d-pc">Pincode</label><input id="d-pc" inputmode="numeric" maxlength="6" [(ngModel)]="p.pincode" (ngModelChange)="p.pincode = digits6(p.pincode)"></div></div>
      <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="saveProfile()">{{busy() ? 'Saving…' : 'Save my details'}}</button></div>

    <div class="card sec"><h3 class="mb">Change password</h3>
      <div class="grid g2"><div class="field"><label for="c-c">Current password</label><input id="c-c" type="password" autocomplete="current-password" [(ngModel)]="pw.current"></div><div class="field"><label for="c-n">New password</label><input id="c-n" type="password" autocomplete="new-password" [(ngModel)]="pw.password"><span class="hint">At least 8 characters, with a letter and a number</span></div></div>
      <button type="button" class="btn btn-ghost" [disabled]="pwBusy()" (click)="changePw()">{{pwBusy() ? 'Changing…' : 'Change password'}}</button></div>
  </section>

  <app-modal [open]="!!f()" [title]="f()?.id ? 'Edit business' : 'Add a business'" (close)="closeForm()">
    @if (f(); as x) {
      <div class="grid g2"><div class="field"><label for="b-k">Type</label><select id="b-k" [(ngModel)]="x.kind"><option value="service">Service (repair, cleaning, beauty…)</option><option value="enterprise">Enterprise (shop, company, brand)</option></select></div>
        <div class="field"><label for="b-c">Category</label><select id="b-c" [(ngModel)]="x.catSel">@for (c of cats(); track c) { <option [value]="c">{{c}}</option> }</select></div></div>
      @if (x.catSel === 'Other') { <div class="field"><label for="b-co">Your category</label><input id="b-co" maxlength="60" placeholder="e.g. Tailoring" [(ngModel)]="x.catOther"></div> }
      <div class="field"><label for="b-n">Business / service name</label><input id="b-n" maxlength="120" placeholder="e.g. Sharma Home Appliances Repair" [(ngModel)]="x.name"></div>
      <div class="field"><label for="b-d">About</label><textarea id="b-d" maxlength="1000" style="min-height:84px" placeholder="What you do, brands you handle, areas you serve…" [(ngModel)]="x.description"></textarea><span class="hint">{{(x.description || '').length}}/1000</span></div>
      <div class="field"><label for="b-o">What you offer <span class="muted">(separate with commas)</span></label><input id="b-o" placeholder="Washing machine repair, AC service, Refrigerator repair" [(ngModel)]="x.offeringsText"></div>
      <div class="field"><label for="b-a">Address</label><textarea id="b-a" style="min-height:60px" [(ngModel)]="x.address"></textarea></div>
      <div class="grid g2"><div class="field"><label for="b-ci">City / area</label><input id="b-ci" [(ngModel)]="x.city"></div><div class="field"><label for="b-pc">Pincode</label><input id="b-pc" inputmode="numeric" maxlength="6" [(ngModel)]="x.pincode" (ngModelChange)="x.pincode = digits6(x.pincode)"></div></div>
      <h4 style="margin:14px 0 4px">Location on the map</h4><p class="muted sm mb">Customers use this pin for directions. Use your current location, paste it from Google Maps, or tap and drag the pin.</p>
      <app-location-picker [(value)]="x.location" [addressParts]="[x.address, x.city, x.pincode]" [wantAddress]="true" resolveUrl="/partner/resolve-map-link" (addressFound)="onFound(x, $event)"/>
      <div class="grid g2" style="margin-top:12px"><div class="field"><label for="b-m">Contact mobile</label><input id="b-m" type="tel" inputmode="numeric" maxlength="10" [(ngModel)]="x.contactMobile" (ngModelChange)="x.contactMobile = digits(x.contactMobile)"></div>
        <div class="field"><label for="b-w">WhatsApp number <span class="muted">(optional)</span></label><input id="b-w" type="tel" inputmode="numeric" maxlength="10" [(ngModel)]="x.whatsapp" (ngModelChange)="x.whatsapp = digits(x.whatsapp)"></div></div>
      <div class="grid g2"><div class="field"><label for="b-e">Email <span class="muted">(optional)</span></label><input id="b-e" type="email" [(ngModel)]="x.email"></div>
        <div class="field"><label for="b-wb">Website <span class="muted">(optional)</span></label><input id="b-wb" placeholder="https://" [(ngModel)]="x.website"></div></div>
      <div class="grid g2"><div class="field"><label for="b-h">Working hours</label><input id="b-h" maxlength="120" placeholder="Mon–Sat, 9 AM – 7 PM" [(ngModel)]="x.hours"></div>
        <div class="field"><label for="b-p">Price info</label><input id="b-p" maxlength="120" placeholder="Visit charge ₹199, repairs from ₹399" [(ngModel)]="x.priceInfo"></div></div>
      <div class="grid g2"><div class="field"><label for="b-y">Year started <span class="muted">(optional)</span></label><input id="b-y" inputmode="numeric" maxlength="4" [(ngModel)]="x.establishedYear"></div>
        <div class="field"><label for="b-t">Team size <span class="muted">(optional)</span></label><input id="b-t" inputmode="numeric" maxlength="6" [(ngModel)]="x.teamSize"></div></div>
      <div class="field"><label for="b-s">Status</label><select id="b-s" [(ngModel)]="x.status"><option value="active">Live (shown to customers)</option><option value="inactive">Switched off</option></select></div>
      <button type="button" class="btn btn-gold btn-block" [disabled]="busy()" (click)="save(x)">{{busy() ? 'Saving…' : x.id ? 'Save changes' : 'Add business'}}</button>

      @if (x.id) {
        <h4 style="margin:18px 0 6px">Photos</h4><p class="muted sm mb">Up to 6 photos (JPG, PNG or WEBP, 5 MB each).</p>
        <div class="pgrid">@for (im of x.images; track im) { <div class="pt"><img [src]="file(im)" alt="Business photo"><button type="button" class="icb x" aria-label="Remove photo" (click)="rmImg(x, im)"><lucide-icon name="trash-2" [size]="15"/></button></div> }
          @if (x.images.length < 6) { <label class="padd" [class.busy]="imgBusy()"><input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden (change)="pickImgs($event, x)"><lucide-icon name="plus" [size]="22"/><span>{{imgBusy() ? 'Uploading…' : 'Add photo'}}</span></label> }</div>
      } @else { <p class="muted sm" style="margin-top:12px">You can add photos right after you save.</p> }
    }
  </app-modal>`,
  styles: [`.pd{padding:28px 0 90px;display:grid;gap:16px;max-width:980px}.eyebrow{color:var(--gold-deep);font-weight:700;font-size:.85rem}.h2{margin:8px 0 0}
  .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}.stat{background:#fff;border:1px solid var(--border);border-radius:16px;padding:14px;display:grid;gap:2px}.stat b{font-size:1.5rem}.stat span{color:var(--muted);font-size:.82rem}
  .chips{display:flex;flex-wrap:wrap;gap:8px}.btn-chip{cursor:pointer;font:inherit;font-weight:600;font-size:.82rem}.btn-chip.on{background:var(--ink);color:#fff;border-color:var(--ink)}.chip{background:var(--bg);border:1px solid var(--border);padding:5px 11px;border-radius:99px;font-size:.82rem;font-weight:600}
  .bz{padding:16px 18px;display:grid;gap:6px}.cover{width:100%;height:130px;object-fit:cover;border-radius:12px}
  .pill{background:#E8F7EE;color:#14532D;border:1px solid #A8DDBC;border-radius:99px;padding:3px 10px;font-size:.78rem;font-weight:700}.pill.off{background:#FFF6E0;color:#6B4E00;border-color:#F1D48A}
  .sec{padding:20px}.note{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:14px;font-size:.92rem}.note.warn{background:#FFF6E0;border:1px solid #F1D48A;color:#6B4E00}
  .pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:10px}.pt{position:relative;aspect-ratio:1;border-radius:12px;overflow:hidden;border:1px solid var(--border)}.pt img{width:100%;height:100%;object-fit:cover}.pt .x{position:absolute;top:4px;right:4px;background:#fff}
  .padd{aspect-ratio:1;border:2px dashed var(--border);border-radius:12px;display:grid;place-content:center;justify-items:center;gap:4px;color:var(--muted);cursor:pointer;font-weight:700;font-size:.8rem}.padd:hover{border-color:var(--gold)}.padd.busy{opacity:.6;pointer-events:none}`] })
export class PartnerDashboardPage implements OnInit, OnDestroy {
  private timer: any;
  ngOnDestroy() { clearInterval(this.timer); }
  private api = inject(Api); private toast = inject(ToastService); private pa = inject(PartnerAuth); private confirm = inject(Confirm);
  me = this.pa.me; file = fileUrl; items = signal<any[]>([]); sum = signal<any>(null); cats = signal<string[]>(['Home Appliances', 'Other']); loading = signal(true);
  busy = signal(false); pwBusy = signal(false); imgBusy = signal(false); f = signal<any>(null);
  bookings = signal<any[]>([]); bfilter = signal(''); bnote: Record<string, string> = {}; bamt: Record<string, any> = {}; money = inr;
  bfilters = [{ v: '', t: 'All' }, { v: 'pending', t: 'New' }, { v: 'confirmed', t: 'Accepted' }, { v: 'in_progress', t: 'In progress' }, { v: 'completed', t: 'Completed' }, { v: 'cancelled', t: 'Declined / cancelled' }];
  shownBookings = () => this.bookings().filter((b) => !this.bfilter() || b.status === this.bfilter());
  label(s: string) { return ({ pending: 'New', confirmed: 'Accepted', in_progress: 'In progress', completed: 'Completed', cancelled: 'Declined / cancelled' } as any)[s] || s; }
  p: any = { name: '', businessName: '', email: '', address: '', city: '', pincode: '' }; pw = { current: '', password: '' };
  ngOnInit() {
    this.api.get<string[]>('/partner/categories').subscribe({ next: (c) => this.cats.set(c), error: () => {} });
    this.pa.refresh().subscribe({ next: (m) => this.fillProfile(m), error: (e) => this.toast.err(e) }); const cur = this.pa.me(); if (cur) this.fillProfile(cur);
    this.reload(); this.timer = setInterval(() => this.reload(), 60000);
  }
  private fillProfile(m: any) { this.p = { name: m.name, businessName: m.businessName, email: m.email, address: m.address, city: m.city, pincode: m.pincode }; }
  reload() {
    this.api.get<any[]>('/partner/businesses').subscribe({ next: (r) => { this.items.set(r); this.loading.set(false); }, error: (e) => { this.loading.set(false); this.toast.err(e); } });
    this.api.get<any>('/partner/summary').subscribe({ next: (s) => this.sum.set(s), error: () => {} });
    this.api.get<any[]>('/partner/bookings').subscribe({ next: (r) => this.bookings.set(r), error: () => {} });
  }
  digits(v: string) { return (v || '').replace(/\D/g, '').slice(0, 10); }
  digits6(v: string) { return (v || '').replace(/\D/g, '').slice(0, 6); }
  /** Pin → address. Automatic fill only touches empty boxes; the button replaces them. */
  onFound(x: any, r: { address: string; city: string; pincode: string; auto: boolean }) {
    if (!r.auto || !(x.address || '').trim()) { if (r.address) x.address = r.address; }
    if (r.city && (!r.auto || !(x.city || '').trim())) x.city = r.city;
    if (r.pincode && (!r.auto || !(x.pincode || '').trim())) x.pincode = r.pincode;
  }
  openNew() { const b = blank(); b.city = this.p.city || ''; b.pincode = this.p.pincode || ''; b.address = this.p.address || ''; b.contactMobile = this.me()?.mobile || ''; this.f.set(b); }
  openEdit(b: any) {
    const known = this.cats().includes(b.category) && b.category !== 'Other';
    this.f.set({ id: b.id, kind: b.kind, catSel: known ? b.category : 'Other', catOther: known ? '' : b.category, name: b.name, description: b.description, offeringsText: (b.offerings || []).join(', '), address: b.address, city: b.city, pincode: b.pincode,
      contactMobile: b.contactMobile, whatsapp: b.whatsapp, email: b.email, website: b.website, hours: b.hours, priceInfo: b.priceInfo, establishedYear: b.establishedYear || '', teamSize: b.teamSize || '', status: b.status, images: [...(b.images || [])], location: b.location ? { ...b.location } : null });
  }
  closeForm() { this.f.set(null); }
  private body(x: any) {
    return { name: x.name.trim(), kind: x.kind, category: (x.catSel === 'Other' ? x.catOther : x.catSel).trim(), description: (x.description || '').trim(),
      offerings: (x.offeringsText || '').split(',').map((s: string) => s.trim()).filter(Boolean), address: (x.address || '').trim(), city: (x.city || '').trim(), pincode: x.pincode || '',
      contactMobile: x.contactMobile, whatsapp: x.whatsapp || '', email: (x.email || '').trim(), website: (x.website || '').trim(), hours: (x.hours || '').trim(), priceInfo: (x.priceInfo || '').trim(),
      establishedYear: x.establishedYear === '' || x.establishedYear == null ? null : Number(x.establishedYear), teamSize: x.teamSize === '' || x.teamSize == null ? null : Number(x.teamSize), status: x.status, location: x.location || null };
  }
  save(x: any) {
    if (x.name.trim().length < 2) return this.toast.err('Enter the business or service name');
    if (x.catSel === 'Other' && x.catOther.trim().length < 2) return this.toast.err('Type your category');
    if ((x.address || '').trim().length < 5) return this.toast.err('Enter the full address');
    if (!MOBILE.test(x.contactMobile || '')) return this.toast.err('Enter a valid 10-digit contact mobile');
    if (x.whatsapp && !MOBILE.test(x.whatsapp)) return this.toast.err('Enter a valid 10-digit WhatsApp number');
    if (x.pincode && !PIN.test(x.pincode)) return this.toast.err('Enter a valid 6-digit pincode');
    if (x.email && !EMAIL.test(x.email.trim())) return this.toast.err('Enter a valid email');
    if (x.website && !/^https?:\/\//i.test(x.website.trim())) return this.toast.err('Website must start with http:// or https://');
    this.busy.set(true);
    const call = x.id ? this.api.put<any>('/partner/businesses/' + x.id, this.body(x)) : this.api.post<any>('/partner/businesses', this.body(x));
    call.subscribe({ next: (b) => {
      this.busy.set(false); this.reload();
      if (x.id) { this.toast.ok('Business saved'); this.closeForm(); }
      else { this.toast.ok('Business added. You can add photos now.'); this.openEdit(b); }
    }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
  act(k: any, status: string) {
    const note = (this.bnote[k.id] || '').trim(); if (status === 'cancelled' && !note) return this.toast.err('Write the reason for declining or cancelling');
    const body: any = { status }; if (note) body.remarks = note;
    if (status === 'completed' && this.bamt[k.id] !== undefined && this.bamt[k.id] !== null && this.bamt[k.id] !== '') { const a = Number(this.bamt[k.id]); if (!(a >= 0)) return this.toast.err('Enter a valid amount'); body.amount = toPaise(a); }
    this.api.patch<any>('/partner/bookings/' + k.id, body).subscribe({ next: () => { this.toast.ok('Booking updated and the customer is notified'); delete this.bnote[k.id]; delete this.bamt[k.id]; this.reload(); }, error: (e) => this.toast.err(e) });
  }
  toggle(b: any) {
    this.api.put<any>('/partner/businesses/' + b.id, { ...this.bodyFrom(b), status: b.status === 'active' ? 'inactive' : 'active' }).subscribe({ next: () => { this.toast.ok('Updated'); this.reload(); }, error: (e) => this.toast.err(e) });
  }
  private bodyFrom(b: any) { return { name: b.name, kind: b.kind, category: b.category, description: b.description, offerings: b.offerings || [], address: b.address, city: b.city, pincode: b.pincode, contactMobile: b.contactMobile, whatsapp: b.whatsapp || '', email: b.email || '', website: b.website || '', hours: b.hours || '', priceInfo: b.priceInfo || '', establishedYear: b.establishedYear || null, teamSize: b.teamSize || null }; }
  async del(b: any) {
    if (!(await this.confirm.ask('Delete this business?', '"' + b.name + '" and its photos are removed permanently.', true))) return;
    this.api.del<any>('/partner/businesses/' + b.id).subscribe({ next: () => { this.toast.ok('Business deleted'); this.reload(); }, error: (e) => this.toast.err(e) });
  }
  pickImgs(e: Event, x: any) {
    const el = e.target as HTMLInputElement; const list = Array.from(el.files || []); el.value = ''; if (!list.length) return;
    const room = 6 - x.images.length;
    if (list.length > room) return this.toast.err(`You can add ${room} more photo${room === 1 ? '' : 's'}`);
    if (list.some((f) => !/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 5 * 1024 * 1024)) return this.toast.err('Photos must be JPG, PNG or WEBP, under 5 MB each');
    const fd = new FormData(); list.forEach((f) => fd.append('images', f)); this.imgBusy.set(true);
    this.api.post<any>(`/partner/businesses/${x.id}/images`, fd).subscribe({ next: (b) => { this.imgBusy.set(false); this.f.set({ ...x, images: b.images }); this.toast.ok('Photo added'); this.reload(); }, error: (e) => { this.imgBusy.set(false); this.toast.err(e); } });
  }
  rmImg(x: any, path: string) {
    this.api.post<any>(`/partner/businesses/${x.id}/images/remove`, { path }).subscribe({ next: (b) => { this.f.set({ ...x, images: b.images }); this.toast.ok('Photo removed'); this.reload(); }, error: (e) => this.toast.err(e) });
  }
  saveProfile() {
    const p = this.p; if ((p.name || '').trim().length < 2) return this.toast.err('Enter your name'); if ((p.address || '').trim().length < 5) return this.toast.err('Enter your address');
    if (p.pincode && !PIN.test(p.pincode)) return this.toast.err('Enter a valid 6-digit pincode'); if (p.email && !EMAIL.test(p.email.trim())) return this.toast.err('Enter a valid email');
    this.busy.set(true);
    this.pa.update({ name: p.name.trim(), businessName: (p.businessName || '').trim(), email: (p.email || '').trim(), address: p.address.trim(), city: (p.city || '').trim(), pincode: p.pincode || '' }).subscribe({ next: () => { this.busy.set(false); this.toast.ok('Details saved'); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
  changePw() {
    if (!this.pw.current) return this.toast.err('Enter your current password'); if (!PASSWORD.test(this.pw.password)) return this.toast.err('New password needs 8+ characters with a letter and a number');
    this.pwBusy.set(true);
    this.api.post<any>('/partner/password', this.pw).subscribe({ next: () => { this.pwBusy.set(false); this.pw = { current: '', password: '' }; this.toast.ok('Password changed'); }, error: (e) => { this.pwBusy.set(false); this.toast.err(e); } });
  }
}
