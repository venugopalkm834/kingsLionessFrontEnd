import { Component, inject, signal, OnInit } from '@angular/core';
import { Api, ToastService, inr, fileUrl } from '../../core/core';
import { Confirm } from '../../shared/ui';
import { COMMON } from '../../shared/common';

/* ============ CUSTOMER: orders placed from partners' products (paid from the wallet, delivered by the partner) ============ */
@Component({ standalone: true, imports: COMMON, template: `
  <div class="container pg">
    <div class="page-head"><div><h2>My orders</h2><p class="muted">Products you bought from partners. The money went straight to the partner's wallet when you ordered.</p></div><a routerLink="/partners" class="btn btn-gold"><lucide-icon name="shopping-cart" [size]="16"/> Shop from partners</a></div>
    @if (loading()) { <app-skeleton [n]="3" [h]="120"/> }
    @else if (!items().length) { <div class="card"><app-empty title="No orders yet" text="Open a partner's Sales button, add products to the cart and pay from your wallet."><a routerLink="/partners" class="btn btn-gold btn-sm">Browse partners</a></app-empty></div> }
    @else { <div class="grid">@for (o of items(); track o._id) {
      <article class="card od">
        <div class="row between wrap"><div><b class="mono">{{o.orderId}}</b><div class="muted sm">{{o.createdAt | date:'d MMM y, h:mm a'}}</div></div><span [class]="'badge b-' + badge(o.status)">{{label(o.status)}}</span></div>
        <p style="margin:6px 0 0"><b>{{o.businessName}}</b>@if (o.partnerName) { <span class="muted sm"> · {{o.partnerName}}</span> }</p>
        <div class="its">@for (i of o.items; track $index) { <div class="it">@if (i.image) { <img [src]="file(i.image)" [alt]="i.name" loading="lazy"> }<span>{{i.name}} <span class="muted sm">× {{i.qty}}</span></span><b>{{inr(i.price * i.qty)}}</b></div> }</div>
        <div class="row between"><span class="muted sm">{{o.address}}</span><b>{{inr(o.total)}}</b></div>
        @if (o.location?.lat != null) { <a class="sm" target="_blank" rel="noopener" [href]="'https://www.google.com/maps/search/?api=1&query=' + o.location.lat + ',' + o.location.lng">Delivery pin on map</a> }
        @if (o.refunded) { <p class="sm" style="margin:0;color:var(--ok,#15803d)">Refunded {{inr(o.total)}} to your wallet.</p> }
        @if (o.remarks) { <p class="sm muted" style="margin:0">Partner's note: {{o.remarks}}</p> }
        @if (o.timeline?.length) { <details class="sm"><summary class="muted">Progress</summary><ul class="tl">@for (t of o.timeline; track $index) { <li><b>{{label(t.status)}}</b> · {{t.at | date:'d MMM, h:mm a'}}@if (t.note) { <span class="muted"> — {{t.note}}</span> }</li> }</ul></details> }
        @if (o.status === 'new') { <button type="button" class="btn btn-danger btn-sm" style="justify-self:start" (click)="cancel(o)">Cancel order</button> }
      </article> }</div> }
  </div>`,
  styles: [`.pg{padding:24px 0 90px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:14px}.od{padding:16px 18px;display:grid;gap:8px;align-content:start}
  .its{display:grid;gap:6px}.it{display:flex;align-items:center;gap:8px;justify-content:space-between}.it span{flex:1}.it img{width:36px;height:36px;border-radius:8px;object-fit:cover}.tl{margin:6px 0 0;padding-left:18px;display:grid;gap:3px}`] })
export class OrdersPage implements OnInit {
  private api = inject(Api); private toast = inject(ToastService); private confirm = inject(Confirm);
  items = signal<any[]>([]); loading = signal(true); inr = inr; file = fileUrl;
  ngOnInit() { this.load(); }
  load() { this.api.get<any[]>('/my-orders').subscribe({ next: (r) => { this.items.set(r); this.loading.set(false); }, error: (e) => { this.loading.set(false); this.toast.err(e); } }); }
  label(s: string) { return ({ new: 'Placed', accepted: 'Accepted', ready: 'Ready', delivered: 'Delivered', cancelled: 'Cancelled' } as any)[s] || s; }
  badge(s: string) { return ({ new: 'pending', accepted: 'confirmed', ready: 'in_progress', delivered: 'completed', cancelled: 'cancelled' } as any)[s] || s; }
  async cancel(o: any) {
    if (!(await this.confirm.ask('Cancel this order?', `${this.inr(o.total)} will be refunded to your wallet.`, true))) return;
    this.api.post<any>(`/my-orders/${o._id}/cancel`, {}).subscribe({ next: () => { this.toast.ok('Order cancelled and refunded'); this.load(); }, error: (e) => this.toast.err(e) });
  }
}
