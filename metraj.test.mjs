import assert from 'node:assert/strict';
import { zincirHesap } from './zincir.js';
import { cubukOku, donatiCubuklari, binaModeli } from './bina.js';
import { metraj, metrajli, kgM, PAY } from './metraj.js';
import { yeniDurum, excelSayfalar } from './calisma.js';

// Tanıtım sayfasındaki örnek: 4 5 4 × 5 4,5 m, 5 kat, kirişli plak
const g = { ax: [4, 5, 4], ay: [5, 4.5], katSayisi: 5, H: 3000, beton: 'C30', celik: 'B420C', dosemeTuru: 'plak', disAralik: 500, disGen: 120,
  dolgu: 0, gKaplama: 1.5, q: 2, kullanim: 'konut', duvarDis: 0, duvarIc: 0, duvarDisTur: 'tugla19', dosemeDuvar: true,
  sds: 1, kDeprem: 1, zemin: 400, Df: 1.5, tasma: 0.75, yanalTutulu: true };
const r = zincirHesap(g), M = metraj(r, g), sat = ad => M.satirlar.find(s => s.ad === ad), yakin = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);
const n = g.katSayisi, H = g.H / 1000, mm = v => v / 1000;

// Radye: Bx · By · h; kalıp çevre × h
yakin(sat('Radye').beton, r.radye.Bx * r.radye.By * mm(r.radye.h));
yakin(sat('Radye').kalip, 2 * (r.radye.Bx + r.radye.By) * mm(r.radye.h));
// Kolon: kat boyunca b · h · H, her katta
yakin(sat('Kolon').beton, n * r.kolonlar.reduce((s, c) => s + mm(c.b) * mm(c.h) * H, 0));
assert.equal(sat('Kolon').adet, n * r.kolonlar.length);
// Kiriş: kolon yüzleri arası (uçtaki kolonun kiriş doğrultusundaki yarı boyu düşülür)
const kolonBul = (x, y) => r.ag.kolonlar.find(c => Math.abs(c.x - x) < 1e-9 && Math.abs(c.y - y) < 1e-9);
const boyut = ad => r.kolonlar.find(c => c.ad === ad);
const kirisV = r.kirisler.reduce((s, e) => {
  const hat = r.ag.hatlar[e.hat], x = hat.yon === 'x', uc = t => { const p = x ? kolonBul(t, r.ag.ys[hat.no]) : kolonBul(r.ag.xs[hat.no], t); return p ? mm(x ? boyut(p.ad).b : boyut(p.ad).h) / 2 : 0; };
  return s + mm(e.b) * mm(e.h) * (e.L - uc(e.x0) - uc(e.x1));
}, 0);
yakin(sat('Kiriş').beton, n * kirisV);
// Döşeme: kiriş yüzleri arası; köşede kolona taşan parça bir kez sayılır (en çok %3)
const ic = mm(Math.max(...r.kirisler.map(e => e.b)));
const dosV = n * r.dosemeler.reduce((s, d) => s + (d.lx - ic) * (d.ly - ic) * mm(d.h), 0);
assert.ok(sat('Döşeme').beton <= dosV + 1e-9 && sat('Döşeme').beton > 0.97 * dosV);
// Kolon boyuna donatısı: adet · H · birim ağırlık (boyuna çaplar etriye çaplarından ayrı: φ14, φ16)
const boyunaKg = n * r.kolonlar.reduce((s, c) => { const b = cubukOku(c.boyuna); return s + b.n * H * kgM(b.phi); }, 0);
yakin((sat('Kolon').donati[14] ?? 0) + (sat('Kolon').donati[16] ?? 0), boyunaKg, 1e-6);
// Pay satırı ve toplam
const turler = M.satirlar.filter(s => s.tip !== 'pay' && s.tip !== 'toplam'), pay = M.satirlar.at(-2), top = M.satirlar.at(-1);
for (const p of M.caplar) {
  const ara = turler.reduce((s, t) => s + (t.donati[p] ?? 0), 0);
  yakin(pay.donati[p], PAY * ara); yakin(top.donati[p], (1 + PAY) * ara);
}
yakin(top.beton, turler.reduce((s, t) => s + t.beton, 0));
yakin(top.ton * 1000, Object.values(top.donati).reduce((s, v) => s + v, 0));
assert.ok(top.oran > 60 && top.oran < 160, `kg/m³ ${top.oran}`); // betonarme binada olağan aralık

// Metraj sınırsız sayar, 3B çizim 4000 çubukta keser
const radye = binaModeli(r, g).elemanlar.find(e => e.tip === 'radye');
assert.ok(donatiCubuklari(radye).length <= 4000);
assert.ok(donatiCubuklari(radye, { sinir: Infinity }).length >= donatiCubuklari(radye).length);

// Katlı hesap ve dişli döşeme de çalışır; metraj hatası hesabı durdurmaz
const k = metraj(zincirHesap({ ...g, katYukseklikleri: [3400, 3000, 3000, 3000, 3000] }), { ...g, katYukseklikleri: [3400, 3000, 3000, 3000, 3000] });
assert.equal(k.satirlar.find(s => s.ad === 'Kolon').adet, n * r.kolonlar.length);
const d = metraj(zincirHesap({ ...g, dosemeTuru: 'disli' }), { ...g, dosemeTuru: 'disli' });
assert.ok(d.satirlar.find(s => s.ad === 'Döşeme').beton < sat('Döşeme').beton * 2);
assert.ok(metrajli({ ag: null }, g).metraj.hata);

// Excel'de «Metraj» sayfası: eleman türleri, pay, Toplam (ham sayı)
const ms = excelSayfalar(yeniDurum()).find(x => x.ad === 'Metraj'), bc = ms.sutunlar.findIndex(c => c.baslik === 'Beton (m³)');
assert.equal(ms.satirlar.at(-1)[0], 'Toplam');
assert.ok(typeof ms.satirlar.at(-1)[bc] === 'number' && ms.satirlar.at(-1)[bc] > 0);

console.log('metraj testleri geçti');
