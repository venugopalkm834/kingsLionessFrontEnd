import { Component, inject, signal, OnInit } from '@angular/core';
import { Api, ToastService, NotifySound, fileUrl, inr, toPaise, shrinkImage } from '../../core/core';
import { Confirm } from '../../shared/ui';
import { COMMON } from '../../shared/common';

/* ============ PAYMENT DETAILS (bank + UPI that users deposit into) ============ */
const blankPay = () => ({ _id: '', type: 'bank', label: '', holderName: '', bankName: '', accountNumber: '', ifsc: '', branch: '', accountType: 'current', upiId: '', note: '', active: true, qrImage: '', removeQr: false });

@Component({ standalone: true, imports: COMMON, template: `
  <div class="page-head"><div><h2>Payment details</h2><p class="muted">Bank accounts and UPI IDs shown to users on the deposit form. Users pay into one of these, then send a deposit request with the transaction ID.</p></div>
    <button type="button" class="btn btn-gold" (click)="openForm(null)"><lucide-icon name="plus" [size]="16"/> Add payment account</button></div>
  @if (loading()) { <app-skeleton [n]="2" [h]="150"/> }
  @else if (!items().length) { <div class="card"><app-empty title="No payment accounts yet" text="Add a bank account or UPI ID. Until you do, users cannot submit deposit requests."/></div> }
  @else { <div class="grid g2">@for (a of items(); track a._id) {
    <div class="card pay" [class.off]="!a.active">
      <div class="row between"><div class="ic"><lucide-icon [name]="a.type === 'upi' ? 'smartphone' : 'landmark'" [size]="20"/></div><div class="row"><span class="badge">{{a.type === 'upi' ? 'UPI' : 'Bank'}}</span><app-badge [v]="a.active ? 'active' : 'suspended'"/></div></div>
      <h3>{{a.label || (a.type === 'upi' ? a.upiId : a.bankName)}}</h3>
      @if (a.type === 'upi') { <dl class="dl"><dt>UPI ID</dt><dd class="mono">{{a.upiId}}</dd>@if (a.holderName) { <dt>Name</dt><dd>{{a.holderName}}</dd> }</dl> }
      @else { <dl class="dl"><dt>Holder</dt><dd>{{a.holderName}}</dd><dt>Bank</dt><dd>{{a.bankName}}@if (a.branch) { · {{a.branch}} }</dd><dt>Account no.</dt><dd class="mono">{{a.accountNumber}}</dd><dt>IFSC</dt><dd class="mono">{{a.ifsc}}</dd><dt>Type</dt><dd style="text-transform:capitalize">{{a.accountType}}</dd></dl> }
      @if (a.qrImage) { <img [src]="file(a.qrImage)" class="qr" alt="QR code"> }
      @if (a.note) { <p class="sm muted">{{a.note}}</p> }
      <div class="row wrap mt"><button type="button" class="btn btn-ghost btn-sm" (click)="openForm(a)"><lucide-icon name="pencil" [size]="14"/> Edit</button>
        <button type="button" class="btn btn-ghost btn-sm" (click)="toggle(a)">{{a.active ? 'Disable' : 'Enable'}}</button><button type="button" class="btn btn-danger btn-sm" (click)="remove(a)"><lucide-icon name="trash-2" [size]="14"/> Delete</button></div>
    </div> }</div> }

  <app-modal [open]="!!m" [drawer]="true" [title]="m?._id ? 'Edit payment account' : 'Add payment account'" (close)="m = null">
    @if (m) { <form (ngSubmit)="save()" novalidate>
      <div class="field"><label for="p-type">Type</label><select id="p-type" name="type" [(ngModel)]="m.type"><option value="bank">Bank account</option><option value="upi">UPI ID</option></select></div>
      <div class="field"><label for="p-label">Display name (optional)</label><input id="p-label" name="label" [(ngModel)]="m.label" maxlength="60" placeholder="e.g. Main HDFC account"></div>
      @if (m.type === 'bank') {
        <div class="field"><label for="p-holder">Account holder name</label><input id="p-holder" name="holderName" [(ngModel)]="m.holderName" maxlength="80"></div>
        <div class="grid g2"><div class="field"><label for="p-bank">Bank name</label><input id="p-bank" name="bankName" [(ngModel)]="m.bankName" maxlength="80"></div><div class="field"><label for="p-branch">Branch (optional)</label><input id="p-branch" name="branch" [(ngModel)]="m.branch" maxlength="80"></div></div>
        <div class="grid g2"><div class="field"><label for="p-acc">Account number</label><input id="p-acc" name="accountNumber" [(ngModel)]="m.accountNumber" inputmode="numeric" maxlength="18" autocomplete="off"></div>
          <div class="field"><label for="p-ifsc">IFSC code</label><input id="p-ifsc" name="ifsc" [(ngModel)]="m.ifsc" maxlength="11" style="text-transform:uppercase" autocomplete="off"></div></div>
        <div class="field"><label for="p-at">Account type</label><select id="p-at" name="accountType" [(ngModel)]="m.accountType"><option value="current">Current</option><option value="savings">Savings</option></select></div>
      } @else {
        <div class="field"><label for="p-upi">UPI ID</label><input id="p-upi" name="upiId" [(ngModel)]="m.upiId" maxlength="64" placeholder="name&#64;okbank" autocapitalize="none" autocomplete="off"></div>
        <div class="field"><label for="p-uname">Name on UPI (optional)</label><input id="p-uname" name="holderName" [(ngModel)]="m.holderName" maxlength="80"></div>
      }
      <div class="field"><label for="p-qr">QR code image (optional · PNG, JPG or WEBP · max 5 MB)</label><input id="p-qr" type="file" accept="image/png,image/jpeg,image/webp" (change)="pick($event)">
        @if (preview() || (m.qrImage && !m.removeQr)) { <img [src]="preview() || file(m.qrImage)" class="qr" alt="QR preview"> }
        @if (m._id && m.qrImage) { <label class="row sm"><input type="checkbox" name="removeQr" [(ngModel)]="m.removeQr"> Remove the current QR image</label> }</div>
      <div class="field"><label for="p-note">Note shown to users (optional)</label><textarea id="p-note" name="note" [(ngModel)]="m.note" maxlength="300" style="min-height:60px" placeholder="e.g. Pay only from your own account."></textarea></div>
      <label class="row sm mb"><input type="checkbox" name="active" [(ngModel)]="m.active"> Show this account to users</label>
      <button class="btn btn-primary btn-block" [disabled]="busy()">{{busy() ? 'Saving…' : 'Save payment account'}}</button>
    </form> }
  </app-modal>`,
  styles: [`.pay{display:grid;gap:8px;align-content:start}.pay.off{opacity:.65}.ic{width:42px;height:42px;border-radius:12px;background:var(--ink);color:var(--gold-2);display:grid;place-items:center}.qr{width:min(190px,100%);border-radius:12px;border:1px solid var(--border);background:#fff;margin-top:8px}`] })
export class AdminPaymentAccountsPage implements OnInit {
  api = inject(Api); toast = inject(ToastService); confirm = inject(Confirm); file = fileUrl; broken: Record<string, boolean> = {};
  items = signal<any[]>([]); loading = signal(true); busy = signal(false); preview = signal(''); m: any = null; qr: File | null = null;
  ngOnInit() { this.load(); }
  load() { this.api.get<any[]>('/admin/payment-accounts').subscribe({ next: (r) => { this.items.set(r); this.loading.set(false); }, error: (e) => { this.loading.set(false); this.toast.err(e); } }); }
  openForm(a: any) { this.qr = null; this.preview.set(''); this.m = a ? { ...blankPay(), ...a, removeQr: false } : blankPay(); }
  pick(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0] || null;
    if (f && (!f.type.startsWith('image/') || f.size > 5 * 1024 * 1024)) { this.toast.err('Choose an image under 5 MB'); (e.target as HTMLInputElement).value = ''; return; }
    this.qr = f; this.preview.set(f ? URL.createObjectURL(f) : '');
  }
  save() {
    const m = this.m; const t = (v: any) => String(v || '').trim();
    if (m.type === 'bank') {
      if (t(m.holderName).length < 2) return this.toast.err('Enter the account holder name');
      if (t(m.bankName).length < 2) return this.toast.err('Enter the bank name');
      if (!/^\d{9,18}$/.test(t(m.accountNumber))) return this.toast.err('Account number must be 9 to 18 digits');
      if (!/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(t(m.ifsc))) return this.toast.err('Invalid IFSC (example: HDFC0001234)');
    } else if (!/^[\w.\-]{2,64}@[A-Za-z][A-Za-z0-9]{1,30}$/.test(t(m.upiId))) return this.toast.err('Enter a valid UPI ID (example: name@okbank)');
    const fd = new FormData();
    for (const k of ['type', 'label', 'holderName', 'bankName', 'accountNumber', 'ifsc', 'branch', 'accountType', 'upiId', 'note']) fd.append(k, t(m[k]));
    fd.append('active', String(!!m.active)); fd.append('removeQr', String(!!m.removeQr)); if (this.qr) fd.append('qr', this.qr);
    this.busy.set(true);
    const req = m._id ? this.api.put<any>('/admin/payment-accounts/' + m._id, fd) : this.api.post<any>('/admin/payment-accounts', fd);
    req.subscribe({ next: () => { this.busy.set(false); this.m = null; this.toast.ok('Payment account saved'); this.load(); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
  toggle(a: any) { this.api.patch('/admin/payment-accounts/' + a._id + '/toggle').subscribe({ next: () => this.load(), error: (e) => this.toast.err(e) }); }
  async remove(a: any) {
    if (!(await this.confirm.ask('Delete this payment account?', 'Past deposit requests keep their record. Users will no longer see this account.', true))) return;
    this.api.del('/admin/payment-accounts/' + a._id).subscribe({ next: () => { this.toast.ok('Deleted'); this.load(); }, error: (e) => this.toast.err(e) });
  }
}

/* ============ BANNERS (landing page) ============ */
@Component({ standalone: true, imports: COMMON, template: `
  <div class="page-head"><div><h2>Banners</h2><p class="muted">Images shown in a slider at the very top of the user landing page. Best size: 1600 × 600 px (wide). Lowest order number is shown first.</p></div>
    <button type="button" class="btn btn-gold" (click)="openForm(null)"><lucide-icon name="plus" [size]="16"/> Upload banner</button></div>
  @if (loading()) { <app-skeleton [n]="2" [h]="150"/> }
  @else if (!items().length) { <div class="card"><app-empty title="No banners yet" text="Upload an image to show it on the landing page."/></div> }
  @else { <div class="grid g2">@for (b of items(); track b._id) {
    <div class="card bn" [class.off]="!b.active"><img [src]="file(b.image)" alt="" class="bimg" (error)="broken[b._id] = true">@if (broken[b._id]) { <p class="sm" style="color:var(--danger);margin:0">The picture file is missing on the server. Press Edit and choose the image again.</p> }
      <div class="row between"><div><b>{{b.title || 'Untitled banner'}}</b><div class="sm muted">{{b.subtitle}}</div>@if (b.link) { <div class="sm muted">{{b.link}}</div> }</div><app-badge [v]="b.active ? 'active' : 'suspended'"/></div>
      <div class="row wrap mt"><span class="sm muted">Order {{b.order}}</span><div class="grow"></div><button type="button" class="btn btn-ghost btn-sm" (click)="openForm(b)"><lucide-icon name="pencil" [size]="14"/> Edit</button>
        <button type="button" class="btn btn-ghost btn-sm" (click)="toggle(b)">{{b.active ? 'Hide' : 'Show'}}</button><button type="button" class="btn btn-danger btn-sm" (click)="remove(b)"><lucide-icon name="trash-2" [size]="14"/> Delete</button></div>
    </div> }</div> }

  <app-modal [open]="!!m" [drawer]="true" [title]="m?._id ? 'Edit banner' : 'Upload banner'" (close)="m = null">
    @if (m) { <form (ngSubmit)="save()" novalidate>
      <div class="field"><label for="b-img">Banner image {{m._id ? '(leave empty to keep the current one)' : ''}}</label><input id="b-img" type="file" accept="image/png,image/jpeg,image/webp" (change)="pick($event)">
        @if (preview() || m.image) { <img [src]="preview() || file(m.image)" class="bimg" alt="Banner preview"> }</div>
      <div class="field"><label for="b-t">Title (optional)</label><input id="b-t" name="title" [(ngModel)]="m.title" maxlength="80"></div>
      <div class="field"><label for="b-s">Sub-title (optional)</label><input id="b-s" name="subtitle" [(ngModel)]="m.subtitle" maxlength="160"></div>
      <div class="field"><label for="b-l">Link when clicked (optional)</label><input id="b-l" name="link" [(ngModel)]="m.link" maxlength="300" placeholder="https://…" autocapitalize="none"></div>
      @if (m._id) { <div class="field"><label for="b-o">Order</label><input id="b-o" type="number" name="order" [(ngModel)]="m.order" min="0"></div> }
      <label class="row sm mb"><input type="checkbox" name="active" [(ngModel)]="m.active"> Show on the landing page</label>
      @if (saveErr()) { <p class="err-t" role="alert" style="margin:0 0 10px;font-weight:600">{{saveErr()}}</p> }
      <button class="btn btn-primary btn-block" [disabled]="busy()">{{busy() ? 'Saving…' : 'Save banner'}}</button>
    </form> }
  </app-modal>`,
  styles: [`.bn{display:grid;gap:10px;align-content:start}.bn.off{opacity:.65}.bimg{width:100%;aspect-ratio:16/6;object-fit:cover;border-radius:12px;border:1px solid var(--border);background:#111}`] })
export class AdminBannersPage implements OnInit {
  api = inject(Api); toast = inject(ToastService); confirm = inject(Confirm); file = fileUrl;
  broken: Record<string, boolean> = {}; items = signal<any[]>([]); loading = signal(true); busy = signal(false); preview = signal(''); saveErr = signal(''); m: any = null; img: File | null = null;
  ngOnInit() { this.load(); }
  load() { this.api.get<any[]>('/admin/banners').subscribe({ next: (r) => { this.items.set(r); this.loading.set(false); }, error: (e) => { this.loading.set(false); this.toast.err(e); } }); }
  openForm(b: any) { this.img = null; this.preview.set(''); this.saveErr.set(''); this.m = b ? { ...b } : { _id: '', image: '', title: '', subtitle: '', link: '', order: 0, active: true }; }
  async pick(e: Event) {
    const el = e.target as HTMLInputElement; let f = el.files?.[0] || null;
    if (f && !f.type.startsWith('image/')) { this.toast.err('Choose an image file (JPG, PNG or WEBP)'); el.value = ''; return; }
    if (f) { f = await shrinkImage(f, 1600, 0.82, 800 * 1024); if (f.size > 5 * 1024 * 1024) { this.toast.err('This image is too large. Choose a smaller one.'); el.value = ''; return; } }
    this.img = f; this.preview.set(f ? URL.createObjectURL(f) : '');
  }
  save() {
    const m = this.m; if (!m._id && !this.img) return this.toast.err('Choose a banner image');
    const link = String(m.link || '').trim(); if (link && !/^https?:\/\//i.test(link)) return this.toast.err('The link must start with http:// or https://');
    const fd = new FormData(); fd.append('title', String(m.title || '').trim()); fd.append('subtitle', String(m.subtitle || '').trim()); fd.append('link', link);
    fd.append('active', String(!!m.active)); fd.append('order', String(m.order || 0)); if (this.img) fd.append('image', this.img);
    this.busy.set(true); this.saveErr.set('');
    const req = m._id ? this.api.put<any>('/admin/banners/' + m._id, fd) : this.api.post<any>('/admin/banners', fd);
    req.subscribe({ next: () => { this.busy.set(false); this.m = null; this.toast.ok('Banner saved'); this.load(); }, error: (e) => { this.busy.set(false); const msg = (typeof e?.error === 'string' ? '' : e?.error?.message) || ToastService.byStatus(e?.status); this.saveErr.set(msg + ' [' + (m._id ? 'PUT' : 'POST') + ' ' + (e?.status ?? '?') + ']'); this.toast.err(msg); } });
  }
  toggle(b: any) { this.api.patch('/admin/banners/' + b._id + '/toggle').subscribe({ next: () => this.load(), error: (e) => this.toast.err(e) }); }
  async remove(b: any) {
    if (!(await this.confirm.ask('Delete this banner?', 'It will disappear from the landing page.', true))) return;
    this.api.del('/admin/banners/' + b._id).subscribe({ next: () => { this.toast.ok('Deleted'); this.load(); }, error: (e) => this.toast.err(e) });
  }
}


/* ============ NOTIFICATION SOUND (played to every user and admin when a notification arrives) ============ */
@Component({ standalone: true, imports: COMMON, template: `
  <div class="page-head"><div><h2>Notification sound</h2><p class="muted">The sound users and admins hear when a new notification arrives. Pick a built-in sound or upload your own.</p></div></div>
  @if (loading()) { <app-skeleton [n]="1" [h]="260"/> } @else {
  <div class="card">
    <h3 class="mb">Choose a sound</h3>
    @for (o of presets; track o[0]) { <div class="row between li"><label class="row" style="gap:10px;cursor:pointer"><input type="radio" name="snd" [checked]="cur().preset === o[0]" (change)="choose(o[0])"><span><b>{{o[1]}}</b><span class="muted sm"> · {{o[2]}}</span></span></label>
      <button type="button" class="btn btn-ghost btn-sm" (click)="preview(o[0])"><lucide-icon name="play" [size]="14"/> Play</button></div> }
    <div class="row between li"><label class="row" style="gap:10px;cursor:pointer"><input type="radio" name="snd" [checked]="cur().preset === 'custom'" [disabled]="!cur().custom" (change)="choose('custom')"><span><b>Your own sound</b><span class="muted sm"> · {{cur().custom ? (cur().custom.name + ' (' + kb(cur().custom.size) + ' KB)') : 'no file uploaded yet'}}</span></span></label>
      <div class="row" style="gap:6px">@if (cur().custom) { <button type="button" class="btn btn-ghost btn-sm" (click)="preview('custom')"><lucide-icon name="play" [size]="14"/> Play</button><button type="button" class="btn btn-ghost btn-sm" (click)="remove()"><lucide-icon name="trash-2" [size]="14"/> Remove</button> }</div></div>
  </div>
  <div class="card mt">
    <h3 class="mb">Upload your own</h3>
    <p class="muted sm mb">MP3, WAV, OGG or M4A, up to 600 KB. A short sound of 1–3 seconds works best. It is stored in the database, so it is kept when the site is redeployed.</p>
    <div class="row" style="gap:10px;flex-wrap:wrap"><input type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a" (change)="pick($event)"><button type="button" class="btn btn-gold" [disabled]="!file || busy()" (click)="upload()">{{busy() ? 'Uploading…' : 'Upload and use'}}</button></div>
  </div>
  <p class="muted sm mt">Sound plays only while the site is open in a browser tab, and only after the person has clicked or tapped the page once. People can mute it with the speaker button next to the bell. Changes reach open tabs the next time they reload.</p> }`,
  styles: [`.li{padding:12px 0;border-bottom:1px solid var(--border);gap:12px}.li:last-child{border:0}.mt{margin-top:16px}`] })
export class AdminSoundPage implements OnInit {
  api = inject(Api); toast = inject(ToastService); snd = inject(NotifySound);
  loading = signal(true); busy = signal(false); cur = signal<any>({ preset: 'ding', custom: null, v: 0 }); file: File | null = null;
  presets = [['ding', 'Ding-ding', 'two soft rising notes'], ['beep', 'Single beep', 'one short note'], ['chime', 'Chime', 'three notes, a longer ring'], ['coin', 'Coin', 'bright, quick, suits money alerts']];
  kb(n: number) { return Math.max(1, Math.round((n || 0) / 1024)); }
  ngOnInit() { this.api.get<any>('/admin/sound').subscribe({ next: (r) => { this.cur.set(r); this.loading.set(false); }, error: (e) => { this.loading.set(false); this.toast.err(e); } }); }
  preview(p: string) { this.snd.play(p, this.cur().v); }
  private applied(r: any) { this.cur.set(r); this.snd.cfg.set({ preset: r.preset, v: r.v }); }
  choose(p: string) { this.api.put<any>('/admin/sound', { preset: p }).subscribe({ next: (r) => { this.applied(r); this.toast.ok('Notification sound saved'); this.snd.play(r.preset, r.v); }, error: (e) => this.toast.err(e) }); }
  pick(e: Event) { const f = (e.target as HTMLInputElement).files?.[0] || null; if (f && f.size > 600 * 1024) { this.file = null; (e.target as HTMLInputElement).value = ''; return this.toast.err('That file is over 600 KB. Choose a shorter sound.'); } this.file = f; }
  upload() { if (!this.file) return; const fd = new FormData(); fd.append('file', this.file); this.busy.set(true);
    this.api.post<any>('/admin/sound/upload', fd).subscribe({ next: (r) => { this.busy.set(false); this.file = null; this.applied(r); this.toast.ok('Your sound is now the notification sound'); this.snd.play('custom', r.v); }, error: (e) => { this.busy.set(false); this.toast.err(e); } }); }
  remove() { this.api.del<any>('/admin/sound/custom').subscribe({ next: (r) => { this.applied(r); this.toast.ok('Custom sound removed'); }, error: (e) => this.toast.err(e) }); }
}

/* ============ ADMIN: vendors. New registrations wait here until approved; also the vendor wallet and commission. ============ */
@Component({ standalone: true, imports: COMMON, template: `
  <div class="page-head"><div><h2>Vendors</h2><p class="muted">Approve new vendors, credit their wallet and set their commission.</p></div></div>
  <div class="card" style="padding:14px 16px;margin-bottom:14px"><div class="grid g2">
    <div class="field"><label for="av-q">Search</label><input id="av-q" type="search" placeholder="Vendor ID, company, name, mobile, address, pincode" [(ngModel)]="q" (ngModelChange)="load()"></div>
    <div class="field"><label for="av-s">Status</label><select id="av-s" [(ngModel)]="status" (ngModelChange)="load()"><option value="">All</option><option value="pending">Waiting for approval</option><option value="active">Approved</option><option value="blocked">Blocked</option></select></div></div></div>
  @if (loading()) { <app-skeleton [n]="3" [h]="110"/> }
  @else if (!items().length) { <div class="card"><app-empty title="No vendors" text="Vendors who register from the Vendors page will appear here."/></div> }
  @else { <div class="grid g2">@for (v of items(); track v._id) {
    <article class="card" style="padding:16px 18px;display:grid;gap:6px">
      <div class="row between wrap"><h3 style="margin:0">{{v.companyName}}</h3><app-badge [v]="v.status === 'active' ? 'approved' : v.status === 'blocked' ? 'suspended' : 'pending'"/></div>
      <p class="sm muted" style="margin:0">{{v.name}} · <span class="mono">{{v.mobile}}</span> · <b class="mono">{{v.vendorId}}</b></p>
      <p class="sm" style="margin:0">{{v.address}}{{v.city ? ', ' + v.city : ''}}{{v.pincode ? ' - ' + v.pincode : ''}}</p>
      <p class="sm muted" style="margin:0">{{v.location ? 'Map location set' : 'No map location yet'}} · {{v.menu?.length || 0}} menu item(s) · {{v.images?.length || 0}} photo(s)</p>
      <p class="sm" style="margin:0">Wallet <b>{{inr(v.balance)}}</b> · Received {{inr(v.totalReceived)}} · Withdrawn {{inr(v.totalWithdrawn)}} · Commission <b>{{v.commissionPercent == null ? 'default' : v.commissionPercent + '%'}}</b></p>
      <div class="row wrap" style="gap:8px;margin-top:6px">
        @if (v.status !== 'active') { <button type="button" class="btn btn-primary btn-sm" (click)="set(v, 'active')">{{v.status === 'blocked' ? 'Unblock' : 'Approve'}}</button> }
        @if (v.status !== 'blocked') { <button type="button" class="btn btn-ghost btn-sm" (click)="set(v, 'blocked')">Block</button> }
        <button type="button" class="btn btn-gold btn-sm" (click)="openWallet(v)">Wallet</button>
        <button type="button" class="btn btn-ghost btn-sm" (click)="openComm(v)">Commission</button>
        <button type="button" class="btn btn-danger btn-sm" (click)="del(v)">Delete</button></div>
    </article> }</div> }

  <app-modal [open]="!!wv()" [title]="'Wallet · ' + (wv()?.companyName || '')" (close)="wv.set(null)">
    @if (wv(); as v) {
      <p class="muted sm mb">Balance {{inr(v.balance)}}. Credit money this vendor has earned, or deduct it. A deduction can take the balance below zero: the vendor then owes that amount, later payments first pay it off, and they cannot withdraw until it is clear.</p>
      <div class="field"><label>Action</label><select [(ngModel)]="dir"><option value="credit">Credit (add money)</option><option value="debit">Deduct (take back)</option></select></div>
      <div class="field"><label>Amount (₹)</label><input type="number" min="1" [(ngModel)]="amt"></div>
      <div class="field"><label>Reason (shown in the vendor statement)</label><input [(ngModel)]="reason" maxlength="300" placeholder="e.g. Payout for booking BKG-1234"></div>
      <button type="button" class="btn btn-primary btn-block" [disabled]="busy()" (click)="saveWallet(v)">{{busy() ? 'Saving…' : dir === 'credit' ? 'Credit wallet' : 'Deduct from wallet'}}</button> }
  </app-modal>
  <app-modal [open]="!!cv()" [title]="'Commission · ' + (cv()?.companyName || '')" (close)="cv.set(null)">
    @if (cv(); as v) {
      <p class="muted sm mb">The platform keeps this % of every withdrawal this vendor makes. Leave empty to use the default from Settings.</p>
      <div class="field"><label>Commission (%)</label><input type="number" min="0" max="100" step="0.1" [(ngModel)]="comm" placeholder="Default"></div>
      <button type="button" class="btn btn-primary btn-block" [disabled]="busy()" (click)="saveComm(v)">Save commission</button> }
  </app-modal>`})
export class AdminVendorsPage implements OnInit {
  api = inject(Api); toast = inject(ToastService); confirm = inject(Confirm); inr = inr;
  items = signal<any[]>([]); loading = signal(true); busy = signal(false); wv = signal<any>(null); cv = signal<any>(null);
  q = ''; status = ''; dir = 'credit'; amt: number | null = null; reason = ''; comm: number | null = null; private t: any;
  ngOnInit() { this.fetch(); }
  load() { clearTimeout(this.t); this.t = setTimeout(() => this.fetch(), 300); }
  fetch() { const p: any = { limit: 100 }; if (this.q.trim()) p.search = this.q.trim(); if (this.status) p.status = this.status; this.api.get<any>('/admin/vendors', p).subscribe({ next: (r) => { this.items.set(r.items || []); this.loading.set(false); }, error: (e) => { this.loading.set(false); this.toast.err(e); } }); }
  async set(v: any, status: string) {
    if (status === 'blocked' && !(await this.confirm.ask('Block this vendor?', 'They will not be able to sign in and will be hidden from users.', true))) return;
    this.api.patch<any>('/admin/vendors/' + v._id, { status }).subscribe({ next: () => { this.toast.ok('Vendor updated'); this.fetch(); }, error: (e) => this.toast.err(e) });
  }
  async del(v: any) {
    if (!(await this.confirm.ask('Delete this vendor?', 'The vendor and their menu card are removed permanently.', true))) return;
    this.api.del<any>('/admin/vendors/' + v._id).subscribe({ next: () => { this.toast.ok('Vendor deleted'); this.fetch(); }, error: (e) => this.toast.err(e) });
  }
  openWallet(v: any) { this.dir = 'credit'; this.amt = null; this.reason = ''; this.wv.set(v); }
  saveWallet(v: any) {
    const a = toPaise(this.amt); if (!a || a < 1) return this.toast.err('Enter the amount'); if (this.reason.trim().length < 3) return this.toast.err('Write a short reason');
    this.busy.set(true);
    this.api.post<any>(`/admin/vendors/${v._id}/wallet`, { direction: this.dir, amount: a, reason: this.reason.trim() }).subscribe({ next: () => { this.busy.set(false); this.wv.set(null); this.toast.ok('Vendor wallet updated'); this.fetch(); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
  openComm(v: any) { this.comm = v.commissionPercent ?? null; this.cv.set(v); }
  saveComm(v: any) {
    const c = this.comm === null || (this.comm as any) === '' ? null : Number(this.comm); if (c !== null && (isNaN(c) || c < 0 || c > 100)) return this.toast.err('Commission must be between 0 and 100');
    this.busy.set(true);
    this.api.patch<any>('/admin/vendors/' + v._id, { commissionPercent: c }).subscribe({ next: () => { this.busy.set(false); this.cv.set(null); this.toast.ok('Commission saved'); this.fetch(); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
}

/* ============ ADMIN: vendor withdrawal requests (approve after paying, or reject and the money returns to the vendor wallet) ============ */
@Component({ standalone: true, imports: COMMON, template: `
  <div class="page-head"><div><h2>Vendor withdrawals</h2><p class="muted">Pay the vendor the "Pay" amount to their bank account, then press Approve. Reject returns the money to their wallet.</p></div></div>
  <div class="card" style="padding:14px 16px;margin-bottom:14px"><div class="field" style="max-width:260px"><label for="vw-s">Status</label><select id="vw-s" [(ngModel)]="status" (ngModelChange)="fetch()"><option value="">All</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></div></div>
  @if (loading()) { <app-skeleton [n]="3" [h]="110"/> }
  @else if (!items().length) { <div class="card"><app-empty title="No withdrawal requests" text="Requests from vendors will appear here."/></div> }
  @else { <div class="tbl-wrap card"><table class="stack-m"><thead><tr><th>Date</th><th>Vendor</th><th>Amount</th><th>Commission</th><th>Pay</th><th>Bank</th><th>Passbook</th><th>Status</th><th>Actions</th></tr></thead><tbody>
    @for (w of items(); track w._id) { <tr><td data-l="Date">{{w.createdAt | date:'d MMM y, h:mm a'}}</td><td data-l="Vendor">{{w.vendor?.companyName}}<div class="sm muted">{{w.vendor?.vendorId}} · {{w.vendor?.mobile}}</div></td>
      <td data-l="Amount">{{inr(w.amount)}}</td><td data-l="Commission">{{inr(w.commission)}} ({{w.commissionPercent}}%)</td><td data-l="Pay"><b>{{inr(w.net)}}</b></td>
      <td data-l="Bank">@if (w.bank) { {{w.bank.bankName}} <span class="mono">{{w.bank.masked}}</span><div class="sm muted">{{w.bank.holderName}} · {{w.bank.ifsc}}</div> }</td>
      <td data-l="Passbook">@if (w.bank?.passbook) { <a [href]="file(w.bank.passbook)" target="_blank" rel="noopener">View</a> } @else { <span class="muted">Not added</span> }</td>
      <td data-l="Status"><app-badge [v]="w.status"/>@if (w.remarks) { <div class="sm muted">{{w.remarks}}</div> }</td>
      <td data-l="Actions"><div class="row wrap" style="gap:6px">@if (w.status === 'pending') { <button type="button" class="btn btn-ok btn-sm" (click)="decide(w, 'approved')">Approve</button><button type="button" class="btn btn-danger btn-sm" (click)="decide(w, 'rejected')">Reject</button> }
        <button type="button" class="btn btn-ghost btn-sm" (click)="reveal(w)">Show account no.</button></div></td></tr> }</tbody></table></div> }
  <app-modal [open]="!!acct()" title="Bank account" (close)="acct.set(null)">
    @if (acct(); as a) { <div class="kv"><div><span class="muted">Vendor</span> {{a.owner}}</div><div><span class="muted">Holder</span> {{a.holderName}}</div><div><span class="muted">Bank</span> {{a.bankName}} ({{a.type}})</div><div><span class="muted">Account no.</span> <b class="mono">{{a.accountNumber}}</b></div><div><span class="muted">IFSC</span> <b class="mono">{{a.ifsc}}</b></div></div>
      <p class="hint" style="margin-top:10px">Viewing the full number is recorded in the audit log.</p> }
  </app-modal>
  <app-modal [open]="!!rej()" title="Reject withdrawal" (close)="rej.set(null)">
    <div class="field"><label>Reason (the vendor will see this)</label><input [(ngModel)]="why" maxlength="300"></div>
    <button type="button" class="btn btn-danger btn-block" [disabled]="busy()" (click)="doReject()">Reject and return money</button>
  </app-modal>`})
export class AdminVendorWithdrawalsPage implements OnInit {
  api = inject(Api); toast = inject(ToastService); confirm = inject(Confirm); inr = inr; file = fileUrl;
  items = signal<any[]>([]); loading = signal(true); busy = signal(false); acct = signal<any>(null); rej = signal<any>(null); status = 'pending'; why = '';
  ngOnInit() { this.fetch(); }
  fetch() { const p: any = { limit: 100 }; if (this.status) p.status = this.status; this.api.get<any>('/admin/vendor-withdrawals', p).subscribe({ next: (r) => { this.items.set(r.items || []); this.loading.set(false); }, error: (e) => { this.loading.set(false); this.toast.err(e); } }); }
  async decide(w: any, status: string) {
    if (status === 'rejected') { this.why = ''; this.rej.set(w); return; }
    if (!(await this.confirm.ask('Approve this withdrawal?', `Confirm you have paid ${inr(w.net)} to ${w.vendor?.companyName}.`, false))) return;
    this.send(w, 'approved');
  }
  doReject() { const w = this.rej(); if (!this.why.trim()) return this.toast.err('Write the reason'); this.send(w, 'rejected', this.why.trim()); }
  private send(w: any, status: string, remarks?: string) {
    this.busy.set(true);
    this.api.patch<any>('/admin/vendor-withdrawals/' + w._id, { status, remarks }).subscribe({ next: () => { this.busy.set(false); this.rej.set(null); this.toast.ok(status === 'approved' ? 'Approved' : 'Rejected, money returned'); this.fetch(); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
  reveal(w: any) { this.api.get<any>(`/admin/vendor-withdrawals/${w._id}/reveal`).subscribe({ next: (r) => this.acct.set(r), error: (e) => this.toast.err(e) }); }
}

/* ============ ADMIN: partner withdrawal requests (approve after paying, or reject and the money returns to the partner wallet) ============ */
@Component({ standalone: true, imports: COMMON, template: `
  <div class="page-head"><div><h2>Partner withdrawals</h2><p class="muted">Pay the partner the "Pay" amount to their bank account, then press Approve. Reject returns the money to their wallet.</p></div></div>
  <div class="card" style="padding:14px 16px;margin-bottom:14px"><div class="field" style="max-width:260px"><label for="pw-s">Status</label><select id="pw-s" [(ngModel)]="status" (ngModelChange)="fetch()"><option value="">All</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></div></div>
  @if (loading()) { <app-skeleton [n]="3" [h]="110"/> }
  @else if (!items().length) { <div class="card"><app-empty title="No withdrawal requests" text="Requests from partners will appear here."/></div> }
  @else { <div class="tbl-wrap card"><table class="stack-m"><thead><tr><th>Date</th><th>Partner</th><th>Amount</th><th>Commission</th><th>Pay</th><th>Bank</th><th>Passbook</th><th>Status</th><th>Actions</th></tr></thead><tbody>
    @for (w of items(); track w._id) { <tr><td data-l="Date">{{w.createdAt | date:'d MMM y, h:mm a'}}</td><td data-l="Partner">{{w.partner?.businessName || w.partner?.name}}<div class="sm muted">{{w.partner?.partnerId}} · {{w.partner?.mobile}}</div></td>
      <td data-l="Amount">{{inr(w.amount)}}</td><td data-l="Commission">{{inr(w.commission)}} ({{w.commissionPercent}}%)</td><td data-l="Pay"><b>{{inr(w.net)}}</b></td>
      <td data-l="Bank">@if (w.bank) { {{w.bank.bankName}} <span class="mono">{{w.bank.masked}}</span><div class="sm muted">{{w.bank.holderName}} · {{w.bank.ifsc}}</div> }</td>
      <td data-l="Passbook">@if (w.bank?.passbook) { <a [href]="file(w.bank.passbook)" target="_blank" rel="noopener">View</a> } @else { <span class="muted">Not added</span> }</td>
      <td data-l="Status"><app-badge [v]="w.status"/>@if (w.remarks) { <div class="sm muted">{{w.remarks}}</div> }</td>
      <td data-l="Actions"><div class="row wrap" style="gap:6px">@if (w.status === 'pending') { <button type="button" class="btn btn-ok btn-sm" (click)="decide(w, 'approved')">Approve</button><button type="button" class="btn btn-danger btn-sm" (click)="decide(w, 'rejected')">Reject</button> }
        <button type="button" class="btn btn-ghost btn-sm" (click)="reveal(w)">Show account no.</button></div></td></tr> }</tbody></table></div> }
  <app-modal [open]="!!acct()" title="Bank account" (close)="acct.set(null)">
    @if (acct(); as a) { <div class="kv"><div><span class="muted">Partner</span> {{a.owner}}</div><div><span class="muted">Holder</span> {{a.holderName}}</div><div><span class="muted">Bank</span> {{a.bankName}} ({{a.type}})</div><div><span class="muted">Account no.</span> <b class="mono">{{a.accountNumber}}</b></div><div><span class="muted">IFSC</span> <b class="mono">{{a.ifsc}}</b></div></div>
      <p class="hint" style="margin-top:10px">Viewing the full number is recorded in the audit log.</p> }
  </app-modal>
  <app-modal [open]="!!rej()" title="Reject withdrawal" (close)="rej.set(null)">
    <div class="field"><label>Reason (the partner will see this)</label><input [(ngModel)]="why" maxlength="300"></div>
    <button type="button" class="btn btn-danger btn-block" [disabled]="busy()" (click)="doReject()">Reject and return money</button>
  </app-modal>`})
export class AdminPartnerWithdrawalsPage implements OnInit {
  api = inject(Api); toast = inject(ToastService); confirm = inject(Confirm); inr = inr; file = fileUrl;
  items = signal<any[]>([]); loading = signal(true); busy = signal(false); acct = signal<any>(null); rej = signal<any>(null); status = 'pending'; why = '';
  ngOnInit() { this.fetch(); }
  fetch() { const p: any = { limit: 100 }; if (this.status) p.status = this.status; this.api.get<any>('/admin/partner-withdrawals', p).subscribe({ next: (r) => { this.items.set(r.items || []); this.loading.set(false); }, error: (e) => { this.loading.set(false); this.toast.err(e); } }); }
  async decide(w: any, status: string) {
    if (status === 'rejected') { this.why = ''; this.rej.set(w); return; }
    if (!(await this.confirm.ask('Approve this withdrawal?', `Confirm you have paid ${inr(w.net)} to ${w.partner?.businessName || w.partner?.name}.`, false))) return;
    this.send(w, 'approved');
  }
  doReject() { const w = this.rej(); if (!this.why.trim()) return this.toast.err('Write the reason'); this.send(w, 'rejected', this.why.trim()); }
  private send(w: any, status: string, remarks?: string) {
    this.busy.set(true);
    this.api.patch<any>('/admin/partner-withdrawals/' + w._id, { status, remarks }).subscribe({ next: () => { this.busy.set(false); this.rej.set(null); this.toast.ok(status === 'approved' ? 'Approved' : 'Rejected, money returned'); this.fetch(); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
  reveal(w: any) { this.api.get<any>(`/admin/partner-withdrawals/${w._id}/reveal`).subscribe({ next: (r) => this.acct.set(r), error: (e) => this.toast.err(e) }); }
}

/* ============ ADMIN: partners. Approve new partners, see every partner's businesses and their totals. ============ */
@Component({ standalone: true, imports: COMMON, template: `
  <div class="page-head"><div><h2>Partners</h2><p class="muted">Approve new partners and see the businesses each partner has listed.</p></div></div>
  @if (summary(); as s) {
    <div class="pstats">
      <div class="ps"><b>{{s.partners}}</b><span>Partners</span></div><div class="ps"><b>{{s.pending}}</b><span>Waiting for approval</span></div><div class="ps"><b>{{s.approved}}</b><span>Approved</span></div><div class="ps"><b>{{s.blocked}}</b><span>Blocked</span></div>
      <div class="ps"><b>{{s.businesses}}</b><span>Total businesses</span></div><div class="ps"><b>{{s.activeBusinesses}}</b><span>Live businesses</span></div>
      <div class="ps"><b>{{s.bookings || 0}}</b><span>Partner bookings</span></div><div class="ps"><b>{{s.completedBookings || 0}}</b><span>Completed bookings</span></div><div class="ps"><b>{{money(s.bookingValue || 0)}}</b><span>Completed job value</span></div>
      <div class="ps"><b>{{s.orders || 0}}</b><span>Product orders</span></div><div class="ps"><b>{{money(s.orderValue || 0)}}</b><span>Product sales</span></div><div class="ps"><b>{{s.pendingWithdrawals || 0}}</b><span>Withdrawals waiting</span></div></div>
    @if (s.categories?.length) { <div class="pchips">@for (c of s.categories; track c.name) { <span class="pchip">{{c.name}} · {{c.count}}</span> }</div> } }
  <div class="card" style="padding:14px 16px;margin:14px 0"><div class="grid g2">
    <div class="field"><label for="ap-q">Search</label><input id="ap-q" type="search" placeholder="Partner ID, name, business, mobile, city, pincode" [(ngModel)]="q" (ngModelChange)="load()"></div>
    <div class="field"><label for="ap-s">Status</label><select id="ap-s" [(ngModel)]="status" (ngModelChange)="load()"><option value="">All</option><option value="pending">Waiting for approval</option><option value="active">Approved</option><option value="blocked">Blocked</option></select></div></div></div>
  @if (loading()) { <app-skeleton [n]="3" [h]="130"/> }
  @else if (!items().length) { <div class="card"><app-empty title="No partners" text="Partners who register from the Partners page will appear here."/></div> }
  @else { <div class="grid g2">@for (p of items(); track p._id) {
    <article class="card" style="padding:16px 18px;display:grid;gap:6px">
      <div class="row between wrap"><h3 style="margin:0">{{p.businessName || p.name}}</h3><app-badge [v]="p.status === 'active' ? 'approved' : p.status === 'blocked' ? 'suspended' : 'pending'"/></div>
      <p class="sm muted" style="margin:0">{{p.name}} · <span class="mono">{{p.mobile}}</span> · <b class="mono">{{p.partnerId}}</b>@if (p.email) { · {{p.email}} }</p>
      <p class="sm" style="margin:0">{{p.address}}{{p.city ? ', ' + p.city : ''}}{{p.pincode ? ' - ' + p.pincode : ''}}</p>
      <p class="sm" style="margin:0">Registered {{p.createdAt | date:'mediumDate'}}</p>
      <div class="tot"><div><b>{{p.totals?.businesses || 0}}</b><span>Businesses</span></div><div><b>{{p.totals?.active || 0}}</b><span>Live</span></div><div><b>{{p.totals?.inactive || 0}}</b><span>Off</span></div><div><b>{{p.totals?.hidden || 0}}</b><span>Hidden</span></div><div><b>{{p.totals?.enterprises || 0}}/{{p.totals?.services || 0}}</b><span>Ent./Serv.</span></div><div><b>{{p.totals?.photos || 0}}</b><span>Photos</span></div></div>
      <div class="tot t4"><div><b>{{(p.totals?.bookings?.total || 0)}}</b><span>Bookings</span></div><div><b>{{(p.totals?.bookings?.pending || 0)}}</b><span>New</span></div><div><b>{{(p.totals?.bookings?.completed || 0)}}</b><span>Completed</span></div><div><b>{{money(p.totals?.bookings?.value)}}</b><span>Job value</span></div></div>
      <div class="tot t4"><div><b>{{p.totals?.products || 0}}</b><span>Products</span></div><div><b>{{p.totals?.orders?.total || 0}}</b><span>Orders</span></div><div><b>{{money(p.totals?.orders?.value)}}</b><span>Sales</span></div><div><b>{{money(p.totals?.wallet?.balance)}}</b><span>Wallet</span></div></div>
      <div class="tot t4"><div><b>{{money(p.totals?.wallet?.totalReceived)}}</b><span>Received</span></div><div><b>{{money(p.totals?.wallet?.totalWithdrawn)}}</b><span>Withdrawn</span></div><div><b>{{p.commissionPercent ?? 'Default'}}{{p.commissionPercent != null ? '%' : ''}}</b><span>Commission</span></div><div><b>{{p.totals?.orders?.new || 0}}</b><span>New orders</span></div></div>
      @if (p.totals?.categories?.length) { <div class="pchips">@for (c of (p.totals?.categories || []); track c.name) { <span class="pchip">{{c.name}} · {{c.count}}</span> }</div> }
      <div class="row wrap" style="gap:8px;margin-top:6px">
        <button type="button" class="btn btn-gold btn-sm" (click)="open(p)">View businesses</button>
        <button type="button" class="btn btn-ghost btn-sm" (click)="openWallet(p)">Wallet</button><button type="button" class="btn btn-ghost btn-sm" (click)="openComm(p)">Commission</button>
        @if (p.status !== 'active') { <button type="button" class="btn btn-primary btn-sm" (click)="set(p, 'active')">{{p.status === 'blocked' ? 'Unblock' : 'Approve'}}</button> }
        @if (p.status !== 'blocked') { <button type="button" class="btn btn-ghost btn-sm" (click)="set(p, 'blocked')">{{p.status === 'pending' ? 'Reject' : 'Block'}}</button> }
        <button type="button" class="btn btn-danger btn-sm" (click)="del(p)">Delete</button></div>
    </article> }</div> }

  <app-modal [open]="!!det()" [title]="(det()?.partner?.businessName || det()?.partner?.name || '') + ' · businesses'" (close)="det.set(null)">
    @if (det(); as d) {
      <p class="sm muted mb"><b class="mono">{{d.partner.partnerId}}</b> · {{d.partner.name}} · {{d.partner.mobile}}{{d.partner.email ? ' · ' + d.partner.email : ''}}<br>{{d.partner.address}}{{d.partner.city ? ', ' + d.partner.city : ''}}{{d.partner.pincode ? ' - ' + d.partner.pincode : ''}}</p>
      <div class="tot mb"><div><b>{{d.summary.total}}</b><span>Businesses</span></div><div><b>{{d.summary.active}}</b><span>Live</span></div><div><b>{{d.summary.inactive}}</b><span>Off</span></div><div><b>{{d.summary.hidden}}</b><span>Hidden</span></div><div><b>{{d.summary.enterprises}}/{{d.summary.services}}</b><span>Ent./Serv.</span></div><div><b>{{d.summary.photos}}</b><span>Photos</span></div></div>
      <div class="tot t4 mb"><div><b>{{(d.summary?.bookings?.total || 0)}}</b><span>Bookings</span></div><div><b>{{(d.summary?.bookings?.pending || 0)}}</b><span>New</span></div><div><b>{{(d.summary?.bookings?.completed || 0)}}</b><span>Completed</span></div><div><b>{{money(d.summary?.bookings?.value)}}</b><span>Job value</span></div></div>
      @if (!d.businesses.length) { <p class="muted">This partner has not added any business yet.</p> }
      @for (b of d.businesses; track b.id) {
        <div class="bd">
          @if (b.images.length) { <div class="ph">@for (im of b.images; track im) { <a [href]="file(im)" target="_blank" rel="noopener"><img [src]="file(im)" [alt]="b.name"></a> }</div> }
          <div class="row between wrap"><b>{{b.name}}</b><span class="sm muted">{{b.hidden ? 'Hidden by admin' : b.status === 'active' ? 'Live' : 'Switched off'}}</span></div>
          <p class="sm muted" style="margin:0">{{b.kind === 'enterprise' ? 'Enterprise' : 'Service'}} · {{b.category}} · <span class="mono">{{b.businessId}}</span> · added {{b.createdAt | date:'mediumDate'}}</p>
          @if (b.description) { <p class="sm" style="margin:0">{{b.description}}</p> }
          @if (b.offerings.length) { <p class="sm" style="margin:0"><b>Offers:</b> {{b.offerings.join(', ')}}</p> }
          <p class="sm" style="margin:0">{{b.address}}{{b.city ? ', ' + b.city : ''}}{{b.pincode ? ' - ' + b.pincode : ''}}</p>
          <p class="sm" style="margin:0">Call {{b.contactMobile}}{{b.whatsapp ? ' · WhatsApp ' + b.whatsapp : ''}}{{b.email ? ' · ' + b.email : ''}}{{b.website ? ' · ' + b.website : ''}}</p>
          @if (b.hours || b.priceInfo || b.establishedYear || b.teamSize) { <p class="sm muted" style="margin:0">{{b.hours}}{{b.hours && b.priceInfo ? ' · ' : ''}}{{b.priceInfo}}{{b.establishedYear ? ' · Since ' + b.establishedYear : ''}}{{b.teamSize ? ' · Team of ' + b.teamSize : ''}}</p> }
          @if (b.hidden && b.hiddenReason) { <p class="sm" style="margin:0;color:#B42318">Hidden: {{b.hiddenReason}}</p> }
          <div class="row wrap" style="gap:8px;margin-top:4px">
            @if (!b.hidden) { <input class="grow" style="min-width:160px" placeholder="Reason for hiding (optional)" [(ngModel)]="reasons[b.id]"> <button type="button" class="btn btn-ghost btn-sm" (click)="hide(b, true)">Hide from customers</button> }
            @else { <button type="button" class="btn btn-primary btn-sm" (click)="hide(b, false)">Show again</button> }</div>
        </div> }
      <h4 style="margin:14px 0 6px">Bookings for this partner</h4>
      @if (!(d.bookings || []).length) { <p class="muted sm">No bookings yet.</p> }
      @for (k of (d.bookings || []); track k.id) { <div class="bd"><div class="row between wrap"><b class="mono">{{k.bookingId}}</b><span class="sm muted">{{k.status.replace('_', ' ')}}</span></div><p class="sm" style="margin:0">{{k.businessName}} · {{k.customerName}} · {{k.mobile}}</p><p class="sm muted" style="margin:0">For {{k.preferredDate | date:'mediumDate'}}{{k.amount ? ' · ' + money(k.amount) : ''}}</p></div> }
      <h4 style="margin:14px 0 6px">Product orders</h4>
      @if (!(d.orders || []).length) { <p class="muted sm">No product orders yet.</p> }
      @for (o of (d.orders || []); track o.id) { <div class="bd"><div class="row between wrap"><b class="mono">{{o.orderId}}</b><span class="sm muted">{{o.status}}</span></div><p class="sm" style="margin:0">{{o.customerName}} · {{o.mobile}} · <b>{{money(o.total)}}</b></p><p class="sm muted" style="margin:0">{{o.items}}</p>
        @if (o.status === 'new' || o.status === 'accepted' || o.status === 'ready') { <div class="row wrap" style="gap:8px"><input class="grow" style="min-width:160px" placeholder="Reason for cancelling" [(ngModel)]="reasons[o.id]"><button type="button" class="btn btn-danger btn-sm" (click)="cancelOrder(o)">Cancel and refund customer</button></div> }</div> }
      <h4 style="margin:14px 0 6px">Wallet statement</h4>
      @if (!(d.transactions || []).length) { <p class="muted sm">No wallet activity yet.</p> }
      @for (t of (d.transactions || []); track t._id) { <div class="row between wrap sm" style="padding:4px 0;border-bottom:1px dashed var(--border)"><span>{{t.createdAt | date:'d MMM, h:mm a'}} · {{t.type}} <span class="muted">{{t.note}}</span></span><b>{{money(t.amount)}}</b></div> } }
  </app-modal>

  <app-modal [open]="!!wv()" [title]="'Wallet · ' + (wv()?.businessName || wv()?.name || '')" (close)="wv.set(null)">
    @if (wv(); as v) {
      <p class="muted sm mb">Balance {{money(v.totals?.wallet?.balance || v.balance || 0)}}. Credit or deduct money. A deduction can take the balance below zero: the partner then owes that amount, later payments first pay it off, and they cannot withdraw until it is clear. Every change is in the statement and the audit log.</p>
      <div class="field"><label>Action</label><select [(ngModel)]="dir"><option value="credit">Credit (add money)</option><option value="debit">Deduct (take back)</option></select></div>
      <div class="field"><label>Amount (₹)</label><input type="number" min="1" [(ngModel)]="amt"></div>
      <div class="field"><label>Reason (shown in the partner statement)</label><input [(ngModel)]="reason" maxlength="300"></div>
      <button type="button" class="btn btn-primary btn-block" [disabled]="busy()" (click)="saveWallet(v)">{{busy() ? 'Saving…' : dir === 'credit' ? 'Credit wallet' : 'Deduct from wallet'}}</button> }
  </app-modal>
  <app-modal [open]="!!cv()" [title]="'Commission · ' + (cv()?.businessName || cv()?.name || '')" (close)="cv.set(null)">
    @if (cv(); as v) {
      <p class="muted sm mb">The platform keeps this % of every withdrawal this partner makes. Leave empty to use the default from Settings.</p>
      <div class="field"><label>Commission (%)</label><input type="number" min="0" max="100" step="0.1" [(ngModel)]="comm" placeholder="Default"></div>
      <button type="button" class="btn btn-primary btn-block" [disabled]="busy()" (click)="saveComm(v)">Save commission</button> }
  </app-modal>`,
  styles: [`.pstats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}.ps{background:#fff;border:1px solid var(--border);border-radius:14px;padding:12px 14px;display:grid}.ps b{font-size:1.4rem}.ps span{color:var(--muted);font-size:.8rem}
  .pchips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.pchip{background:var(--bg);border:1px solid var(--border);padding:3px 10px;border-radius:99px;font-size:.78rem;font-weight:600}
  .tot.t4{grid-template-columns:repeat(4,minmax(0,1fr))}.tot{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;margin-top:4px}.tot div{background:var(--bg);border-radius:10px;padding:8px 6px;text-align:center;display:grid}.tot b{font-size:1.05rem}.tot span{font-size:.68rem;color:var(--muted)}
  .bd{border:1px solid var(--border);border-radius:14px;padding:12px;display:grid;gap:5px;margin-bottom:10px}.ph{display:flex;gap:6px;overflow-x:auto}.ph img{height:70px;width:96px;object-fit:cover;border-radius:10px}
  @media(max-width:560px){.tot{grid-template-columns:repeat(3,minmax(0,1fr))}}`] })
export class AdminPartnersPage implements OnInit {
  api = inject(Api); toast = inject(ToastService); confirm = inject(Confirm); file = fileUrl; money = inr;
  items = signal<any[]>([]); summary = signal<any>(null); loading = signal(true); det = signal<any>(null); q = ''; status = ''; reasons: Record<string, string> = {}; private t: any;
  ngOnInit() { this.fetch(); }
  load() { clearTimeout(this.t); this.t = setTimeout(() => this.fetch(), 300); }
  fetch() { const p: any = { limit: 100 }; if (this.q.trim()) p.search = this.q.trim(); if (this.status) p.status = this.status; this.api.get<any>('/admin/partners', p).subscribe({ next: (r) => { this.items.set(r.items || []); this.summary.set(r.summary); this.loading.set(false); }, error: (e) => { this.loading.set(false); this.toast.err(e); } }); }
  open(p: any) { this.api.get<any>('/admin/partners/' + p._id).subscribe({ next: (d) => this.det.set(d), error: (e) => this.toast.err(e) }); }
  async set(p: any, status: string) {
    if (status === 'blocked' && !(await this.confirm.ask(p.status === 'pending' ? 'Reject this partner?' : 'Block this partner?', 'They will not be able to sign in, and their businesses are hidden from customers.', true))) return;
    this.api.patch<any>('/admin/partners/' + p._id, { status }).subscribe({ next: () => { this.toast.ok('Partner updated'); this.fetch(); }, error: (e) => this.toast.err(e) });
  }
  async del(p: any) {
    if (!(await this.confirm.ask('Delete this partner?', 'The partner and all their businesses and photos are removed permanently.', true))) return;
    this.api.del<any>('/admin/partners/' + p._id).subscribe({ next: () => { this.toast.ok('Partner deleted'); this.fetch(); }, error: (e) => this.toast.err(e) });
  }
  busy = signal(false); wv = signal<any>(null); cv = signal<any>(null); dir = 'credit'; amt: number | null = null; reason = ''; comm: number | null = null;
  openWallet(p: any) { this.dir = 'credit'; this.amt = null; this.reason = ''; this.wv.set(p); }
  saveWallet(p: any) {
    const a = toPaise(this.amt); if (!a || a < 1) return this.toast.err('Enter the amount'); if (this.reason.trim().length < 3) return this.toast.err('Write a short reason');
    this.busy.set(true);
    this.api.post<any>(`/admin/partners/${p._id}/wallet`, { direction: this.dir, amount: a, reason: this.reason.trim() }).subscribe({ next: () => { this.busy.set(false); this.wv.set(null); this.toast.ok('Partner wallet updated'); this.fetch(); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
  openComm(p: any) { this.comm = p.commissionPercent ?? null; this.cv.set(p); }
  saveComm(p: any) {
    const c = this.comm === null || (this.comm as any) === '' ? null : Number(this.comm); if (c !== null && (isNaN(c) || c < 0 || c > 100)) return this.toast.err('Commission must be between 0 and 100');
    this.busy.set(true);
    this.api.patch<any>('/admin/partners/' + p._id, { commissionPercent: c }).subscribe({ next: () => { this.busy.set(false); this.cv.set(null); this.toast.ok('Commission saved'); this.fetch(); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
  async cancelOrder(o: any) {
    const reason = (this.reasons[o.id] || '').trim(); if (reason.length < 3) return this.toast.err('Write the reason for cancelling');
    if (!(await this.confirm.ask('Cancel this order?', 'The customer is refunded in full from the partner wallet.', true))) return;
    this.api.post<any>(`/admin/partner-orders/${o.id}/cancel`, { reason }).subscribe({ next: () => { this.toast.ok('Order cancelled and refunded'); const d = this.det(); if (d) this.open(d.partner); this.fetch(); }, error: (e) => this.toast.err(e) });
  }
  hide(b: any, hidden: boolean) {
    this.api.patch<any>('/admin/partner-businesses/' + b.id, { hidden, reason: (this.reasons[b.id] || '').trim() }).subscribe({ next: () => { this.toast.ok(hidden ? 'Hidden from customers' : 'Visible again'); const d = this.det(); if (d) this.open(d.partner); this.fetch(); }, error: (e) => this.toast.err(e) });
  }
}
