import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { COMMON } from '../../shared/common';
import { MapComponent } from '../../shared/map';
import { Api, ToastService, VendorAuth, fileUrl } from '../../core/core';

const MOBILE = /^[6-9]\d{9}$/;
const PASSWORD = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

/* ============ PUBLIC: vendor registration + sign in (linked from the "Vendors" menu on the landing page) ============ */
@Component({ standalone: true, imports: COMMON, template: `
  <section class="container vp">
    <div class="intro"><span class="eyebrow"><lucide-icon name="store" [size]="16"/> For businesses</span>
      <h1>Become a Kings Lioness vendor</h1>
      <p class="muted">Register your company, add your location and menu card, and let our customers find you by pincode or address.</p></div>
    <div class="card box">
      <div class="tabs" role="tablist"><button type="button" role="tab" [attr.aria-selected]="tab() === 'login'" [class.on]="tab() === 'login'" (click)="tab.set('login')">Vendor sign in</button>
        <button type="button" role="tab" [attr.aria-selected]="tab() === 'register'" [class.on]="tab() === 'register'" (click)="tab.set('register')">Register</button></div>
      @if (tab() === 'login') {
        <form (ngSubmit)="login()" novalidate>
          <div class="field" [class.err]="t.l && !mobileOk(l.mobile)"><label for="v-lm">Mobile number</label><input id="v-lm" name="lm" type="tel" inputmode="numeric" maxlength="10" autocomplete="tel-national" [(ngModel)]="l.mobile" (input)="l.mobile = digits(l.mobile)"><span class="err-t">{{t.l && !mobileOk(l.mobile) ? 'Enter your 10-digit mobile number' : ''}}</span></div>
          <div class="field" [class.err]="t.l && !l.password"><label for="v-lp">Password</label><div class="pwbox"><input id="v-lp" name="lp" [type]="show() ? 'text' : 'password'" autocomplete="current-password" [(ngModel)]="l.password"><button type="button" class="eye" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Hide password' : 'Show password'"><lucide-icon [name]="show() ? 'eye-off' : 'eye'" [size]="18"/></button></div><span class="err-t">{{t.l && !l.password ? 'Enter your password' : ''}}</span></div>
          <button class="btn btn-gold btn-block" [disabled]="busy()">{{busy() ? 'Signing in…' : 'Sign in'}}</button>
          <p class="muted sm center">New here? <button type="button" class="lnk" (click)="tab.set('register')">Register your company</button></p>
        </form>
      } @else {
        <form (ngSubmit)="register()" novalidate>
          <div class="field" [class.err]="t.r && r.companyName.trim().length < 2"><label for="v-co">Company name</label><input id="v-co" name="co" autocomplete="organization" [(ngModel)]="r.companyName"><span class="err-t">{{t.r && r.companyName.trim().length < 2 ? 'Enter your company name' : ''}}</span></div>
          <div class="grid g2"><div class="field" [class.err]="t.r && r.name.trim().length < 2"><label for="v-nm">Vendor name</label><input id="v-nm" name="nm" autocomplete="name" [(ngModel)]="r.name"><span class="err-t">{{t.r && r.name.trim().length < 2 ? 'Enter your name' : ''}}</span></div>
            <div class="field" [class.err]="t.r && !mobileOk(r.mobile)"><label for="v-mb">Mobile number</label><input id="v-mb" name="mb" type="tel" inputmode="numeric" maxlength="10" autocomplete="tel-national" [(ngModel)]="r.mobile" (input)="r.mobile = digits(r.mobile)"><span class="err-t">{{t.r && !mobileOk(r.mobile) ? 'Enter a valid 10-digit mobile' : ''}}</span></div></div>
          <div class="field" [class.err]="t.r && r.address.trim().length < 5"><label for="v-ad">Address</label><textarea id="v-ad" name="ad" autocomplete="street-address" style="min-height:70px" [(ngModel)]="r.address"></textarea><span class="err-t">{{t.r && r.address.trim().length < 5 ? 'Enter your full address' : ''}}</span></div>
          <div class="field" [class.err]="t.r && !passOk(r.password)"><label for="v-pw">Password</label><div class="pwbox"><input id="v-pw" name="pw" [type]="show() ? 'text' : 'password'" autocomplete="new-password" [(ngModel)]="r.password"><button type="button" class="eye" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Hide password' : 'Show password'"><lucide-icon [name]="show() ? 'eye-off' : 'eye'" [size]="18"/></button></div><span class="err-t">{{t.r && !passOk(r.password) ? 'Min 8 characters with a letter and a number' : ''}}</span></div>
          <p class="muted sm mb">Your company name, address, mobile number and the details you add later are shown to customers once an admin approves your listing.</p>
          <button class="btn btn-gold btn-block" [disabled]="busy()">{{busy() ? 'Creating…' : 'Create vendor account'}}</button>
          <p class="muted sm center">Already registered? <button type="button" class="lnk" (click)="tab.set('login')">Sign in</button></p>
        </form>
      }
    </div>
  </section>`,
  styles: [`.vp{padding:36px 0 72px;display:grid;gap:22px;max-width:620px}.intro h1{margin:6px 0 8px}.eyebrow{display:inline-flex;gap:6px;align-items:center;color:var(--gold-deep);font-weight:700;font-size:.85rem}
  .box{padding:22px}.tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;background:var(--bg);padding:5px;border-radius:14px;margin-bottom:18px}
  .tabs button{border:0;background:none;padding:11px;border-radius:10px;font:700 .95rem var(--font);color:var(--muted);cursor:pointer}.tabs button.on{background:#fff;color:var(--ink);box-shadow:0 1px 4px rgba(0,0,0,.1)}
  .pwbox{position:relative}.pwbox input{width:100%;padding-right:48px}.eye{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:38px;height:38px;border:0;background:none;color:var(--muted);cursor:pointer;display:grid;place-items:center;border-radius:10px}
  .center{text-align:center;margin-top:14px}.lnk{background:none;border:0;padding:0;color:var(--gold-deep);font:inherit;font-weight:700;text-decoration:underline;cursor:pointer}`] })
export class VendorPortalPage implements OnInit {
  private api = inject(Api); private toast = inject(ToastService); private router = inject(Router); private va = inject(VendorAuth); private route = inject(ActivatedRoute);
  tab = signal<'login' | 'register'>('login'); busy = signal(false); show = signal(false);
  l = { mobile: '', password: '' }; r = { companyName: '', name: '', mobile: '', address: '', password: '' }; t = { l: false, r: false };
  ngOnInit() { if (this.va.me()) { this.router.navigate(['/vendor-portal/dashboard']); return; } if (this.route.snapshot.queryParamMap.get('tab') === 'register') this.tab.set('register'); }
  digits(v: string) { return (v || '').replace(/\D/g, '').slice(0, 10); }
  mobileOk(v: string) { return MOBILE.test(v || ''); }
  passOk(v: string) { return PASSWORD.test(v || ''); }
  private done = () => { this.busy.set(false); this.router.navigate(['/vendor-portal/dashboard']); };
  private fail = (e: any) => { this.busy.set(false); this.toast.err(e); };
  login() { this.t.l = true; if (!this.mobileOk(this.l.mobile) || !this.l.password) return; this.busy.set(true); this.va.login(this.l.mobile, this.l.password).subscribe({ next: this.done, error: this.fail }); }
  register() {
    this.t.r = true; const r = this.r;
    if (r.companyName.trim().length < 2 || r.name.trim().length < 2 || !this.mobileOk(r.mobile) || r.address.trim().length < 5 || !this.passOk(r.password)) return;
    this.busy.set(true); this.va.register({ companyName: r.companyName.trim(), name: r.name.trim(), mobile: r.mobile, address: r.address.trim(), password: r.password }).subscribe({ next: () => { this.toast.ok('Registered. Now add your location and menu card.'); this.done(); }, error: this.fail });
  }
}

/* ============ VENDOR DASHBOARD: details, location on the map, menu card, password ============ */
@Component({ standalone: true, imports: [...COMMON, MapComponent], template: `
  <section class="container vd">
    @if (!v()) { <app-skeleton [n]="3" [h]="120"/> } @else {
    <div class="page-head"><div><h2>{{v()!.companyName}}</h2><p class="muted">Vendor ID <b class="mono">{{v()!.vendorId}}</b> · {{v()!.mobile}}</p></div>
      <button type="button" class="btn btn-ghost" (click)="va.logout()"><lucide-icon name="log-out" [size]="16"/> Sign out</button></div>
    @switch (v()!.status) {
      @case ('pending') { <div class="note warn"><lucide-icon name="clock" [size]="18"/><div><b>Waiting for admin approval.</b> Customers will see your listing as soon as it is approved. You can finish your details now.</div></div> }
      @case ('active') { <div class="note ok"><lucide-icon name="check" [size]="18"/><div><b>Your listing is live.</b> Customers can find you by pincode, address and company name.</div></div> }
    }
    <form (ngSubmit)="save()" novalidate>
    <div class="card sec"><h3 class="mb">Business details</h3>
      <div class="grid g2"><div class="field"><label for="d-co">Company name</label><input id="d-co" name="co" [(ngModel)]="m.companyName"></div><div class="field"><label for="d-nm">Vendor name</label><input id="d-nm" name="nm" [(ngModel)]="m.name"></div></div>
      <div class="field"><label for="d-ad">Address</label><textarea id="d-ad" name="ad" style="min-height:70px" [(ngModel)]="m.address"></textarea></div>
      <div class="grid g2"><div class="field"><label for="d-ci">City / area</label><input id="d-ci" name="ci" [(ngModel)]="m.city"></div><div class="field"><label for="d-pc">Pincode</label><input id="d-pc" name="pc" inputmode="numeric" maxlength="6" [(ngModel)]="m.pincode" (ngModelChange)="m.pincode = pin6(m.pincode)"></div></div>
      <div class="field"><label for="d-de">About your business</label><textarea id="d-de" name="de" maxlength="600" style="min-height:96px" placeholder="What you offer, working hours, areas you serve…" [(ngModel)]="m.description"></textarea><span class="hint">{{(m.description || '').length}}/600</span></div></div>

    <div class="card sec"><h3 class="mb">Photos</h3>
      <p class="muted sm mb">Add up to 6 photos of your shop, work or products (JPG, PNG or WEBP, 5 MB each). Customers see them in the vendor list.</p>
      <div class="pgrid">@for (im of v()?.images || []; track im) { <div class="pt"><img [src]="file(im)" alt="Your photo"><button type="button" class="icb x" aria-label="Remove photo" (click)="rmImg(im)"><lucide-icon name="trash-2" [size]="15"/></button></div> }
        @if ((v()?.images?.length || 0) < 6) { <label class="padd" [class.busy]="imgBusy()"><input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden (change)="pickImgs($event)"><lucide-icon name="plus" [size]="22"/><span>{{imgBusy() ? 'Uploading…' : 'Add photo'}}</span></label> }</div></div>

    <div class="card sec"><h3 class="mb">Location on the map</h3>
      <p class="muted sm mb">Tap the map or drag the marker to your shop or office. Customers see this pin together with your address.</p>
      <div class="row wrap mb" style="gap:8px"><button type="button" class="btn btn-ghost btn-sm" (click)="locate()" [disabled]="locating()"><lucide-icon name="crosshair" [size]="15"/> {{locating() ? 'Finding you…' : 'Use my current location'}}</button>
        <button type="button" class="btn btn-ghost btn-sm" (click)="findAddress()" [disabled]="finding()"><lucide-icon name="map-pin" [size]="15"/> {{finding() ? 'Searching…' : 'Find my address on map'}}</button>
        @if (m.location) { <button type="button" class="btn btn-ghost btn-sm" (click)="m.location = null; acc.set(null)"><lucide-icon name="trash-2" [size]="15"/> Remove pin</button> }
        <span class="sm muted">{{m.location ? 'Pin set: ' + m.location.lat + ', ' + m.location.lng + (acc() !== null ? ' (about ' + acc() + ' m accuracy)' : '') : 'No pin yet'}}</span></div>
      <div class="field"><label for="v-ll">Paste location from Google Maps (most exact)</label>
        <div class="row" style="gap:8px"><input id="v-ll" name="pastedLocation" [ngModelOptions]="{standalone: true}" [(ngModel)]="ll" placeholder="12.971599, 77.594566  or a Google Maps link (short links work too)" autocomplete="off" (keydown.enter)="$event.preventDefault(); usePasted()"><button type="button" class="btn btn-gold btn-sm" (click)="usePasted()">Set pin</button></div>
        <span class="hint">On a computer: open maps.google.com, right-click your shop and click the numbers at the top of the menu to copy them. On a phone: press and hold on your shop, then copy the numbers. Paste them here.</span></div>
      <app-map [pick]="true" [point]="m.location" (picked)="m.location = $event; acc.set(null)"/></div>

    <div class="card sec"><h3 class="mb">Menu card</h3>
      <p class="muted sm mb">List what you offer, with prices. Customers can open it from your listing.</p>
      @for (it of m.menu; track $index; let i = $index) { <div class="mrow"><input [name]="'mn' + i" placeholder="Item or service" aria-label="Item or service" maxlength="80" [(ngModel)]="it.name"><input [name]="'mp' + i" placeholder="Price e.g. ₹500" aria-label="Price" maxlength="40" [(ngModel)]="it.price"><input [name]="'mt' + i" placeholder="Note (optional)" aria-label="Note" maxlength="160" [(ngModel)]="it.note"><button type="button" class="icb" (click)="m.menu.splice(i, 1)" aria-label="Remove item"><lucide-icon name="trash-2" [size]="16"/></button></div> }
      <button type="button" class="btn btn-ghost btn-sm" (click)="addItem()" [disabled]="m.menu.length >= 60"><lucide-icon name="plus" [size]="15"/> Add item</button></div>

    <button class="btn btn-gold btn-block save" [disabled]="busy()">{{busy() ? 'Saving…' : 'Save my details'}}</button>
    </form>

    <div class="card sec"><h3 class="mb">Change password</h3>
      <div class="grid g2"><div class="field"><label for="p-c">Current password</label><input id="p-c" type="password" name="pc2" autocomplete="current-password" [(ngModel)]="pw.current"></div><div class="field"><label for="p-n">New password</label><input id="p-n" type="password" name="pn" autocomplete="new-password" [(ngModel)]="pw.password"><span class="hint">Min 8 characters with a letter and a number</span></div></div>
      <button type="button" class="btn btn-ghost" [disabled]="pwBusy()" (click)="changePw()">{{pwBusy() ? 'Changing…' : 'Change password'}}</button></div> }
  </section>`,
  styles: [`.pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px}.pt{position:relative;aspect-ratio:1;border-radius:12px;overflow:hidden;border:1px solid var(--border)}.pt img{width:100%;height:100%;object-fit:cover}.pt .x{position:absolute;top:4px;right:4px;background:#fff}.padd{aspect-ratio:1;border:2px dashed var(--border);border-radius:12px;display:grid;place-content:center;justify-items:center;gap:4px;color:var(--muted);cursor:pointer;font-weight:700;font-size:.8rem}.padd:hover{border-color:var(--gold)}.padd.busy{opacity:.6;pointer-events:none}.vd{padding:28px 0 90px;display:grid;gap:16px;max-width:820px}.sec{padding:20px}.note{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:14px;font-size:.92rem}
  .note.warn{background:#FFF6E0;border:1px solid #F1D48A;color:#6B4E00}.note.ok{background:#E8F7EE;border:1px solid #A8DDBC;color:#14532D}
  .mrow{display:grid;grid-template-columns:2fr 1.1fr 2fr auto;gap:8px;margin-bottom:8px;align-items:center}.mrow input{min-width:0}
  @media(max-width:640px){.mrow{grid-template-columns:1fr 1fr}.mrow input:first-child{grid-column:1/-1}.mrow input:nth-child(3){grid-column:1/2}}
  .save{position:sticky;bottom:14px;box-shadow:0 8px 24px rgba(0,0,0,.18)}`] })
export class VendorDashboardPage implements OnInit, OnDestroy {
  api = inject(Api); toast = inject(ToastService); va = inject(VendorAuth);
  v = this.va.me; busy = signal(false); locating = signal(false); pwBusy = signal(false);
  m: any = { companyName: '', name: '', address: '', city: '', pincode: '', description: '', location: null, menu: [] }; pw = { current: '', password: '' };
  ngOnInit() { this.va.refresh().subscribe({ next: (v) => this.fill(v), error: (e) => this.toast.err(e) }); const cur = this.va.me(); if (cur) this.fill(cur); }
  private fill(v: any) { this.m = { companyName: v.companyName, name: v.name, address: v.address, city: v.city, pincode: v.pincode, description: v.description, location: v.location ? { ...v.location } : null, menu: (v.menu || []).map((x: any) => ({ ...x })) }; }
  pin6(v: string) { return (v || '').replace(/\D/g, '').slice(0, 6); }
  file = fileUrl; imgBusy = signal(false);
  pickImgs(e: Event) {
    const el = e.target as HTMLInputElement; const list = Array.from(el.files || []); el.value = ''; if (!list.length) return;
    const room = 6 - (this.v()?.images?.length || 0);
    if (list.length > room) return this.toast.err(`You can add ${room} more photo${room === 1 ? '' : 's'}`);
    if (list.some((f) => !/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 5 * 1024 * 1024)) return this.toast.err('Photos must be JPG, PNG or WEBP, under 5 MB each');
    const fd = new FormData(); list.forEach((f) => fd.append('images', f)); this.imgBusy.set(true);
    this.va.addImages(fd).subscribe({ next: () => { this.imgBusy.set(false); this.toast.ok('Photo added'); }, error: (e2) => { this.imgBusy.set(false); this.toast.err(e2); } });
  }
  rmImg(p: string) { this.va.removeImage(p).subscribe({ next: () => this.toast.ok('Photo removed'), error: (e) => this.toast.err(e) }); }
  addItem() { this.m.menu.push({ name: '', price: '', note: '' }); }
  // The first reading a phone or laptop gives is often rough (Wi-Fi or network based). We listen for a few seconds and keep the most accurate one.
  ngOnDestroy() { this.stopLocate(); }
  // A computer cannot know its exact place (it only knows its network, often thousands of metres off). So the pin can also be found from the typed address and pincode.
  ll = '';
  // accepts "12.97, 77.59", or a full Google Maps link containing @lat,lng, !3dlat!4dlng, or q=lat,lng
  usePasted() {
    const box = document.getElementById('v-ll') as HTMLInputElement | null; let t = (this.ll || box?.value || '').trim(); try { t = decodeURIComponent(t); } catch { /* keep as typed */ } const num = '(-?\\d{1,3}(?:\\.\\d+)?)';
    const m = t.match(new RegExp('^' + num + '\\s*[, ]\\s*' + num + '$')) || t.match(new RegExp('@' + num + ',' + num)) || t.match(new RegExp('!3d' + num + '!4d' + num)) || t.match(new RegExp('[?&](?:q|ll|query|destination)=' + num + ',' + num)) || (() => { const d = t.match(/-?\d{1,3}\.\d+/g); return d && d.length >= 2 ? [t, d[0], d[1]] : null; })();
    if (!m && /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(t)) {
      this.finding.set(true);
      this.va.resolveMapLink(t).subscribe({ next: (r) => { this.finding.set(false); this.m.location = { ...r.location }; this.acc.set(null); this.ll = ''; this.toast.ok('Pin set from your Google Maps link'); }, error: (e) => { this.finding.set(false); this.toast.err(e); } });
      return;
    }
    if (!m) return this.toast.err(/goo\.gl|maps\.app/.test(t) ? 'That link could not be read. Open it, then copy the two numbers (latitude, longitude) or the long address from the browser.' : 'Paste the two numbers, for example 12.971599, 77.594566, or a long Google Maps link.');
    const lat = +m[1], lng = +m[2];
    if (lat < 6 || lat > 37.5 || lng < 68 || lng > 98) return this.toast.err('These numbers are not in India. Check that latitude comes first, then longitude.');
    this.m.location = { lat: +lat.toFixed(6), lng: +lng.toFixed(6) }; this.acc.set(null); this.ll = ''; this.toast.ok('Pin set from the pasted location');
  }
  finding = signal(false);
  async findAddress() {
    const m = this.m; const tries = [[m.address, m.city, m.pincode].filter((x: string) => (x || '').trim()).join(', '), [m.city, m.pincode].filter((x: string) => (x || '').trim()).join(' '), m.pincode || ''].filter((x: string) => x.trim().length >= 5);
    if (!tries.length) return this.toast.err('Type your address and 6-digit pincode above first.');
    this.finding.set(true);
    try {
      for (const q of tries) {
        const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=' + encodeURIComponent(q), { headers: { Accept: 'application/json' } });
        const j: any[] = r.ok ? await r.json() : [];
        if (j[0] && isFinite(+j[0].lat) && isFinite(+j[0].lon)) {
          this.m.location = { lat: +(+j[0].lat).toFixed(6), lng: +(+j[0].lon).toFixed(6) }; this.acc.set(null);
          this.toast.ok(q === tries[0] ? 'Pin placed from your address. Drag it to your exact shop.' : 'Exact address not found. Pin placed near your area. Drag it to your shop.'); return;
        }
      }
      this.toast.err('Address not found on the map. Tap the map to place the pin.');
    } catch { this.toast.err('Could not search the map right now. Tap the map to place the pin.'); }
    finally { this.finding.set(false); }
  }
  acc = signal<number | null>(null); private watch: number | null = null; private stopT: any;
  private stopLocate() { if (this.watch !== null) { navigator.geolocation.clearWatch(this.watch); this.watch = null; } clearTimeout(this.stopT); this.locating.set(false); }
  locate() {
    if (!navigator.geolocation) return this.toast.err('This browser cannot find your location. Tap the map instead.');
    if (!window.isSecureContext) return this.toast.err('Location works only on a secure (https) page. Tap the map instead.');
    this.stopLocate(); this.locating.set(true); this.acc.set(null); let best: GeolocationPosition | null = null;
    const finish = () => {
      this.stopLocate();
      if (!best) return this.toast.err('Could not get your location. Tap the map to place the pin.');
      const a = Math.round(best.coords.accuracy);
      if (a > 500) this.toast.err(`Your device gave only an approximate place (about ${a} m). Use \"Find my address on map\" or drag the pin to your exact shop.`);
      else this.toast.ok(`Location set (accurate to about ${a} m). You can still drag the pin.`);
    };
    this.watch = navigator.geolocation.watchPosition((p) => {
      if (!best || p.coords.accuracy < best.coords.accuracy) {
        best = p; this.acc.set(Math.round(p.coords.accuracy));
        this.m.location = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) };
      }
      if (p.coords.accuracy <= 30) finish();
    }, (e) => {
      if (best) return finish();
      this.stopLocate();
      this.toast.err(e.code === 1 ? 'Location access is blocked. Tap the lock icon next to the web address, allow Location, then try again. Or tap the map.'
        : e.code === 2 ? 'Your device could not find its position. Turn on GPS or Wi-Fi, or tap the map.' : 'Finding your location took too long. Try again, or tap the map.');
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    this.stopT = setTimeout(finish, 12000);
  }
  save() {
    const m = this.m;
    if (m.companyName.trim().length < 2 || m.name.trim().length < 2 || m.address.trim().length < 5) return this.toast.err('Company name, vendor name and address are required');
    if (m.pincode && !/^[1-9]\d{5}$/.test(m.pincode)) return this.toast.err('Enter a valid 6-digit pincode');
    const menu = m.menu.filter((x: any) => (x.name || '').trim()).map((x: any) => ({ name: x.name.trim(), price: (x.price || '').trim(), note: (x.note || '').trim() }));
    this.busy.set(true);
    this.va.update({ companyName: m.companyName.trim(), name: m.name.trim(), address: m.address.trim(), city: (m.city || '').trim(), pincode: m.pincode || '', description: (m.description || '').trim(), location: m.location, menu })
      .subscribe({ next: (v) => { this.busy.set(false); this.fill(v); this.toast.ok('Your details are saved'); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
  changePw() {
    if (!this.pw.current || !/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(this.pw.password)) return this.toast.err('Enter your current password and a new one with 8+ characters, a letter and a number');
    this.pwBusy.set(true);
    this.api.post('/vendor/password', this.pw).subscribe({ next: () => { this.pwBusy.set(false); this.pw = { current: '', password: '' }; this.toast.ok('Password changed'); }, error: (e) => { this.pwBusy.set(false); this.toast.err(e); } });
  }
}
