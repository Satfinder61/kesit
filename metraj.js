// Yaklaşık metraj («Metraj» sayfası ve Excel): eleman türüne göre beton (m³), kalıp (m²) ve çapa göre donatı (kg).
// Geometri ve donatı 3B modelden (bina.js): beton kutu hacimlerinden, kesişen kısım bir kez sayılır (radye > kolon > perde >
// kiriş ve su basman > döşeme; kolon kat boyunca, kiriş kolon yüzleri arasında, döşeme kiriş yüzleri arasında); donatı temsili
// çubukların boyundan, kolonda ara etriye kolları eklenir. Saf (Node'da sınanır); hesap işçisi sonuca ekler (metrajli).
// ponytail: bindirme, kanca ve kenetlenme çubuk çubuk değil, toplam donatıya PAY olarak eklenir; radyede ve kirişsiz döşemede en sık
// şerit aralığı her yere yayılır (biraz fazla çıkar); eğik kirişte kesişme düşülmez; döşeme kenar kalıbı yok. Kesin metraj projeden.
import { binaModeli, donatiCubuklari, cubukOku } from './bina.js';

export const PAY = 0.1; // bindirme, kanca ve kenetlenme payı (toplam donatıya)
const TURLER = [['doseme', 'Döşeme'], ['kiris', 'Kiriş'], ['kolon', 'Kolon'], ['perde', 'Perde'], ['radye', 'Radye'], ['subasman', 'Su basman perdesi']];
const ONCE = { radye: 0, kolon: 1, perde: 2, kiris: 3, subasman: 3, doseme: 4 }; // kesişen hacmi önce gelen sayar
const m = v => v / 1000;
export const kgM = phi => Math.PI * phi * phi / 4 * 7.85e-3; // φ mm çubuğun 1 m'si, kg (çelik 7850 kg/m³)

// Kutu → eksene paralel sınırlar [x0, x1, y0, y1, z0, z1]; eğik kutuda null
function sinir(k) {
  const x = Math.abs(k.u[0]) > 1 - 1e-9, y = Math.abs(k.u[1]) > 1 - 1e-9;
  if (!x && !y) return null;
  const [hx, hy] = x ? [k.a, k.b] : [k.b, k.a];
  return [k.c[0] - hx, k.c[0] + hx, k.c[1] - hy, k.c[1] + hy, k.c[2] - k.h, k.c[2] + k.h];
}
function kesisim(p, q) {
  let v = 1;
  for (let i = 0; i < 6; i += 2) { const d = Math.min(p[i + 1], q[i + 1]) - Math.max(p[i], q[i]); if (d <= 1e-12) return 0; v *= d; }
  return v;
}

// Kalıp: kolon ve perde kiriş/döşeme altına dek, kiriş altı ve iki yanı (dış aksta dış yüz tam boy), döşeme altı, radye ve su basman yanları
function kalip(el, beton, r) {
  const e = el.e, k = el.kutular[0], f = r.katlar?.[el.kat - 1] ?? r, hD = m(f.h ?? f.dosemeler?.[0]?.h ?? 0);
  switch (el.tip) {
    case 'kolon': return 2 * m(e.b + e.h) * Math.max(0, 2 * k.h - el.geo.kirisH);
    case 'perde': return 2 * (2 * k.a + 2 * k.b) * Math.max(0, 2 * k.h - hD);
    case 'kiris': { const Ln = beton / (m(e.b) * m(e.h)), yan = Math.max(0, m(e.h) - hD); return Ln * (m(e.b) + 2 * yan + ((f.ag ?? r.ag).hatlar[e.hat]?.dis ? hD : 0)); }
    case 'doseme': return (el.geo.x1 - el.geo.x0) * (el.geo.y1 - el.geo.y0);
    case 'radye': return 2 * (2 * k.a + 2 * k.b) * 2 * k.h;
    case 'subasman': return 2 * 2 * k.a * 2 * k.h;
  }
  return 0;
}

// Kolonda ara etriye kolları (kol «3×2»: x doğrultusunda 3 kol): temsili çizimde yalnız dış etriye var
function araKol(el, etriyeSayisi) {
  const e = el.e, es = cubukOku(e.etrSar), ex = (e.kx ?? 2) - 2, ey = (e.ky ?? 2) - 2;
  if (!es || (ex <= 0 && ey <= 0)) return null;
  return { phi: es.phi, L: etriyeSayisi * (Math.max(0, ex) * m(e.b - 50) + Math.max(0, ey) * m(e.h - 50)) };
}

const topla = (a, b, k = 1) => { for (const [p, v] of Object.entries(b)) a[p] = (a[p] ?? 0) + v * k; return a; };
const ozetle = s => { const t = Object.values(s.donati).reduce((x, v) => x + v, 0); return Object.assign(s, { ton: t / 1000, oran: s.beton > 0 ? t / s.beton : null }); };

// Satırlar: eleman türleri (yalnız olanlar), PAY satırı, Toplam. donati: { φ: kg }. Her satır gecti: true (koşul yok).
export function metraj(r, g) {
  const model = binaModeli(r, g), katta = new Map();
  for (const el of model.elemanlar) for (const k of el.kutular) {
    const s = sinir(k); if (!s) continue;
    if (!katta.has(el.kat)) katta.set(el.kat, []);
    katta.get(el.kat).push({ once: ONCE[el.tip], s });
  }
  const tur = new Map(TURLER.map(([tip, ad]) => [tip, { ad, tip, adet: 0, beton: 0, kalip: 0, donati: {}, gecti: true }]));
  for (const el of model.elemanlar) {
    const S = tur.get(el.tip); if (!S) continue;
    const once = ONCE[el.tip], komsu = [...katta.get(el.kat) ?? [], ...katta.get(el.kat + 1) ?? []].filter(x => x.once < once);
    let v = 0;
    for (const k of el.kutular) { v += 8 * k.a * k.b * k.h; const s = sinir(k); if (s) for (const x of komsu) v -= kesisim(s, x.s); }
    S.adet++; S.beton += v; S.kalip += kalip(el, v, r);
    let etr = 0;
    for (const c of donatiCubuklari(el, { sinir: Infinity })) {
      const phi = Math.round(c.r * 2000);
      S.donati[phi] = (S.donati[phi] ?? 0) + kgM(phi) * Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]);
      if (c.tur === 'etriye') etr++;
    }
    const ak = el.tip === 'kolon' && araKol(el, etr / 4);
    if (ak) S.donati[ak.phi] = (S.donati[ak.phi] ?? 0) + kgM(ak.phi) * ak.L;
  }
  const satirlar = [...tur.values()].filter(s => s.adet).map(ozetle);
  const ara = satirlar.reduce((a, s) => topla(a, s.donati), {});
  const pay = ozetle({ ad: `Bindirme ve kanca payı (%${Math.round(PAY * 100)})`, tip: 'pay', adet: null, beton: null, kalip: null, donati: topla({}, ara, PAY), gecti: true });
  const toplam = ozetle({ ad: 'Toplam', tip: 'toplam', adet: satirlar.reduce((a, s) => a + s.adet, 0), beton: satirlar.reduce((a, s) => a + s.beton, 0),
    kalip: satirlar.reduce((a, s) => a + s.kalip, 0), donati: topla(topla({}, ara), pay.donati), gecti: true });
  return { satirlar: [...satirlar, pay, toplam], caplar: Object.keys(toplam.donati).map(Number).sort((a, b) => a - b) };
}

// Hesap sonucuna metraj ekler (işçi ve eşzamanlı yol). Metraj hatası hesabı durdurmaz: { hata } kalır, sayfa söyler.
export function metrajli(r, g) {
  if (!r) return r;
  try { r.metraj = metraj(r, g); } catch (e) { r.metraj = { hata: String(e?.message ?? e), satirlar: [], caplar: [] }; }
  return r;
}
