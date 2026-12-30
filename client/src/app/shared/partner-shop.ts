import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { Api, Auth, ToastService, inr, toPaise, fileUrl } from '../core/core';
import { ModalComponent } from './ui';
import { LocationPickerComponent, LatLng } from './location-picker';

/**
 * Sales window for a partner's business: the products the partner sells, an add-to-cart basket and checkout.
 * The order is paid from the customer's wallet straight into the partner's wallet, and the partner then accepts and delivers it.
 */
@Component({ selector: 'app-partner-shop', standalone: true, imports: [FormsModule, RouterLink, LucideAngularModule, ModalComponent, LocationPickerComponent], template: `
  <app-modal [open]="!!biz" [title]="done() ? 'Order placed' : step() === 'checkout' ? 'Checkout' : view() ? 'Product details' : 'Products · ' + (biz?.name || '')" (close)="close()">
    @if (biz) {
      @if (done(); as d) {
        <p style="margin:0 0 6px"><b>Your order ID is <span class="mono">{{d.orderId}}</span>.</b></p>
        <p class="muted sm">{{inr(d.total)}} was paid from your wallet to {{biz.owner || biz.name}}. They will accept and deliver it, and you get a notification at each step. You can follow it, or cancel it before it is accepted, in My orders.</p>
        <div class="row wrap" style="gap:8px"><button type="button" class="btn btn-gold" (click)="goOrders()">My orders</button><button type="button" class="btn btn-ghost" (click)="close()">Close</button></div>
      } @else if (step() === 'checkout') {
        <div class="ck">@for (l of lines(); track l.p.id) { <div class="row between ln"><span>{{l.p.name}} <span class="muted sm">× {{l.qty}}</span></span><b>{{inr(l.p.price * l.qty)}}</b></div> }
          <div class="row between ln tot"><span>Total</span><b>{{inr(total())}}</b></div></div>
        <div class="field"><label for="ps-m">Your mobile number</label><input id="ps-m" type="tel" inputmode="numeric" maxlength="10" [(ngModel)]="f.mobile" (ngModelChange)="f.mobile = digits(f.mobile)"></div>
        <div class="field"><label for="ps-a">Delivery address</label><textarea id="ps-a" style="min-height:70px" [(ngModel)]="f.address"></textarea></div>
        <div class="field"><label>Delivery location <span class="muted">(use your current location, or drop a pin)</span></label>
          <app-location-picker [(value)]="loc" [addressParts]="[f.address]" [wantAddress]="true" resolveUrl="/resolve-map-link" (addressFound)="onFound($event)"/></div>
        <div class="field"><label for="ps-n">Note for the partner <span class="muted">(optional)</span></label><textarea id="ps-n" style="min-height:56px" maxlength="300" [(ngModel)]="f.note"></textarea></div>
        <div class="wbal" [class.low]="short()"><span>Your Easy rent wallet balance</span><b class="mono">{{earned() === null ? '…' : inr(earned()!)}}</b></div>
        @if (short()) { <p class="sm" style="margin:6px 0;color:var(--danger,#b91c1c)"><b>Not enough balance.</b> You need {{inr(total() - earned()!)}} more in your Easy rent wallet. <a routerLink="/wallet" (click)="close()">Open wallet</a></p> }
        @else { <p class="muted sm">The amount is taken from your Easy rent wallet and goes straight into the partner's wallet. After paying you will have {{earned() === null ? '…' : inr(earned()! - total())}} left.</p> }
        <div class="row wrap" style="gap:8px"><button type="button" class="btn btn-gold" [disabled]="busy() || short()" (click)="place()">{{busy() ? 'Placing…' : 'Pay ' + inr(total()) + ' and place order'}}</button><button type="button" class="btn btn-ghost" (click)="step.set('shop')">Back</button></div>
      } @else {
        @if (view(); as v) {
          <div class="dt">
            <button type="button" class="back" (click)="view.set(null)">← All products</button>
            <div class="hero" (touchstart)="ts($event)" (touchend)="te($event, v)">
              @if (v.images?.length) {
                <img class="big" [src]="file(v.images[pic()])" [alt]="v.name" (click)="zoom.set(true)">
                @if (v.images.length > 1) { <button type="button" class="nv l" aria-label="Previous photo" (click)="nav(-1, v)">‹</button><button type="button" class="nv r" aria-label="Next photo" (click)="nav(1, v)">›</button><span class="cnt">{{pic() + 1}} / {{v.images.length}}</span> }
                <span class="zh"><lucide-icon name="search" [size]="13"/> Tap to zoom</span>
              } @else { <div class="big noimg2"><lucide-icon name="shopping-bag" [size]="48"/></div> }
            </div>
            @if (v.images?.length > 1) { <div class="thumbs">@for (im of v.images; track im; let i = $index) { <button type="button" [class.on]="i === pic()" [attr.aria-label]="'Photo ' + (i + 1)" (click)="pic.set(i)"><img [src]="file(im)" alt=""></button> }</div> }
            <h3 class="dn">{{v.name}}</h3>
            <div class="dp"><b class="now">{{inr(v.price)}}</b>@if (v.mrp > v.price) { <s class="muted">{{inr(v.mrp)}}</s><span class="off">{{discount(v)}}% off</span> }@if (v.unit) { <span class="muted sm">/ {{v.unit}}</span> }</div>
            @if (!v.inStock) { <p class="sm" style="margin:0;color:var(--danger,#b91c1c)"><b>Out of stock</b></p> }
            @else if (v.stock && v.stock <= 5) { <p class="sm" style="margin:0;color:#B45309"><b>Only {{v.stock}} left</b></p> }
            @else { <p class="sm" style="margin:0;color:var(--ok,#15803d)"><b>In stock</b></p> }
            @if (v.description) { <h4 class="dh">About this product</h4><p class="dd">{{v.description}}</p> }
            <div class="dm">@if (v.category) { <span>Category <b>{{v.category}}</b></span> }@if (v.productId) { <span>Product ID <b class="mono">{{v.productId}}</b></span> }<span>Sold by <b>{{biz.name}}</b></span></div>
            <p class="muted sm" style="margin:0">Paid from your wallet and sent straight to the partner. You can cancel before they accept it.</p>
            @if (v.inStock) {
              <div class="dact">
                @if (!qty(v.id)) { <button type="button" class="btn btn-ghost" (click)="add(v)"><lucide-icon name="shopping-cart" [size]="16"/> Add to cart</button><button type="button" class="btn btn-gold" (click)="buyNow(v)">Buy now</button> }
                @else { <div class="qty"><button type="button" aria-label="Less" (click)="change(v, -1)">−</button><b>{{qty(v.id)}}</b><button type="button" aria-label="More" (click)="change(v, 1)">+</button></div><button type="button" class="btn btn-gold" (click)="buyNow(v)">Buy now · {{inr(total())}}</button> }
              </div> }
            @if (count()) { <div class="bar"><div><b>{{count()}} item{{count() === 1 ? '' : 's'}}</b> · {{inr(total())}}</div><button type="button" class="btn btn-ghost-w btn-sm" (click)="view.set(null)">Keep shopping</button></div> }
          </div>
        } @else if (loading()) { <p class="muted">Loading products…</p> }
        @else if (!products().length) { <p class="muted">This partner has not listed any products yet. You can still book their service or pay them from the card.</p> }
        @else {
          <div class="pl">@for (p of products(); track p.id) {
            <div class="pr">
              @if (p.images?.length) { <img class="tap" [src]="file(p.images[0])" [alt]="p.name" loading="lazy" (click)="open(p)"> } @else { <div class="noimg tap" (click)="open(p)"><lucide-icon name="shopping-bag" [size]="22"/></div> }
              <div class="pi tap" tabindex="0" role="button" [attr.aria-label]="'View ' + p.name" (click)="open(p)" (keydown.enter)="open(p)"><b>{{p.name}}</b>
                @if (p.description) { <div class="sm muted">{{p.description}}</div> }
                <div class="pp"><b>{{inr(p.price)}}</b>@if (p.mrp > p.price) { <s class="muted sm">{{inr(p.mrp)}}</s> }@if (p.unit) { <span class="sm muted">/ {{p.unit}}</span> }</div>
                @if (!p.inStock) { <span class="sm" style="color:var(--danger,#b91c1c)">Out of stock</span> }
                @else if (p.stock && p.stock <= 5) { <span class="sm muted">Only {{p.stock}} left</span> }</div>
              <div class="pa">
                @if (!p.inStock) { }
                @else if (!qty(p.id)) { <button type="button" class="btn btn-gold btn-sm" (click)="add(p)"><lucide-icon name="shopping-cart" [size]="14"/> Add to cart</button> }
                @else { <div class="qty"><button type="button" aria-label="Less" (click)="change(p, -1)">−</button><b>{{qty(p.id)}}</b><button type="button" aria-label="More" (click)="change(p, 1)">+</button></div> }</div>
            </div> }</div>
          @if (count()) { <div class="bar"><div><b>{{count()}} item{{count() === 1 ? '' : 's'}}</b> · {{inr(total())}}</div><button type="button" class="btn btn-gold btn-sm" (click)="checkout()">Checkout</button></div> }
        } }
    }
  </app-modal>
  @if (zoom() && view(); as zv) {
    @if (zv.images?.length) { <div class="lb" role="dialog" aria-label="Product photo" (click)="zoom.set(false)" (touchstart)="ts($event)" (touchend)="te($event, zv)">
      <img [src]="file(zv.images[pic()])" [alt]="zv.name" (click)="$event.stopPropagation()">
      <button type="button" class="lx" aria-label="Close" (click)="zoom.set(false)">×</button>
      @if (zv.images.length > 1) { <button type="button" class="nv l" aria-label="Previous photo" (click)="nav(-1, zv); $event.stopPropagation()">‹</button><button type="button" class="nv r" aria-label="Next photo" (click)="nav(1, zv); $event.stopPropagation()">›</button><span class="cnt">{{pic() + 1}} / {{zv.images.length}}</span> }
    </div> } }`,
  styles: [`.pl{display:grid;gap:10px;max-height:58vh;overflow:auto}.pr{display:grid;grid-template-columns:64px 1fr auto;gap:10px;align-items:center;border:1px solid var(--border);border-radius:14px;padding:8px}
  .pr img,.noimg{width:64px;height:64px;border-radius:10px;object-fit:cover}.noimg{background:var(--bg);display:grid;place-content:center;color:var(--muted)}.pi{display:grid;gap:2px;min-width:0}.pp{display:flex;gap:6px;align-items:baseline}
  .qty{display:flex;align-items:center;gap:8px}.qty button{width:30px;height:30px;border-radius:50%;border:1px solid var(--border);background:#fff;font-size:1.1rem;cursor:pointer}
  .bar{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:12px;padding:10px 12px;background:var(--ink);color:#fff;border-radius:14px}
  .wbal{display:flex;justify-content:space-between;align-items:center;gap:10px;background:#FFF9E8;border:1px solid #F1D48A;border-radius:12px;padding:10px 12px;margin:8px 0}.wbal b{font-size:1.1rem}.wbal.low{background:#FDECEA;border-color:#F3B7AF}
  .ck{border:1px solid var(--border);border-radius:14px;padding:6px 12px;margin-bottom:12px}.ln{padding:6px 0}.tot{border-top:1px solid var(--border);font-size:1.1rem}
  .tap{cursor:pointer}.dt{display:grid;gap:10px;max-height:72vh;overflow:auto}.back{justify-self:start;background:none;border:0;font:inherit;font-weight:700;color:var(--ink);cursor:pointer;padding:2px 0}
  .hero{position:relative;border:1px solid var(--border);border-radius:16px;background:#fff;overflow:hidden}.big{display:block;width:100%;aspect-ratio:1/1;object-fit:contain;background:#fff;cursor:zoom-in}.noimg2{display:grid;place-content:center;color:var(--muted);background:var(--bg);cursor:default}
  .nv{position:absolute;top:50%;transform:translateY(-50%);width:38px;height:38px;border-radius:50%;border:1px solid var(--border);background:rgba(255,255,255,.92);font-size:1.5rem;line-height:1;cursor:pointer;display:grid;place-content:center}.nv.l{left:8px}.nv.r{right:8px}
  .cnt{position:absolute;bottom:8px;right:10px;background:rgba(0,0,0,.6);color:#fff;border-radius:99px;padding:2px 9px;font-size:.74rem;font-weight:700}.zh{position:absolute;bottom:8px;left:10px;background:rgba(0,0,0,.55);color:#fff;border-radius:99px;padding:2px 9px;font-size:.72rem;display:flex;gap:4px;align-items:center}
  .thumbs{display:flex;gap:8px;overflow:auto;padding:2px}.thumbs button{flex:0 0 auto;width:58px;height:58px;border-radius:10px;border:2px solid var(--border);padding:0;background:#fff;overflow:hidden;cursor:pointer}.thumbs button.on{border-color:var(--gold,#C99A2E)}.thumbs img{width:100%;height:100%;object-fit:cover}
  .dn{margin:2px 0 0;font-size:1.2rem}.dp{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.now{font-size:1.5rem}.off{background:#E8F7EE;color:#14532D;border:1px solid #A8DDBC;border-radius:99px;padding:1px 9px;font-size:.78rem;font-weight:800}
  .dh{margin:6px 0 0}.dd{margin:0;white-space:pre-line;line-height:1.55}.dm{display:grid;gap:3px;font-size:.86rem;color:var(--muted)}.dm b{color:var(--ink)}
  .dact{display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:center;position:sticky;bottom:0;background:#fff;padding:8px 0}.dact .qty{justify-content:center}
  .lb{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.92);display:grid;place-content:center;touch-action:pan-y}.lb img{max-width:96vw;max-height:88vh;object-fit:contain}.lb .lx{position:absolute;top:12px;right:14px;width:42px;height:42px;border-radius:50%;border:0;background:rgba(255,255,255,.18);color:#fff;font-size:1.8rem;line-height:1;cursor:pointer}
  .lb .nv{background:rgba(255,255,255,.2);color:#fff;border-color:transparent}.lb .cnt{bottom:18px;right:50%;transform:translateX(50%)}
  .btn-ghost-w{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.5)}
  @media(max-width:480px){.pr{grid-template-columns:52px 1fr}.pr img,.noimg{width:52px;height:52px}.pa{grid-column:1/-1}}`],
})
export class PartnerShopComponent {
  private api = inject(Api); private auth = inject(Auth); private toast = inject(ToastService); private router = inject(Router);
  private _biz: any = null;
  @Input() set biz(v: any) {
    this._biz = v; this.cart.set({}); this.loc = null; this.done.set(null); this.view.set(null); this.zoom.set(false); this.step.set('shop'); this.products.set([]);
    if (v) { this.loadBalance(); this.f = { mobile: this.auth.me()?.mobile || '', address: '', note: '' }; this.loading.set(true);
      this.api.get<any[]>(`/partner-businesses/${v.id}/products`).subscribe({ next: (r) => { this.products.set(r); this.loading.set(false); }, error: (e) => { this.loading.set(false); this.toast.err(e); } }); }
  }
  get biz() { return this._biz; }
  @Output() closed = new EventEmitter<void>();
  products = signal<any[]>([]); cart = signal<Record<string, number>>({}); loading = signal(false); busy = signal(false); step = signal<'shop' | 'checkout'>('shop'); done = signal<any>(null);
  f = { mobile: '', address: '', note: '' }; inr = inr; file = fileUrl;
  view = signal<any>(null); pic = signal(0); zoom = signal(false); private tx0 = 0;
  open(p: any) { this.pic.set(0); this.zoom.set(false); this.view.set(p); }
  nav(d: number, v: any) { const n = v.images?.length || 0; if (n > 1) this.pic.set((this.pic() + d + n) % n); }
  ts(e: TouchEvent) { this.tx0 = e.changedTouches[0].clientX; }
  te(e: TouchEvent, v: any) { const dx = e.changedTouches[0].clientX - this.tx0; if (Math.abs(dx) > 45 && (v.images?.length || 0) > 1) this.nav(dx < 0 ? 1 : -1, v); }
  discount(v: any) { return v.mrp > v.price ? Math.round((1 - v.price / v.mrp) * 100) : 0; }
  buyNow(p: any) { if (!this.qty(p.id)) this.add(p); this.view.set(null); this.zoom.set(false); this.step.set('checkout'); }
  earned = signal<number | null>(null); loc: LatLng | null = null;
  loadBalance() { this.api.get<any>('/wallet').subscribe({ next: (r) => this.earned.set(r.wallet?.earned ?? null), error: () => this.earned.set(null) }); }
  short() { const e = this.earned(); return e !== null && this.total() > e; }
  onFound(r: { address: string; city: string; pincode: string; auto: boolean }) {
    if (r.auto && this.f.address.trim()) return;
    const t = [r.address, r.city].filter(Boolean).join(', ') + (r.pincode ? ' - ' + r.pincode : ''); if (t.trim().length >= 5) this.f.address = t;
  }
  qty(id: string) { return this.cart()[id] || 0; }
  lines() { return this.products().filter((p) => this.qty(p.id) > 0).map((p) => ({ p, qty: this.qty(p.id) })); }
  count() { return this.lines().reduce((n, l) => n + l.qty, 0); }
  total() { return this.lines().reduce((n, l) => n + l.p.price * l.qty, 0); }
  limit(p: any) { return p.stock ? Math.min(p.stock, 100) : 100; }
  add(p: any) { this.cart.update((c) => ({ ...c, [p.id]: 1 })); }
  change(p: any, d: number) {
    const n = this.qty(p.id) + d;
    if (n > this.limit(p)) return this.toast.err(p.stock ? `Only ${p.stock} in stock` : 'You can order up to 100 of one product');
    this.cart.update((c) => { const x = { ...c }; if (n <= 0) delete x[p.id]; else x[p.id] = n; return x; });
  }
  digits(v: string) { return (v || '').replace(/\D/g, '').slice(0, 10); }
  checkout() { if (this.count()) this.step.set('checkout'); }
  close() { this.closed.emit(); }
  goOrders() { this.closed.emit(); this.router.navigate(['/orders']); }
  place() {
    const f = this.f;
    if (!/^[6-9]\d{9}$/.test(f.mobile)) return this.toast.err('Enter a valid 10-digit mobile number');
    if (f.address.trim().length < 5) return this.toast.err('Enter your full delivery address');
    if (!this.count()) return this.toast.err('Your cart is empty');
    this.busy.set(true);
    this.api.post<any>(`/partner-businesses/${this.biz.id}/order`, { items: this.lines().map((l) => ({ productId: l.p.id, qty: l.qty })), mobile: f.mobile, address: f.address.trim(), note: (f.note || '').trim(), ...(this.loc ? { lat: this.loc.lat, lng: this.loc.lng } : {}) })
      .subscribe({ next: (o) => { this.busy.set(false); this.done.set(o); this.loadBalance(); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
}

/**
 * Pay a partner straight from the wallet: for a booking or for any amount. The money lands in the partner's wallet at once.
 */
@Component({ selector: 'app-partner-pay', standalone: true, imports: [FormsModule, ModalComponent], template: `
  <app-modal [open]="!!biz" [title]="done() ? 'Payment sent' : 'Pay ' + (biz?.owner || biz?.name || 'partner')" (close)="close()">
    @if (biz) {
      @if (done(); as d) {
        <p style="margin:0 0 6px"><b>{{inr(d.amount)}} sent to {{d.partner}}.</b></p>
        <p class="muted sm">Reference <span class="mono">{{d.reference}}</span>@if (d.bookingId) { · for booking <span class="mono">{{d.bookingId}}</span> }. It is in your wallet statement and in the partner's wallet.</p>
        <button type="button" class="btn btn-gold" (click)="close()">Done</button>
      } @else {
        <p class="muted sm mb">The money moves from your Easy rent wallet into the partner's wallet right away. Check the name before you pay.</p>
        <div class="wbal" [class.low]="short()"><span>Your Easy rent wallet balance</span><b class="mono">{{earned() === null ? '…' : inr(earned()!)}}</b></div>
        <div class="field"><label for="pp-a">Amount (₹)</label><input id="pp-a" type="number" inputmode="decimal" min="1" [(ngModel)]="amt" placeholder="e.g. 500"></div>
        @if (bookings().length) { <div class="field"><label for="pp-b">For which booking? <span class="muted">(optional)</span></label>
          <select id="pp-b" [(ngModel)]="bookingId"><option value="">No booking, just pay</option>@for (b of bookings(); track b.bookingId) { <option [value]="b.bookingId">{{b.bookingId}} · {{b.status}}</option> }</select></div> }
        <div class="field"><label for="pp-n">Note <span class="muted">(optional)</span></label><input id="pp-n" maxlength="200" [(ngModel)]="note" placeholder="e.g. advance for repair"></div>
        @if (short()) { <p class="sm" style="margin:0 0 8px;color:var(--danger,#b91c1c)"><b>Not enough balance.</b> Your Easy rent wallet balance is {{inr(earned()!)}}. Enter a smaller amount.</p> }
        <button type="button" class="btn btn-gold btn-block" [disabled]="busy() || short()" (click)="pay()">{{busy() ? 'Sending…' : 'Pay now'}}</button>
      } }
  </app-modal>`,
})
export class PartnerPayComponent {
  private api = inject(Api); private toast = inject(ToastService);
  private _biz: any = null;
  @Input() set biz(v: any) {
    this._biz = v; this.done.set(null); this.amt = null; this.note = ''; this.bookingId = ''; this.bookings.set([]);
    if (v) this.loadBalance();
    if (v) this.api.get<any>('/bookings', { limit: 100 }).subscribe({ next: (r) => this.bookings.set((r.items || []).filter((b: any) => String(b.partnerBusiness) === String(v.id) && !['cancelled', 'completed'].includes(b.status))), error: () => {} });
  }
  get biz() { return this._biz; }
  @Output() closed = new EventEmitter<void>();
  earned = signal<number | null>(null);
  loadBalance() { this.api.get<any>('/wallet').subscribe({ next: (r) => this.earned.set(r.wallet?.earned ?? null), error: () => this.earned.set(null) }); }
  short() { const e = this.earned(); const a = toPaise(this.amt); return e !== null && !!a && a > e; }
  amt: number | null = null; note = ''; bookingId = ''; bookings = signal<any[]>([]); busy = signal(false); done = signal<any>(null); inr = inr;
  close() { this.closed.emit(); }
  pay() {
    const a = toPaise(this.amt); if (!a || a < 100) return this.toast.err('Enter an amount of at least ₹1');
    this.busy.set(true);
    this.api.post<any>(`/partner-businesses/${this.biz.id}/pay`, { amount: a, note: this.note.trim(), bookingId: this.bookingId })
      .subscribe({ next: (r) => { this.busy.set(false); this.done.set(r); this.loadBalance(); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
}
