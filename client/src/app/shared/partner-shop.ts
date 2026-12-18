import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { Api, Auth, ToastService, inr, toPaise, fileUrl } from '../core/core';
import { ModalComponent } from './ui';

/**
 * Sales window for a partner's business: the products the partner sells, an add-to-cart basket and checkout.
 * The order is paid from the customer's wallet straight into the partner's wallet, and the partner then accepts and delivers it.
 */
@Component({ selector: 'app-partner-shop', standalone: true, imports: [FormsModule, LucideAngularModule, ModalComponent], template: `
  <app-modal [open]="!!biz" [title]="done() ? 'Order placed' : step() === 'checkout' ? 'Checkout' : 'Products · ' + (biz?.name || '')" (close)="close()">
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
        <div class="field"><label for="ps-n">Note for the partner <span class="muted">(optional)</span></label><textarea id="ps-n" style="min-height:56px" maxlength="300" [(ngModel)]="f.note"></textarea></div>
        <p class="muted sm">The amount is taken from your wallet's earned balance and goes straight into the partner's wallet.</p>
        <div class="row wrap" style="gap:8px"><button type="button" class="btn btn-gold" [disabled]="busy()" (click)="place()">{{busy() ? 'Placing…' : 'Pay ' + inr(total()) + ' and place order'}}</button><button type="button" class="btn btn-ghost" (click)="step.set('shop')">Back</button></div>
      } @else {
        @if (loading()) { <p class="muted">Loading products…</p> }
        @else if (!products().length) { <p class="muted">This partner has not listed any products yet. You can still book their service or pay them from the card.</p> }
        @else {
          <div class="pl">@for (p of products(); track p.id) {
            <div class="pr">
              @if (p.images?.length) { <img [src]="file(p.images[0])" [alt]="p.name" loading="lazy"> } @else { <div class="noimg"><lucide-icon name="shopping-bag" [size]="22"/></div> }
              <div class="pi"><b>{{p.name}}</b>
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
  </app-modal>`,
  styles: [`.pl{display:grid;gap:10px;max-height:58vh;overflow:auto}.pr{display:grid;grid-template-columns:64px 1fr auto;gap:10px;align-items:center;border:1px solid var(--border);border-radius:14px;padding:8px}
  .pr img,.noimg{width:64px;height:64px;border-radius:10px;object-fit:cover}.noimg{background:var(--bg);display:grid;place-content:center;color:var(--muted)}.pi{display:grid;gap:2px;min-width:0}.pp{display:flex;gap:6px;align-items:baseline}
  .qty{display:flex;align-items:center;gap:8px}.qty button{width:30px;height:30px;border-radius:50%;border:1px solid var(--border);background:#fff;font-size:1.1rem;cursor:pointer}
  .bar{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:12px;padding:10px 12px;background:var(--ink);color:#fff;border-radius:14px}
  .ck{border:1px solid var(--border);border-radius:14px;padding:6px 12px;margin-bottom:12px}.ln{padding:6px 0}.tot{border-top:1px solid var(--border);font-size:1.1rem}
  @media(max-width:480px){.pr{grid-template-columns:52px 1fr}.pr img,.noimg{width:52px;height:52px}.pa{grid-column:1/-1}}`],
})
export class PartnerShopComponent {
  private api = inject(Api); private auth = inject(Auth); private toast = inject(ToastService); private router = inject(Router);
  private _biz: any = null;
  @Input() set biz(v: any) {
    this._biz = v; this.cart.set({}); this.done.set(null); this.step.set('shop'); this.products.set([]);
    if (v) { this.f = { mobile: this.auth.me()?.mobile || '', address: '', note: '' }; this.loading.set(true);
      this.api.get<any[]>(`/partner-businesses/${v.id}/products`).subscribe({ next: (r) => { this.products.set(r); this.loading.set(false); }, error: (e) => { this.loading.set(false); this.toast.err(e); } }); }
  }
  get biz() { return this._biz; }
  @Output() closed = new EventEmitter<void>();
  products = signal<any[]>([]); cart = signal<Record<string, number>>({}); loading = signal(false); busy = signal(false); step = signal<'shop' | 'checkout'>('shop'); done = signal<any>(null);
  f = { mobile: '', address: '', note: '' }; inr = inr; file = fileUrl;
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
    this.api.post<any>(`/partner-businesses/${this.biz.id}/order`, { items: this.lines().map((l) => ({ productId: l.p.id, qty: l.qty })), mobile: f.mobile, address: f.address.trim(), note: (f.note || '').trim() })
      .subscribe({ next: (o) => { this.busy.set(false); this.done.set(o); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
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
        <p class="muted sm mb">The money moves from your wallet's earned balance into the partner's wallet right away. Check the name before you pay.</p>
        <div class="field"><label for="pp-a">Amount (₹)</label><input id="pp-a" type="number" inputmode="decimal" min="1" [(ngModel)]="amt" placeholder="e.g. 500"></div>
        @if (bookings().length) { <div class="field"><label for="pp-b">For which booking? <span class="muted">(optional)</span></label>
          <select id="pp-b" [(ngModel)]="bookingId"><option value="">No booking, just pay</option>@for (b of bookings(); track b.bookingId) { <option [value]="b.bookingId">{{b.bookingId}} · {{b.status}}</option> }</select></div> }
        <div class="field"><label for="pp-n">Note <span class="muted">(optional)</span></label><input id="pp-n" maxlength="200" [(ngModel)]="note" placeholder="e.g. advance for repair"></div>
        <button type="button" class="btn btn-gold btn-block" [disabled]="busy()" (click)="pay()">{{busy() ? 'Sending…' : 'Pay now'}}</button>
      } }
  </app-modal>`,
})
export class PartnerPayComponent {
  private api = inject(Api); private toast = inject(ToastService);
  private _biz: any = null;
  @Input() set biz(v: any) {
    this._biz = v; this.done.set(null); this.amt = null; this.note = ''; this.bookingId = ''; this.bookings.set([]);
    if (v) this.api.get<any>('/bookings', { limit: 100 }).subscribe({ next: (r) => this.bookings.set((r.items || []).filter((b: any) => String(b.partnerBusiness) === String(v.id) && !['cancelled', 'completed'].includes(b.status))), error: () => {} });
  }
  get biz() { return this._biz; }
  @Output() closed = new EventEmitter<void>();
  amt: number | null = null; note = ''; bookingId = ''; bookings = signal<any[]>([]); busy = signal(false); done = signal<any>(null); inr = inr;
  close() { this.closed.emit(); }
  pay() {
    const a = toPaise(this.amt); if (!a || a < 100) return this.toast.err('Enter an amount of at least ₹1');
    this.busy.set(true);
    this.api.post<any>(`/partner-businesses/${this.biz.id}/pay`, { amount: a, note: this.note.trim(), bookingId: this.bookingId })
      .subscribe({ next: (r) => { this.busy.set(false); this.done.set(r); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
}
