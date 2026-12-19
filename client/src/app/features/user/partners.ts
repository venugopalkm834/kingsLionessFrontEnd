import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { Subject, debounceTime, switchMap, takeUntil, catchError, of } from 'rxjs';
import { RouterLink } from '@angular/router';
import { COMMON } from '../../shared/common';
import { PartnerBookComponent } from '../../shared/partner-book';
import { PartnerShopComponent, PartnerPayComponent } from '../../shared/partner-shop';
import { Router } from '@angular/router';
import { Api, Auth, ToastService, PartnerAuth, fileUrl } from '../../core/core';

/* ============ PUBLIC: businesses listed by approved partners. Filter by category, search by pincode, area or name. ============ */
@Component({ standalone: true, imports: [...COMMON, RouterLink, PartnerBookComponent, PartnerShopComponent, PartnerPayComponent], template: `
  <section class="container pl">
    <div class="page-head"><div><h2>Partner services</h2><p class="muted">Home appliances, repairs and many more services from approved partners. Search by category, pincode, area or name.</p></div></div>
    <div class="card join"><div><b>Do you run a business or service?</b><p class="muted sm">Register as a partner and list it here after admin approval.</p></div>
      <div class="row wrap" style="gap:8px">
        @if (pa.me()) { <a class="btn btn-gold btn-sm" routerLink="/partner-portal/dashboard">Go to my partner dashboard</a> }
        @else { <a class="btn btn-gold btn-sm" routerLink="/partner-portal" [queryParams]="{tab: 'register'}"><lucide-icon name="briefcase" [size]="15"/> Register as partner</a><a class="btn btn-ghost btn-sm" routerLink="/partner-portal"><lucide-icon name="user" [size]="15"/> Partner login</a> }</div></div>
    <div class="card srch"><div class="grid g3">
      <div class="field"><label for="pl-q">Name, service or area</label><input id="pl-q" type="search" placeholder="e.g. washing machine, Indiranagar" [(ngModel)]="q" (ngModelChange)="go()"></div>
      <div class="field"><label for="pl-c">Category</label><select id="pl-c" [(ngModel)]="cat" (ngModelChange)="go()"><option value="">All categories</option>@for (c of cats(); track c) { <option [value]="c">{{c}}</option> }</select></div>
      <div class="field"><label for="pl-p">Pincode</label><input id="pl-p" inputmode="numeric" maxlength="6" placeholder="e.g. 560038" [(ngModel)]="pin" (ngModelChange)="pin = digits(pin); go()"></div></div></div>
    @if (loading()) { <app-skeleton [n]="3" [h]="130"/> }
    @else if (!items().length) { <div class="card"><app-empty title="Nothing found" [text]="q || pin || cat ? 'Try another category, pincode or search words.' : 'No partner has listed a business yet. Please check back soon.'"/></div> }
    @else {
      <p class="muted sm">{{items().length}} listing{{items().length === 1 ? '' : 's'}} found</p>
      <div class="list">@for (b of items(); track b.id) {
        <article class="card bc">
          @if (b.images?.length) { <div class="ph">@for (im of b.images; track im) { <img [src]="file(im)" [alt]="b.name" loading="lazy" (click)="pic.set(file(im))"> }</div> }
          <div class="row between wrap"><div><h3>{{b.name}}</h3><p class="muted sm">{{b.kind === 'enterprise' ? 'Enterprise' : 'Service'}} · {{b.category}}@if (b.owner) { · by {{b.owner}} }</p></div>@if (b.pincode) { <span class="pin mono">{{b.pincode}}</span> }</div>
          <p class="addr"><lucide-icon name="map-pin" [size]="15"/> <span>{{b.address}}{{b.city ? ', ' + b.city : ''}}</span></p>
          @if (b.description) { <p class="desc">{{b.description}}</p> }
          @if (b.offerings?.length) { <div class="tags">@for (o of b.offerings; track o) { <span class="tag">{{o}}</span> }</div> }
          @if (b.hours || b.priceInfo) { <p class="sm muted" style="margin:0">@if (b.hours) { <span><lucide-icon name="clock" [size]="13"/> {{b.hours}}</span> }@if (b.hours && b.priceInfo) { · }@if (b.priceInfo) { <span>{{b.priceInfo}}</span> }</p> }
          <div class="row wrap acts">
            <button type="button" class="btn btn-gold btn-sm" (click)="shopPartner(b)"><lucide-icon name="shopping-cart" [size]="15"/> Sales</button>
            <button type="button" class="btn btn-primary btn-sm" (click)="bookPartner(b)"><lucide-icon name="calendar" [size]="15"/> Booking</button>
            <button type="button" class="btn btn-ghost btn-sm" (click)="payPartner(b)"><lucide-icon name="wallet" [size]="15"/> Pay partner</button>
            <a class="btn btn-ghost btn-sm" [href]="'tel:+91' + b.contactMobile"><lucide-icon name="phone" [size]="15"/> Call</a>
            @if (b.whatsapp) { <a class="btn btn-ghost btn-sm" [href]="'https://wa.me/91' + b.whatsapp" target="_blank" rel="noopener"><lucide-icon name="message-circle" [size]="15"/> WhatsApp</a> }
            @if (b.website) { <a class="btn btn-ghost btn-sm" [href]="b.website" target="_blank" rel="noopener noreferrer"><lucide-icon name="globe" [size]="15"/> Website</a> }
            <a class="btn btn-ghost btn-sm" [href]="dir(b)" target="_blank" rel="noopener"><lucide-icon name="navigation" [size]="15"/> Directions</a></div>
        </article> }</div> }
  </section>
  <app-partner-book [biz]="pbook()" (closed)="pbook.set(null)"/>
  <app-partner-shop [biz]="pshop()" (closed)="pshop.set(null)"/>
  <app-partner-pay [biz]="ppay()" (closed)="ppay.set(null)"/>
  @if (pic()) { <div class="backdrop" (click)="pic.set('')"><img class="big" [src]="pic()" alt="Photo" (click)="$event.stopPropagation()"></div> }`,
  styles: [`.pl{padding:24px 0 90px;display:grid;gap:16px}.srch{padding:16px 18px}.join{padding:14px 18px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.join p{margin:2px 0 0}
  .list{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:14px}.bc{padding:16px 18px;display:grid;gap:8px;align-content:start}.bc h3{margin:0}.bc p{margin:0}
  .ph{display:flex;gap:8px;overflow-x:auto}.ph img{height:110px;width:150px;object-fit:cover;border-radius:12px;cursor:zoom-in;flex:none}
  .pin{background:var(--bg);border:1px solid var(--border);border-radius:99px;padding:3px 10px;font-size:.8rem}.addr{display:flex;gap:6px;align-items:flex-start}.desc{color:var(--muted);font-size:.92rem}
  .tags{display:flex;flex-wrap:wrap;gap:6px}.tag{background:var(--bg);border:1px solid var(--border);padding:3px 9px;border-radius:99px;font-size:.78rem}.acts{gap:8px;margin-top:4px}
  .big{max-width:92vw;max-height:88vh;border-radius:14px}`] })
export class PartnersPage implements OnInit, OnDestroy {
  pa = inject(PartnerAuth); private api = inject(Api); private toast = inject(ToastService); private auth = inject(Auth); private router = inject(Router); pbook = signal<any>(null); pshop = signal<any>(null); ppay = signal<any>(null);
  q = ''; pin = ''; cat = ''; items = signal<any[]>([]); cats = signal<string[]>([]); loading = signal(true); pic = signal(''); file = fileUrl;
  private search$ = new Subject<void>(); private gone$ = new Subject<void>();
  ngOnInit() {
    this.search$.pipe(debounceTime(350), switchMap(() => { this.loading.set(true); return this.api.get<any>('/partner-businesses', { q: this.q.trim(), pincode: this.pin, category: this.cat }).pipe(catchError((e) => { this.toast.err(e); return of({ items: [], categories: [] }); })); }), takeUntil(this.gone$))
      .subscribe((r) => { this.items.set(r.items || []); if (!this.cats().length || !this.cat) this.cats.set(r.categories || []); this.loading.set(false); });
    this.search$.next();
  }
  ngOnDestroy() { this.gone$.next(); this.gone$.complete(); }
  go() { this.search$.next(); }
  digits(v: string) { return (v || '').replace(/\D/g, '').slice(0, 6); }
  dir(b: any) { return 'https://www.google.com/maps/search/?api=1&query=' + (b.location ? b.location.lat + ',' + b.location.lng : encodeURIComponent([b.name, b.address, b.city, b.pincode].filter(Boolean).join(', '))); }
  private needUser(why: string) { if (this.auth.me()?.role === 'user') return true; this.toast.err('Please sign in to ' + why); this.router.navigate(['/login'], { queryParams: { returnUrl: '/partners' } }); return false; }
  bookPartner(b: any) { if (this.needUser('book')) this.pbook.set(b); }
  shopPartner(b: any) { if (this.needUser('shop')) this.pshop.set(b); }
  payPartner(b: any) { if (this.needUser('pay')) this.ppay.set(b); }
}
