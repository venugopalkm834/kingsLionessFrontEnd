import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { COMMON } from '../../shared/common';
import { Api, ToastService, PartnerAuth, inr, toPaise, fileUrl } from '../../core/core';

const IFSC = /^[A-Za-z]{4}0[A-Za-z0-9]{6}$/;
/* ============ VENDOR PANEL: wallet, bank details with passbook, withdrawals (admin approves each one) ============ */
@Component({ standalone: true, imports: [...COMMON, RouterLink], template: `
  <section class="container vw">
    <div class="page-head"><div><h2>My wallet</h2><p class="muted">Partner ID <b class="mono">{{d()?.partnerId}}</b> · {{d()?.name}}</p></div>
      <a class="btn btn-ghost btn-sm" routerLink="/partner-portal/dashboard"><lucide-icon name="briefcase" [size]="15"/> My businesses</a></div>
    @if (!d()) { <app-skeleton [n]="3" [h]="100"/> } @else {
    <div class="grid g3">
      <div class="card hero"><div class="sm">Wallet balance</div><div class="big">{{inr(d().balance)}}</div><div class="sm">{{d().balance < 0 ? 'Amount you owe' : 'Available to withdraw'}}</div></div>
      @if (d().balance < 0) { <div class="card" style="border-color:#F3B7AF;background:#FDECEA"><p class="sm" style="margin:0"><b>Your wallet is below zero.</b> The administrator deducted money. New payments first clear {{inr(-d().balance)}}, and you can withdraw again once the balance is above zero.</p></div> }
      <div class="card st"><div class="sm muted">Received amount</div><div class="num">{{inr(d().totalReceived)}}</div><div class="sm muted">Booking, order and transfer payments</div></div>
      <div class="card st"><div class="sm muted">Withdrawn</div><div class="num">{{inr(d().totalWithdrawn)}}</div><div class="sm muted">{{d().pending ? inr(d().pending) + ' waiting for approval' : 'After commission, approved'}}</div></div></div>

    <div class="card sec"><h3 class="mb">Withdraw money</h3>
      @if (!d().bank) { <p class="muted">Add your bank details below before you can withdraw.</p> }
      @else {
      <p class="muted sm mb">Money goes to {{d().bank.bankName}} {{d().bank.masked}}. Each request is approved by our team. Commission: <b>{{d().commissionPercent}}%</b> of the amount is kept by the platform. Minimum {{inr(d().minWithdrawal)}}.</p>
      <div class="grid g2"><div class="field"><label for="w-amt">Amount (₹)</label><input id="w-amt" type="number" inputmode="decimal" min="1" [(ngModel)]="amt" placeholder="e.g. 5000"></div>
        <div class="field"><label>You will receive</label><div class="net">{{inr(netOf())}}<span class="sm muted"> after {{inr(feeOf())}} commission</span></div></div></div>
      <button type="button" class="btn btn-gold" [disabled]="busy()" (click)="withdraw()">{{busy() ? 'Sending…' : 'Request withdrawal'}}</button> }</div>

    <div class="card sec"><h3 class="mb">Bank details</h3>
      @if (d().bank && !edit()) {
        <div class="bk"><div><b>{{d().bank.bankName}}</b> <span class="mono">{{d().bank.masked}}</span><div class="sm muted">{{d().bank.holderName}} · {{d().bank.ifsc}} · {{d().bank.type}}</div></div>
          <div class="sm">@if (d().bank.passbook) { Passbook: <a [href]="file(d().bank.passbook)" target="_blank" rel="noopener">View</a> · <label class="lnk">Replace<input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" hidden (change)="newPassbook($event)"></label> } @else { <label class="lnk">Upload passbook<input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" hidden (change)="newPassbook($event)"></label> }</div></div>
        <button type="button" class="btn btn-ghost btn-sm" style="margin-top:10px" (click)="edit.set(true)">Change bank details</button>
      } @else {
        <div class="grid g2"><div class="field"><label for="b-h">Account holder name</label><input id="b-h" [(ngModel)]="b.holderName" autocomplete="off"></div>
          <div class="field"><label for="b-n">Bank name</label><input id="b-n" [(ngModel)]="b.bankName" autocomplete="off"></div>
          <div class="field"><label for="b-a">Account number</label><input id="b-a" inputmode="numeric" [(ngModel)]="b.accountNumber" (ngModelChange)="b.accountNumber = digits(b.accountNumber)" autocomplete="off"></div>
          <div class="field"><label for="b-i">IFSC code</label><input id="b-i" maxlength="11" style="text-transform:uppercase" [(ngModel)]="b.ifsc" autocomplete="off"></div>
          <div class="field"><label for="b-t">Account type</label><select id="b-t" [(ngModel)]="b.type"><option value="savings">Savings</option><option value="current">Current</option></select></div>
          <div class="field"><label for="b-p">Bank passbook (photo or PDF)</label><input id="b-p" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" (change)="pick($event)"><span class="hint">First page with name, account number and IFSC. Max 5 MB.</span></div></div>
        <div class="row wrap" style="gap:8px"><button type="button" class="btn btn-primary" [disabled]="bbusy()" (click)="saveBank()">{{bbusy() ? 'Saving…' : 'Save bank details'}}</button>@if (d().bank) { <button type="button" class="btn btn-ghost" (click)="edit.set(false)">Cancel</button> }</div> }</div>

    <div class="card sec"><h3 class="mb">Withdrawal requests</h3>
      @if (!d().withdrawals.length) { <p class="muted">No withdrawal requests yet.</p> } @else {
      <div class="tbl-wrap"><table class="stack-m"><thead><tr><th>Date</th><th>Amount</th><th>Commission</th><th>You get</th><th>Status</th></tr></thead><tbody>
        @for (w of d().withdrawals; track w._id) { <tr><td data-l="Date">{{w.createdAt | date:'d MMM y, h:mm a'}}</td><td data-l="Amount">{{inr(w.amount)}}</td><td data-l="Commission">{{inr(w.commission)}} ({{w.commissionPercent}}%)</td><td data-l="You get">{{inr(w.net)}}</td>
          <td data-l="Status"><app-badge [v]="w.status"/>@if (w.status === 'rejected' && w.remarks) { <div class="sm muted">{{w.remarks}}</div> }</td></tr> }</tbody></table></div> }</div>

    <div class="card sec"><h3 class="mb">Wallet statement</h3>
      @if (!d().transactions.length) { <p class="muted">Payments from customers will appear here.</p> } @else {
      <div class="tbl-wrap"><table class="stack-m"><thead><tr><th>Date</th><th>Type</th><th>Amount</th><th>Balance</th><th>Note</th></tr></thead><tbody>
        @for (t of d().transactions; track t._id) { <tr><td data-l="Date">{{t.createdAt | date:'d MMM y, h:mm a'}}</td><td data-l="Type">{{label(t.type)}}</td>
          <td data-l="Amount" [style.color]="plus(t.type) ? 'var(--ok,#15803d)' : 'var(--danger,#b91c1c)'">{{plus(t.type) ? '+' : '−'}}{{inr(t.amount)}}</td><td data-l="Balance">{{inr(t.balanceAfter)}}</td><td data-l="Note">{{t.note}}</td></tr> }</tbody></table></div> }</div>
    }
  </section>`,
  styles: [`.vw{padding:24px 0 90px;display:grid;gap:16px}.hero{padding:20px;background:var(--ink);color:#fff}.hero .big{font-size:2rem;font-weight:800;color:var(--gold-2)}.st{padding:18px}.st .num{font-size:1.5rem;font-weight:800}
  .sec{padding:18px 20px}.net{font-size:1.25rem;font-weight:800;padding:10px 0}.bk{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}.lnk{color:var(--gold-deep);font-weight:700;text-decoration:underline;cursor:pointer}`] })
export class PartnerWalletPage implements OnInit {
  private api = inject(Api); private toast = inject(ToastService); pa = inject(PartnerAuth);
  d = signal<any>(null); edit = signal(false); busy = signal(false); bbusy = signal(false); amt: number | null = null; passbook: File | null = null; file = fileUrl; inr = inr;
  b = { holderName: '', bankName: '', accountNumber: '', ifsc: '', type: 'savings' };
  ngOnInit() { this.load(); }
  load() { this.api.get<any>('/partner/wallet').subscribe({ next: (r) => { this.d.set(r); if (!r.bank) this.edit.set(true); }, error: (e) => this.toast.err(e) }); }
  digits(v: string) { return (v || '').replace(/\D/g, '').slice(0, 18); }
  feeOf() { const a = toPaise(this.amt); return Math.round((a * (this.d()?.commissionPercent || 0)) / 100); }
  netOf() { return Math.max(0, toPaise(this.amt) - this.feeOf()); }
  label(t: string) { return ({ credit: 'Received', debit: 'Deducted', withdrawal: 'Withdrawal', refund: 'Refund' } as any)[t] || t; }
  plus(t: string) { return t === 'credit' || t === 'refund'; }
  private okFile(f: File | null | undefined) { if (!f) return true; if (!/^(image\/(png|jpeg|webp)|application\/pdf)$/.test(f.type) || f.size > 5 * 1024 * 1024) { this.toast.err('Passbook must be a JPG, PNG, WEBP or PDF under 5 MB'); return false; } return true; }
  pick(e: Event) { const el = e.target as HTMLInputElement; const f = el.files?.[0] || null; if (!this.okFile(f)) { el.value = ''; this.passbook = null; return; } this.passbook = f; }
  saveBank() {
    const b = this.b; const acc = b.accountNumber.replace(/\s/g, '');
    if (b.holderName.trim().length < 2 || b.bankName.trim().length < 2) return this.toast.err('Enter the account holder and bank name');
    if (!/^\d{9,18}$/.test(acc)) return this.toast.err('Account number must be 9 to 18 digits');
    if (!IFSC.test(b.ifsc.trim())) return this.toast.err('Enter a valid IFSC, for example HDFC0001234');
    const fd = new FormData(); fd.append('holderName', b.holderName.trim()); fd.append('bankName', b.bankName.trim()); fd.append('accountNumber', acc); fd.append('ifsc', b.ifsc.trim().toUpperCase()); fd.append('type', b.type);
    if (this.passbook) fd.append('passbook', this.passbook); this.bbusy.set(true);
    this.api.put<any>('/partner/bank', fd).subscribe({ next: () => { this.bbusy.set(false); this.edit.set(false); this.passbook = null; this.b = { holderName: '', bankName: '', accountNumber: '', ifsc: '', type: 'savings' }; this.toast.ok('Bank details saved'); this.load(); }, error: (e) => { this.bbusy.set(false); this.toast.err(e); } });
  }
  newPassbook(e: Event) {
    const el = e.target as HTMLInputElement; const f = el.files?.[0]; el.value = ''; if (!f || !this.okFile(f)) return;
    const fd = new FormData(); fd.append('passbook', f);
    this.api.post<any>('/partner/bank/passbook', fd).subscribe({ next: () => { this.toast.ok('Passbook saved'); this.load(); }, error: (er) => this.toast.err(er) });
  }
  withdraw() {
    const a = toPaise(this.amt); const min = this.d().minWithdrawal;
    if (!a || a < min) return this.toast.err('Minimum withdrawal is ' + inr(min));
    if (a > this.d().balance) return this.toast.err('Amount is more than your wallet balance');
    this.busy.set(true);
    this.api.post<any>('/partner/withdraw', { amount: a }).subscribe({ next: () => { this.busy.set(false); this.amt = null; this.toast.ok('Withdrawal requested. Waiting for admin approval.'); this.load(); }, error: (e) => { this.busy.set(false); this.toast.err(e); } });
  }
}
