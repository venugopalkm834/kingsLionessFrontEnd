import { Component, EventEmitter, Input, OnDestroy, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { Api, ToastService } from '../core/core';
import { MapComponent } from './map';

export interface LatLng { lat: number; lng: number; }

/**
 * Pick a location on a map. Four ways: current location (GPS), find from the typed address, paste coordinates or a Google Maps link, tap or drag on the map.
 * Used by partners; [resolveUrl] is the API route that opens short Google Maps links for the signed-in user type.
 */
@Component({ selector: 'app-location-picker', standalone: true, imports: [FormsModule, LucideAngularModule, MapComponent], template: `
  <div class="row wrap mb" style="gap:8px">
    <button type="button" class="btn btn-ghost btn-sm" (click)="locate()" [disabled]="locating()"><lucide-icon name="crosshair" [size]="15"/> {{locating() ? 'Finding you…' : 'Use my current location'}}</button>
    <button type="button" class="btn btn-ghost btn-sm" (click)="findAddress()" [disabled]="finding()"><lucide-icon name="map-pin" [size]="15"/> {{finding() ? 'Searching…' : 'Find my address on map'}}</button>
    @if (value && wantAddress) { <button type="button" class="btn btn-ghost btn-sm" (click)="fillFromPin(false)" [disabled]="filling()"><lucide-icon name="map-pin" [size]="15"/> {{filling() ? 'Reading address…' : 'Fill address from pin'}}</button> }
    @if (value) { <button type="button" class="btn btn-ghost btn-sm" (click)="set(null)"><lucide-icon name="trash-2" [size]="15"/> Remove pin</button> }
    <span class="sm muted">{{value ? 'Pin set: ' + value.lat + ', ' + value.lng : 'No pin yet'}}</span>
    @if (value && acc() !== null) { <span class="q" [class.good]="acc()! <= 50" [class.fair]="acc()! > 50 && acc()! <= 200" [class.poor]="acc()! > 200">{{acc()! <= 50 ? 'Exact' : acc()! <= 200 ? 'Good' : 'Rough'}} · about {{acc()}} m</span> }</div>
  @if (value && acc() !== null && acc()! > 100) { <p class="sm muted mb">This reading is rough (the blue circle shows how far off it could be). Laptops have no GPS. For the exact spot: open this page on your phone with Location on and stand at the place, or switch the map to <b>Satellite</b> and drag the pin onto the building.</p> }
  <div class="field"><label>Paste location from Google Maps (most exact)</label>
    <div class="row" style="gap:8px"><input class="grow" placeholder="12.971599, 77.594566  or a Google Maps link (short links work too)" autocomplete="off" [(ngModel)]="ll" [ngModelOptions]="{standalone: true}" (keydown.enter)="$event.preventDefault(); usePasted()"><button type="button" class="btn btn-gold btn-sm" (click)="usePasted()">Set pin</button></div>
    <span class="hint">On a computer: open maps.google.com, right-click the place and click the numbers at the top of the menu to copy them. On a phone: press and hold on the place, then copy the numbers.</span></div>
  <app-map [pick]="true" [point]="value" [accuracy]="acc()" (picked)="set($event); acc.set(null)"/>`,
  styles: [`.q{font-size:.76rem;font-weight:700;border-radius:99px;padding:2px 9px;border:1px solid var(--border)}.q.good{background:#E8F7EE;color:#14532D;border-color:#A8DDBC}.q.fair{background:#FFF6E0;color:#6B4E00;border-color:#F1D48A}.q.poor{background:#FDECEA;color:#8A1F11;border-color:#F3B7AF}`],
})
export class LocationPickerComponent implements OnDestroy {
  private api = inject(Api); private toast = inject(ToastService);
  @Input() value: LatLng | null = null; @Output() valueChange = new EventEmitter<LatLng | null>();
  /** Text used by "Find my address on map" (address, city, pincode). */
  @Input() addressParts: string[] = [];
  @Input() resolveUrl = '/partner/resolve-map-link';
  /** Show "Fill address from pin" and send the street address, city and pincode of the pin to the parent. */
  @Input() wantAddress = false;
  @Output() addressFound = new EventEmitter<{ address: string; city: string; pincode: string; auto: boolean }>();
  filling = signal(false);
  ll = ''; acc = signal<number | null>(null); locating = signal(false); finding = signal(false); private watch: number | null = null; private stopT: any;
  set(v: LatLng | null) { this.value = v; this.valueChange.emit(v); if (!v) this.acc.set(null); }
  ngOnDestroy() { this.stopLocate(); }
  private stopLocate() { if (this.watch !== null) { navigator.geolocation.clearWatch(this.watch); this.watch = null; } clearTimeout(this.stopT); this.locating.set(false); }
  locate() {
    if (!navigator.geolocation) return this.toast.err('This browser cannot find your location. Tap the map instead.');
    if (!window.isSecureContext) return this.toast.err('Location works only on a secure (https) page. Tap the map instead.');
    this.stopLocate(); this.locating.set(true); this.acc.set(null); let best: GeolocationPosition | null = null;
    const finish = () => {
      this.stopLocate();
      if (!best) return void this.byInternet();
      const a = Math.round(best.coords.accuracy);
      if (a > 500) this.toast.err(`Your device gave only an approximate place (about ${a} m). Use "Find my address on map", paste a Google Maps location, or drag the pin.`);
      else this.toast.ok(`Location set (accurate to about ${a} m). You can still drag the pin.`);
      if (this.wantAddress && a <= 300) this.fillFromPin(true);
    };
    this.watch = navigator.geolocation.watchPosition((p) => {
      if (!best || p.coords.accuracy < best.coords.accuracy) { best = p; this.set({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }); this.acc.set(Math.round(p.coords.accuracy)); }
      if (p.coords.accuracy <= 15) finish();
    }, (e) => {
      if (best) return finish();
      this.stopLocate();
      if (e.code !== 1) return void this.byInternet();
      this.toast.err(e.code === 1 ? 'Location access is blocked. Tap the lock icon next to the web address, allow Location, then try again. Or tap the map.'
        : e.code === 2 ? 'Your device could not find its position. Turn on GPS or Wi-Fi, or tap the map.' : 'Finding your location took too long. Try again, or tap the map.');
    }, { enableHighAccuracy: true, timeout: 35000, maximumAge: 0 });
    this.stopT = setTimeout(finish, 30000);
  }
  /** Last resort when the device gives no GPS (common on laptops): place the pin from the internet connection. City level only. */
  async byInternet() {
    this.locating.set(true);
    try {
      const r = await fetch('https://ipwho.is/', { headers: { Accept: 'application/json' } });
      const j: any = r.ok ? await r.json() : null;
      if (!j || j.success === false || !isFinite(+j.latitude) || !isFinite(+j.longitude)) throw new Error('none');
      this.set({ lat: +(+j.latitude).toFixed(6), lng: +(+j.longitude).toFixed(6) }); this.acc.set(5000);
      this.toast.ok('Your device could not give GPS, so the pin is placed from your internet connection (about your city only). Drag the pin to your exact spot, or paste a Google Maps location.');
    } catch { this.toast.err('Could not find your location. Paste a Google Maps location below, use "Find my address on map", or tap the map.'); }
    finally { this.locating.set(false); }
  }
  async findAddress() {
    const parts = this.addressParts.map((x) => (x || '').trim()).filter(Boolean);
    const tries = [parts.join(', '), parts.slice(1).join(' '), parts[parts.length - 1] || ''].filter((x) => x.length >= 5);
    if (!tries.length) return this.toast.err('Type the address and 6-digit pincode first.');
    this.finding.set(true);
    try {
      for (const q of tries) {
        const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=' + encodeURIComponent(q), { headers: { Accept: 'application/json' } });
        const j: any[] = r.ok ? await r.json() : [];
        if (j[0] && isFinite(+j[0].lat) && isFinite(+j[0].lon)) {
          this.set({ lat: +(+j[0].lat).toFixed(6), lng: +(+j[0].lon).toFixed(6) });
          this.toast.ok(q === tries[0] ? 'Pin placed from the address. Drag it to the exact spot.' : 'Exact address not found. Pin placed near the area. Drag it to the exact spot.'); return;
        }
      }
      this.toast.err('Address not found on the map. Tap the map to place the pin.');
    } catch { this.toast.err('Could not search the map right now. Tap the map to place the pin.'); }
    finally { this.finding.set(false); }
  }
  /** Turns the pin into a street address, city and pincode (OpenStreetMap). auto = true fills only what is empty. */
  async fillFromPin(auto: boolean) {
    const v = this.value; if (!v) return; this.filling.set(true);
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${v.lat}&lon=${v.lng}`, { headers: { Accept: 'application/json' } });
      const j: any = r.ok ? await r.json() : null; const a = j?.address;
      if (!a) { if (!auto) this.toast.err('Could not read an address for this pin. Type it yourself.'); return; }
      const line = [a.house_number, a.building, a.road || a.pedestrian || a.footway, a.neighbourhood, a.suburb || a.city_district].filter(Boolean).join(', ');
      this.addressFound.emit({ address: line || (j.display_name || '').split(',').slice(0, 3).join(',').trim(), city: a.city || a.town || a.village || a.municipality || a.county || a.state_district || '', pincode: String(a.postcode || '').replace(/\D/g, '').slice(0, 6), auto });
      if (!auto) this.toast.ok('Address filled from the pin. Check it and add your house or shop number.');
    } catch { if (!auto) this.toast.err('Could not read the address right now. Type it yourself.'); }
    finally { this.filling.set(false); }
  }
  usePasted() {
    let t = (this.ll || '').trim(); try { t = decodeURIComponent(t); } catch { /* keep as typed */ } const num = '(-?\\d{1,3}(?:\\.\\d+)?)';
    const m = t.match(new RegExp('^' + num + '\\s*[, ]\\s*' + num + '$')) || t.match(new RegExp('@' + num + ',' + num)) || t.match(new RegExp('!3d' + num + '!4d' + num)) || t.match(new RegExp('[?&](?:q|ll|query|destination)=' + num + ',' + num)) || (() => { const d = t.match(/-?\d{1,3}\.\d+/g); return d && d.length >= 2 ? [t, d[0], d[1]] : null; })();
    if (!m && /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(t)) {
      this.finding.set(true);
      this.api.post<{ location: LatLng }>(this.resolveUrl, { url: t }).subscribe({ next: (r) => { this.finding.set(false); this.set({ ...r.location }); this.ll = ''; this.toast.ok('Pin set from your Google Maps link'); }, error: (e) => { this.finding.set(false); this.toast.err(e); } });
      return;
    }
    if (!m) return this.toast.err(/goo\.gl|maps\.app/.test(t) ? 'That link could not be read. Open it, then copy the two numbers (latitude, longitude) or the long address from the browser.' : 'Paste the two numbers, for example 12.971599, 77.594566, or a long Google Maps link.');
    const lat = +m[1], lng = +m[2];
    if (lat < 6 || lat > 37.5 || lng < 68 || lng > 98) return this.toast.err('These numbers are not in India. Check that latitude comes first, then longitude.');
    this.set({ lat: +lat.toFixed(6), lng: +lng.toFixed(6) }); this.ll = ''; this.toast.ok('Pin set from the pasted location');
  }
}
