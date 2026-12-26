import { Component, inject, signal, OnInit, OnDestroy, Output, EventEmitter } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { COMMON } from '../../shared/common';
import { ModalComponent } from '../../shared/ui';
import { Api, ToastService, inr, toPaise, fileUrl, shrinkImage } from '../../core/core';
import { Confirm } from '../../shared/ui';

const blankProduct = () => ({ id: '', name: '', description: '', category: '', unit: '', price: null as any, mrp: null as any, trackStock: false, stock: 0 as any, business: '', status: 'active', images: [] as string[] });

/* ============ PARTNER DASHBOARD: products you sell (shown after customers press Sales on your card) ============ */
@Component({ selector: 'app-partner-products', standalone: true, imports: [...COMMON, LucideAngularModule, ModalComponent], template: `
  <div class="row between wrap"><h2 class="h2" style="margin:0" id="products">My products</h2><button type="button" class="btn btn-gold btn-sm" (click)="openNew()"><lucide-icon name="plus" [size]="15"/> Add product</button></div>
  <p class="muted sm" style="margin:0">Customers see these when they press <b>Sales</b> on your business card. They add to cart, pay from their wallet, and the money comes to your wallet.</p>
  @if (!items().length) { <div class="card"><app-empty title="No products yet" text="Add what you sell, for example a fan, a spare part or a service pack, with its price."/></div> }
  @else { <div class="pgr">@for (p of items(); track p.id) {
    <article class="card pc">
      @if (p.images?.length) { <img [src]="file(p.images[0])" [alt]="p.name" loading="lazy"> } @else { <div class="noimg"><lucide-icon name="package" [size]="26"/></div> }
      <div class="pcb"><div class="row between"><b>{{p.name}}</b><span class="pill" [class.off]="p.status !== 'active'">{{p.status === 'active' ? 'On sale' : 'Off'}}</span></div>
        <div class="sm muted mono">{{p.productId}}</div>
        <div><b>{{inr(p.price)}}</b>@if (p.mrp > p.price) { <s class="muted sm"> {{inr(p.mrp)}}</s> }@if (p.unit) { <span class="sm muted"> / {{p.unit}}</span> }</div>
        <div class="sm muted">{{p.trackStock ? (p.stock > 0 ? p.stock + ' in stock' : 'Out of stock') : 'Stock not tracked'}}@if (!p.business) { · all businesses } @else { · {{bizName(p.business)}} }</div>
        <div class="row wrap" style="gap:6px"><button type="button" class="btn btn-ghost btn-sm" (click)="openEdit(p)">Edit</button><button type="button" class="btn btn-ghost btn-sm" (click)="toggle(p)">{{p.status === 'active' ? 'Switch off' : 'Switch on'}}</button><button type="button" class="btn btn-danger btn-sm" (click)="remove(p)">Delete</button></div></div>
    </article> }</div> }

  <app-modal [open]="!!f()" [title]="f()?.id ? 'Edit product' : 'Add product'" (close)="f.set(null)">
    @if (f(); as x) {
      <div class="field"><label for="pr-n">Product name</label><input id="pr-n" maxlength="120" [(ngModel)]="x.name"></div>
      <div class="field"><label for="pr-d">Description <span class="muted">(optional)</span></label><textarea id="pr-d" style="min-height:64px" maxlength="800" [(ngModel)]="x.description"></textarea></div>
      <div class="grid g2"><div class="field"><label for="pr-p">Selling price (₹)</label><input id="pr-p" type="number" inputmode="decimal" min="1" [(ngModel)]="x.price"></div>
        <div class="field"><label for="pr-m">MRP (₹) <span class="muted">(optional)</span></label><input id="pr-m" type="number" inputmode="decimal" min="0" [(ngModel)]="x.mrp"></div></div>
      <div class="grid g2"><div class="field"><label for="pr-u">Unit <span class="muted">(optional)</span></label><input id="pr-u" maxlength="30" placeholder="piece, kg, set…" [(ngModel)]="x.unit"></div>
        <div class="field"><label for="pr-c">Category <span class="muted">(optional)</span></label><input id="pr-c" maxlength="60" [(ngModel)]="x.category"></div></div>
      <div class="field"><label for="pr-b">Show it on</label><select id="pr-b" [(ngModel)]="x.business"><option value="">All my businesses</option>@for (b of bizs; track b.id) { <option [value]="b.id">{{b.name}}</option> }</select></div>
      <div class="field"><label class="chk"><input type="checkbox" [(ngModel)]="x.trackStock"> Track stock <span class="muted sm">(stops orders when it runs out)</span></label></div>
      @if (x.trackStock) { <div class="field"><label for="pr-s">Quantity in stock</label><input id="pr-s" type="number" inputmode="numeric" min="0" [(ngModel)]="x.stock"></div> }
      <div class="field"><label for="pr-t">Status</label><select id="pr-t" [(ngModel)]="x.status"><option value="active">On sale</option><option value="inactive">Switched off</option></select></div>
      <button type="button" class="btn btn-gold btn-block" [disabled]="busy()" (click)="save(x)">{{busy() ? 'Saving…' : x.id ? 'Save changes' : 'Add product'}}</button>
      @if (x.id) {
        <h4 style="margin:16px 0 6px">Photos</h4><p class="muted sm mb">Up to 4 photos (JPG, PNG or WEBP, 5 MB each).</p>
        <div class="phg">@for (im of x.images; track im) { <div class="pt"><img [src]="file(im)" alt="Product photo"><button type="button" class="icb x" aria-label="Remove photo" (click)="rmImg(x, im)"><lucide-icon name="trash-2" [size]="15"/></button></div> }
          @if (x.images.length < 4) { <label class="padd" [class.busy]="imgBusy()"><input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden (change)="pickImgs($event, x)"><lucide-icon name="plus" [size]="20"/><span>{{imgBusy() ? 'Uploading…' : 'Add photo'}}</span></label> }</div>
      } @else { <p class="muted sm" style="margin-top:10px">You can add photos right after you save.</p> }
    }
  </app-modal>`,
  styles: [`.pgr{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}.pc{padding:12px;display:grid;gap:10px;grid-template-columns:84px 1fr;align-items:start}
  .pc img,.noimg{width:84px;height:84px;border-radius:12px;object-fit:cover}.noimg{background:var(--bg);display:grid;place-content:center;color:var(--muted)}.pcb{display:grid;gap:4px;min-width:0}
  .pill{background:#E8F7EE;color:#14532D;border:1px solid #A8DDBC;border-radius:99px;padding:2px 9px;font-size:.74rem;font-weight:700}.pill.off{background:#FFF6E0;color:#6B4E00;border-color:#F1D48A}
  .chk{display:flex;gap:8px;align-items:center;font-weight:600}.phg{display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:10px}.pt{position:relative;aspect-ratio:1;border-radius:12px;overflow:hidden;border:1px solid var(--border)}.pt img{width:100%;height:100%;object-fit:cover}.pt .x{position:absolute;top:4px;right:4px;background:#fff}
  .padd{aspect-ratio:1;border:2px dashed var(--border);border-radius:12px;display:grid;place-content:center;justify-items:center;gap:4px;color:var(--muted);cursor:pointer;font-weight:700;font-size:.78rem}.padd.busy{opacity:.6;pointer-events:none}`] })
export class PartnerProductsSection implements OnInit {
  private api = inject(Api); private toast = inject(ToastService); private confirm = inject(Confirm);
  items = signal<any[]>([]); f = signal<any>(null); busy = signal(false); imgBusy = signal(false); inr = inr; file = fileUrl; bizs: any[] = [];
  @Output() changed = new EventEmitter<void>();
  ngOnInit() { this.load(); }
  load() {
    this.api.get<any[]>('/partner/businesses').subscribe({ next: (r) => (this.bizs = r), error: () => {} });
    this.api.get<any[]>('/partner/products').subscribe({ next: (r) => this.items.set(r), error: (e) => this.toast.err(e) });
  }
  bizName(id: string) { return this.bizs.find((b) => b.id === id)?.name || 'one business'; }
  openNew() { this.f.set(blankProduct()); }
  openEdit(p: any) { this.f.set({ id: p.id, name: p.name, description: p.description, category: p.category, unit: p.unit, price: p.price / 100, mrp: p.mrp ? p.mrp / 100 : null, trackStock: p.trackStock, stock: p.stock, business: p.business || '', status: p.status, images: [...(p.images || [])] }); }
  private body(x: any) { return { name: (x.name || '').trim(), description: (x.description || '').trim(), category: (x.category || '').trim(), unit: (x.unit || '').trim(), price: toPaise(x.price), mrp: toPaise(x.mrp), trackStock: !!x.trackStock, stock: x.trackStock ? Math.max(0, Math.floor(Number(x.stock) || 0)) : 0, business: x.business || '', status: x.status }; }
  save(x: any) {
    const b = this.body(x);
    if (b.name.length < 2) return this.toast.err('Enter the product name');
    if (!(b.price >= 100)) return this.toast.err('Enter a selling price of at least ₹1');
    if (b.mrp && b.mrp < b.price) return this.toast.err('MRP cannot be less than the selling price');
    this.busy.set(true);
    const req = x.id ? this.api.put<any>(`/partner/products/${x.id}`, b) : this.api.post<any>('/partner/products', b);
    req.subscribe({ next: (p) => { this.busy.set(false); this.toast.ok(x.id ? 'Product saved' : 'Product added. You can add photos now.'); this.load(); this.changed.emit(); if (!x.id) this.openEdit(p); else this.f.set(null); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
  toggle(p: any) { this.api.put<any>(`/partner/products/${p.id}`, { ...this.body({ ...p, price: p.price / 100, mrp: p.mrp / 100 }), status: p.status === 'active' ? 'inactive' : 'active' }).subscribe({ next: () => this.load(), error: (e) => this.toast.err(e) }); }
  async remove(p: any) {
    if (!(await this.confirm.ask('Delete this product?', `${p.name} will be removed. Past orders keep their details.`, true))) return;
    this.api.del<any>(`/partner/products/${p.id}`).subscribe({ next: () => { this.toast.ok('Product deleted'); this.load(); this.changed.emit(); }, error: (e) => this.toast.err(e) });
  }
  async pickImgs(e: Event, x: any) {
    const el = e.target as HTMLInputElement; let list = Array.from(el.files || []); el.value = ''; if (!list.length) return;
    const room = 4 - x.images.length; if (list.length > room) return this.toast.err(`You can add ${room} more photo${room === 1 ? '' : 's'}`);
    if (list.some((f) => !/^image\/(png|jpeg|webp)$/.test(f.type))) return this.toast.err('Photos must be JPG, PNG or WEBP');
    list = await Promise.all(list.map((f) => shrinkImage(f)));
    if (list.some((f) => !/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 5 * 1024 * 1024)) return this.toast.err('Photos must be JPG, PNG or WEBP, under 5 MB each');
    const fd = new FormData(); list.forEach((f) => fd.append('images', f)); this.imgBusy.set(true);
    this.api.post<any>(`/partner/products/${x.id}/images`, fd).subscribe({ next: (p) => { this.imgBusy.set(false); this.f.set({ ...x, images: p.images }); this.toast.ok('Photo added'); this.load(); }, error: (e) => { this.imgBusy.set(false); this.toast.err(e); } });
  }
  rmImg(x: any, path: string) { this.api.post<any>(`/partner/products/${x.id}/images/remove`, { path }).subscribe({ next: (p) => { this.f.set({ ...x, images: p.images }); this.load(); }, error: (e) => this.toast.err(e) }); }
}

/* ============ PARTNER DASHBOARD: orders for your products (accept → ready → delivered; cancel refunds the customer) ============ */
@Component({ selector: 'app-partner-orders', standalone: true, imports: [...COMMON, LucideAngularModule], template: `
  <h2 class="h2" style="margin:0" id="orders">Product orders</h2>
  <div class="chips fl">@for (f of filters; track f.v) { <button type="button" class="chip btn-chip" [class.on]="filter() === f.v" (click)="filter.set(f.v)">{{f.t}}</button> }</div>
  @if (!shown().length) { <div class="card"><app-empty title="No orders here" text="When a customer buys your products they appear here. The money is already in your wallet."/></div> }
  @else { <div class="grid g2">@for (o of shown(); track o.id) {
    <article class="card oz">
      <div class="row between wrap"><b class="mono">{{o.orderId}}</b><span [class]="'badge b-' + badge(o.status)">{{label(o.status)}}</span></div>
      <p class="sm" style="margin:0"><b>{{o.customerName}}</b> · <a class="mono" [href]="'tel:+91' + o.mobile">{{o.mobile}}</a></p>
      <p class="sm" style="margin:0">{{o.address}}</p>
      @if (o.location?.lat != null) { <a class="sm" target="_blank" rel="noopener" [href]="'https://www.google.com/maps/search/?api=1&query=' + o.location.lat + ',' + o.location.lng"><lucide-icon name="map-pin" [size]="13"/> Open delivery location in Maps</a> }
      <div class="its">@for (i of o.items; track $index) { <div class="oi">@if (i.image) { <a [href]="file(i.image)" target="_blank" rel="noopener" aria-label="Open product photo"><img [src]="file(i.image)" [alt]="i.name" loading="lazy"></a> } @else { <div class="noimg sm-img"><lucide-icon name="package" [size]="18"/></div> }<div class="grow"><div class="strong sm">{{i.name}}</div><div class="muted sm">{{inr(i.price)}} × {{i.qty}}{{i.unit ? ' · ' + i.unit : ''}}</div></div><b class="sm">{{inr(i.price * i.qty)}}</b></div> }</div>
      <div class="row between"><span class="muted sm">{{o.createdAt | date:'d MMM, h:mm a'}} · {{o.businessName}}</span><b>{{inr(o.total)}}</b></div>
      @if (o.note) { <p class="sm" style="margin:0">Customer note: {{o.note}}</p> }
      @if (o.remarks) { <p class="sm muted" style="margin:0">Your note: {{o.remarks}}</p> }
      @if (o.next.length) {
        <div class="field" style="margin:2px 0 0"><input [(ngModel)]="note[o.id]" placeholder="Note for the customer (needed to cancel)" maxlength="500"></div>
        <div class="row wrap" style="gap:8px">
          @if (o.next.includes('accepted')) { <button type="button" class="btn btn-primary btn-sm" (click)="act(o, 'accepted')">Accept</button> }
          @if (o.next.includes('ready')) { <button type="button" class="btn btn-primary btn-sm" (click)="act(o, 'ready')">Ready</button> }
          @if (o.next.includes('delivered')) { <button type="button" class="btn btn-gold btn-sm" (click)="act(o, 'delivered')">Delivered</button> }
          @if (o.next.includes('cancelled')) { <button type="button" class="btn btn-danger btn-sm" (click)="act(o, 'cancelled')">Cancel and refund</button> }</div> }
    </article> }</div> }`,
  styles: [`.chips{display:flex;flex-wrap:wrap;gap:8px}.btn-chip{cursor:pointer;font:inherit;font-weight:600;font-size:.82rem}.btn-chip.on{background:var(--ink);color:#fff;border-color:var(--ink)}.chip{background:var(--bg);border:1px solid var(--border);padding:5px 11px;border-radius:99px}
  .oz{padding:16px 18px;display:grid;gap:6px;align-content:start}.oi{display:flex;align-items:center;gap:10px}.oi img,.sm-img{width:52px;height:52px;border-radius:10px;object-fit:cover;flex:none;display:block}.sm-img{background:var(--bg);display:grid;place-content:center;color:var(--muted)}.its{display:grid;gap:8px;border-top:1px dashed var(--border);border-bottom:1px dashed var(--border);padding:6px 0}`] })
export class PartnerOrdersSection implements OnInit, OnDestroy {
  private api = inject(Api); private toast = inject(ToastService); private confirm = inject(Confirm);
  items = signal<any[]>([]); filter = signal(''); note: Record<string, string> = {}; inr = inr; file = fileUrl; private timer: any;
  @Output() changed = new EventEmitter<void>();
  filters = [{ v: '', t: 'All' }, { v: 'new', t: 'New' }, { v: 'accepted', t: 'Accepted' }, { v: 'ready', t: 'Ready' }, { v: 'delivered', t: 'Delivered' }, { v: 'cancelled', t: 'Cancelled' }];
  shown = () => this.items().filter((o) => !this.filter() || o.status === this.filter());
  ngOnInit() { this.load(); this.timer = setInterval(() => this.load(), 60000); }
  ngOnDestroy() { clearInterval(this.timer); }
  load() { this.api.get<any[]>('/partner/orders').subscribe({ next: (r) => this.items.set(r), error: () => {} }); }
  label(s: string) { return ({ new: 'New', accepted: 'Accepted', ready: 'Ready', delivered: 'Delivered', cancelled: 'Cancelled' } as any)[s] || s; }
  badge(s: string) { return ({ new: 'pending', accepted: 'confirmed', ready: 'in_progress', delivered: 'completed', cancelled: 'cancelled' } as any)[s] || s; }
  async act(o: any, status: string) {
    const remarks = (this.note[o.id] || '').trim();
    if (status === 'cancelled') {
      if (!remarks) return this.toast.err('Write the reason for cancelling. The customer is refunded in full.');
      if (!(await this.confirm.ask('Cancel and refund?', `${this.inr(o.total)} will be taken from your wallet and returned to the customer.`, true))) return;
    }
    this.api.patch<any>(`/partner/orders/${o.id}`, { status, remarks: remarks || undefined }).subscribe({ next: () => { this.note[o.id] = ''; this.toast.ok('Order updated'); this.load(); this.changed.emit(); }, error: (e) => this.toast.err(e) });
  }
}
