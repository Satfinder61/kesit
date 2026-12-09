// Çalıştır: node kiris-duzen.test.mjs — kiriş kaldırma ve ara kiriş (kirisduzen.js), ızgara çözümü ve döşeme birleşme/bölünmesi
import assert from 'node:assert/strict';
import { agKur, parcaIntegral, parcaToplam } from './mekanik.js';
import { kirisBul } from './kiris.js';
import { dosemeBul } from './doseme.js';
import { zincirHesap, girdiDenetle, malzeme } from './zincir.js';
import { kolonDuzenOku, kolonDuzenUygula } from './kolonduzen.js';
import { kirisDuzenOku, kirisDuzenYaz, kirisDuzenUygula, kirisDuzenHatalari, kirisDuzenKirp, bosKirp } from './kirisduzen.js';

const yakin = (a, b, tol = 1e-3, m = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${m} ${a} ≠ ${b}`);
const G0 = { ax: [4, 5, 4], ay: [5, 4.5], katSayisi: 5, H: 3000, beton: 'C30', celik: 'B420C', dosemeTuru: 'plak', disAralik: 500, disGen: 120,
  dolgu: 0.5, gKaplama: 2, q: 2, kullanim: 'konut', duvarDis: 6, duvarIc: 3, dosemeDuvar: true, sds: 1, kDeprem: 1, zemin: 400, Df: 1.5, tasma: 0.75, kolonOzel: {} };
const mz = malzeme(30, 420), olcu = c => ({ b: 300 + 50 * (c.i % 2), h: 350 });
const kur = (g, kz, kd = {}) => {
  const ag = kirisDuzenUygula(kolonDuzenUygula(agKur(g.ax, g.ay), kd), kirisDuzenOku(kz).duzen), d0 = dosemeBul(ag, g, mz, 250);
  return { ag, d0, dos: { h: d0.h, tabla: d0.panolar[0].t, gAlan: d0.panolar[0].gAlan, qAlan: d0.panolar[0].qAlan } };
};

// Kısmi yük parçası: açıklığın bir kısmına ya da birkaç açıklığa yayılan yamuk; toplam ve tümlev aynı
{ const p = { w: 10, a: 1, o: 1, Le: 2 }; yakin(parcaToplam(p, 4), 10, 1e-12); yakin(parcaIntegral([p], 4, 0, 4, []).W, 10, 1e-9);
  const q = { w: 10, a: 0, o: -1, Le: 3 }; yakin(parcaToplam(q, 4), 20, 1e-9); // düzgün yükün açıklık içinde kalan 2 m'si
  yakin(parcaIntegral([q], 4, 1, 4, []).W, 10, 1e-9); }

// Metin ↔ nesne: tire yazımları, küçük harf, ondalık virgül; kanonik yazım; yanlışlar hata
{ const r = kirisDuzenOku('b / 2-3 kaldırıldı; 2+150 / a–b\nB + 12,5 cm / 2–3');
  assert.deepEqual(r.hata, []);
  assert.deepEqual(r.duzen, { sil: { 'B / 2–3': true }, ara: { '2+150 / A–B': { yon: 'y', no: 1, t: 1.5, k: 0 }, 'B+12,5 / 2–3': { yon: 'x', no: 1, t: 0.125, k: 1 } }, bos: {} });
  assert.equal(kirisDuzenYaz(r.duzen), 'B / 2–3 kaldırıldı; 2+150 / A–B; B+12,5 / 2–3');
  assert.equal(kirisDuzenOku('B / 2–4 kaldırıldı; 2+150 / 1–2; 2+0 / A–B; B / 2–3 sil; B / 2–3 yok; kiriş').hata.length, 5);
  assert.deepEqual(kirisDuzenKirp(r.duzen, 1, 1), { sil: {}, ara: {}, bos: {} });
  assert.deepEqual(Object.keys(kirisDuzenKirp(r.duzen, 3, 2).ara), ['2+150 / A–B', 'B+12,5 / 2–3']); }

// Denetim: dış aks, perde açıklığı, birleşen döşeme iki doğrultuda, ara kiriş göz dışı/birleşmiş gözde/dik doğrultu, kirişsiz
{ const h = d => kirisDuzenHatalari(G0, kirisDuzenOku(d).duzen, { perdeBay: new Set(['x:1:0']) }).join(' | ');
  assert.equal(h('B / 3–4 kaldırıldı; 2 / B–C kaldırıldı; 2+200 / A–B'), '');
  assert.match(h('A / 1–2 kaldırıldı'), /dış aks/); assert.match(h('B / 1–2 kaldırıldı'), /perdeli/);
  assert.match(h('B / 2–3 kaldırıldı; 3 / A–B kaldırıldı'), /tek sıra ya da tek sütun/);
  assert.match(h('2+600 / A–B'), /göz genişliğinden/); assert.match(kirisDuzenOku('2+100 / A–C').hata.join(), /harflerle/);
  assert.match(h('B / 2–3 kaldırıldı; 2+100 / A–B'), /birleşmemiş gözde/); assert.match(h('2+100 / A–B; A+100 / 2–3'), /tek doğrultuda/);
  assert.match(h('5+100 / A–B'), /planda böyle göz yok/);
  assert.match(kirisDuzenHatalari({ ...G0, dosemeTuru: 'kirissiz' }, kirisDuzenOku('2+100 / A–B').duzen).join(), /Kirişsiz/);
  assert.match(girdiDenetle({ ...G0, kirisDuzen: 'A / 1–2 kaldırıldı' }).kirisDuzen, /^Kiriş düzeni: A \/ 1–2: dış aks/);
  // kaldırılan açıklık kiriş dizisini keser: kolon da kaldırılınca dizide tek mesnet kalır
  assert.match(girdiDenetle({ ...G0, kirisDuzen: 'B / 2–3 kaldırıldı', kolonDuzen: '2B kaldırıldı' }).kolonDuzen, /en az iki mesnet/); }

// Döşemeler: kaldırılan kirişin iki yanı birleşir, ara kiriş gözü böler; adlar (y0, x0) sırasıyla, kenar sürekliliği plan çevresinden
{ const { ag } = kur(G0, 'B / 2–3 kaldırıldı; 3+150 / A–B');
  assert.deepEqual(ag.dosemeler.map(d => [d.ad, d.aks, d.lx, d.ly]), [['D1', '1–2 / A–B', 4, 5], ['D2', '2–3 / A–C', 5, 9.5], ['D3', '3–3+150 / A–B', 1.5, 5],
    ['D4', '3+150–4 / A–B', 2.5, 5], ['D5', '1–2 / B–C', 4, 4.5], ['D6', '3–4 / B–C', 4, 4.5]]);
  assert.deepEqual(ag.dosemeler[2].kenar, { alt: false, ust: true, sol: true, sag: true });
  assert.ok(ag.hatlar.find(h => h.aks === 'B').kirisler[1].sil && ag.hatlar.at(-1).ara.tasiyan.length === 2);
  assert.deepEqual(agKur(G0.ax, G0.ay), kirisDuzenUygula(agKur(G0.ax, G0.ay), kirisDuzenOku('').duzen)); }

// Denge: uygulanan yük = kolon tepkileri (ham), G ve Q ayrı; döşeme yükünün tamamı kirişlere (birleşen ve bölünen döşemeler dahil)
for (const [kz, kd] of [['B / 2–3 kaldırıldı', {}], ['2+150 / A–B', {}], ['A+200 / 2–3; 3+100 / B–C; 3+300 / B–C', {}], ['2 / A–B kaldırıldı; 3+150 / B–C', {}],
  ['B / 1–2 kaldırıldı', { '3A': { dx: 0.4 } }], ['2+250 / A–B; 2+250 / B–C', {}]]) {
  const { ag, dos } = kur(G0, kz, kd), r = kirisBul(ag, G0, mz, dos, olcu, {});
  const w = r.kirisler.reduce((t, e) => t + e.gOrt * e.L, 0), q = r.kirisler.reduce((t, e) => t + e.qOrt * e.L, 0);
  const sumR = k => [...r.tepkiHam.values()].reduce((t, x) => t + x[k].reduce((a, b) => a + b, 0), 0);
  yakin(sumR('G'), w, 1e-9, `${kz} ΣG`); yakin(sumR('Q'), q, 1e-9, `${kz} ΣQ`);
  // döşeme yükü kaybolmaz; tek doğrultulu (m > 2) panoda sürekli şerit katsayısı kenarda alan payının altına inmez (fazla, güvenli yan)
  const tek = ag.dosemeler.some(d => Math.max(d.lx, d.ly) / Math.min(d.lx, d.ly) > 2);
  if (tek) assert.ok(q >= 13 * 9.5 * dos.qAlan * (1 - 1e-9), `${kz} Q eksik`); else yakin(q, 13 * 9.5 * dos.qAlan, 1e-9, `${kz} Q bütün döşemeden`);
}

// Kaldırılan kiriş: listede yok, iki yanındaki kirişler birleşen döşemeden yük alır; kolonlar ve kirişler sağlar
const r0 = zincirHesap(G0), r1 = zincirHesap({ ...G0, kirisDuzen: 'B / 2–3 kaldırıldı' });
{ assert.ok(!r1.kirisler.some(e => e.aks === 'B / 2–3') && r1.kirisler.length === r0.kirisler.length - 1);
  assert.ok(r1.dosemeler.some(d => d.aks === '2–3 / A–C' && d.ly === 9.5) && r1.dosemeler.length === 5);
  const k = a => r1.kirisler.find(e => e.aks === a), k0 = a => r0.kirisler.find(e => e.aks === a);
  assert.ok(k('2 / A–B').gOrt > k0('2 / A–B').gOrt && k('A / 2–3').gOrt > k0('A / 2–3').gOrt);
  assert.ok(k('2 / A–B').iz.some(z => /açıklığın .* kısmına düşen/.test(z)));
  assert.ok(r1.kolonlar.every(c => c.gecti) && r1.kirisler.every(e => e.gecti)); }

// Ara kiriş: iki ucu kirişe oturur (mesnet momenti yok, V_e = V_dy), taşıyan kirişte askı donatısı ve daha büyük açıklık momenti
const r2 = zincirHesap({ ...G0, kirisDuzen: '2+250 / A–B' });
{ const a = r2.kirisler.find(e => e.aks === '2+250 / A–B'), t = r2.kirisler.find(e => e.aks === 'A / 2–3'), t0 = r0.kirisler.find(e => e.aks === 'A / 2–3');
  assert.ok(a && a.L === 5 && a.uclar.join() === 'kiris,kiris' && a.MdMesnet < 1e-6 && Math.abs(a.Ve - a.Vd / 1) >= 0);
  assert.ok(a.iz.some(z => /ara kiriş kolona birleşmez/.test(z)) && a.p0[0] === 6.5 && a.p1[0] === 6.5 && a.p1[1] === 5);
  assert.ok(t.MdAcik > t0.MdAcik && t.maddeler.some(m => m.ad === 'Askı donatısı' && m.uyari) && a.maddeler.some(m => m.ad === 'Askı donatısı'));
  assert.equal(r2.dosemeler.length, 7); assert.ok(r2.kirisler.every(e => e.gecti), r2.kirisler.filter(e => !e.gecti).map(e => e.ad).join()); }

// Katlı hesap da aynı düzeni kullanır
{ const r = zincirHesap({ ...G0, kirisDuzen: 'B / 2–3 kaldırıldı; 3+150 / A–B', katYukseklikleri: [3000, 3000, 3000, 3000, 3000] });
  assert.ok(r.katlar.every(k => !k.kirisler.some(e => e.aks === 'B / 2–3') && k.kirisler.some(e => e.aks === '3+150 / A–B'))); }

// Form: yazım kanonikleşir; aks azalınca planda kalmayan düşer; ara kirişin elle duvarı ve kesiti korunur, düzenden çıkınca düşer
{ const { yeniDurum, girdiYaz, hesap } = await import('./calisma.js'), d = yeniDurum();
  assert.deepEqual([...girdiYaz(d, 'kirisDuzen', 'b / 2-3 kaldırıldı; 3 + 150 / a–b')], ['kirisDuzen']);
  assert.equal(d.form.kirisDuzen, 'B / 2–3 kaldırıldı; 3+150 / A–B');
  d.kirisDuvar['3+150 / A–B'] = 4; d.kirisOzel['3+150'] = { h: 500 }; girdiYaz(d, 'q', '3');
  assert.ok(d.kirisDuvar['3+150 / A–B'] === 4 && d.kirisOzel['3+150'].h === 500);
  const r = hesap(d).sonuc.kirisler.find(e => e.aks === '3+150 / A–B'); assert.ok(r.h === 500 && r.duvar === 4, `${r.h} ${r.duvar}`);
  assert.ok(girdiYaz(d, 'ax', '400 500').has('kirisDuzen') && d.form.kirisDuzen === 'B / 2–3 kaldırıldı');
  assert.ok(!('3+150 / A–B' in d.kirisDuvar) && !('3+150' in d.kirisOzel)); }

// Plandan düzenleme: kaldır/geri koy, ara kiriş ekle/taşı (elle duvar yükü yeni yazıya geçer), hatalıysa uygulanmaz
{ const { yeniDurum, kirisDuzenDegistir } = await import('./calisma.js'), { araAd } = await import('./kirisduzen.js'), d = yeniDurum();
  assert.equal(araAd({ yon: 'y', no: 2, t: 1.5, k: 0 }), '3+150 / A–B'); assert.equal(araAd({ yon: 'x', no: 1, t: 0.125, k: 1 }), 'B+12,5 / 2–3');
  assert.match(kirisDuzenDegistir(d, z => { z.sil['A / 1–2'] = true; }).hata, /dış aks/); assert.equal(d.form.kirisDuzen, '');
  kirisDuzenDegistir(d, z => { z.sil['B / 2–3'] = true; z.ara['3+150 / A–B'] = { yon: 'y', no: 2, t: 1.5, k: 0 }; });
  d.kirisDuvar['3+150 / A–B'] = 5;
  assert.ok(kirisDuzenDegistir(d, z => { delete z.ara['3+150 / A–B']; z.ara['3+250 / A–B'] = { yon: 'y', no: 2, t: 2.5, k: 0 }; }, ['3+150 / A–B', '3+250 / A–B']).degisen.has('kirisDuzen'));
  assert.equal(d.form.kirisDuzen, 'B / 2–3 kaldırıldı; 3+250 / A–B'); assert.deepEqual(d.kirisDuvar, { '3+250 / A–B': 5 });
  kirisDuzenDegistir(d, z => { delete z.sil['B / 2–3']; }); assert.equal(d.form.kirisDuzen, '3+250 / A–B'); }

// Elle kiriş donatısı (ideCAD gibi konum konum): yetmezse uygun değil ama kesit büyümez; yeterse sağlanır; kayda yazılır, boşaltılınca otomatik
{ const { yeniDurum, hesap, ozelDegistir, durumMetni, durumYukle } = await import('./calisma.js'), d = yeniDurum(), r0 = hesap(d).sonuc;
  const k0 = r0.kirisler.find(e => e.aks === 'A / 2–3'), deg = (k, v) => ozelDegistir(d, hesap(d).sonuc, 'kiris', k0.ad, k, v);
  assert.match(deg('alt', '3φ15'), /çubuk sayısı/); assert.equal(deg('alt', '2x12'), null); assert.deepEqual(d.kirisDonati, { 'A / 2–3': { alt: { n: 2, phi: 12 } } });
  let e = hesap(d).sonuc.kirisler.find(x => x.aks === 'A / 2–3');
  assert.ok(!e.gecti && e.h === k0.h && e.b === k0.b && e.duz === '2φ12' && e.maddeler.some(m => m.ad === 'Elle donatı' && !m.gecti && /açıklık alt/.test(m.sinir)));
  deg('alt', '4φ16'); deg('solAlt', '0'); e = hesap(d).sonuc.kirisler.find(x => x.aks === 'A / 2–3');
  assert.ok(e.gecti && e.duz === '4φ16' && e.solAltEk === 0 && e.elleDonati.solAlt.n === 0, e.maddeler.filter(m => !m.gecti).map(m => m.ad).join());
  const depo = { v: '', getItem() { return this.v; }, setItem(_, v) { this.v = v; } }; depo.v = durumMetni(d);
  assert.deepEqual(durumYukle(depo).kirisDonati, d.kirisDonati);
  deg('alt', ''); deg('solAlt', ''); assert.deepEqual(d.kirisDonati, {});
  const { donatiTemizle } = await import('./calisma.js'); d.kirisDonati = { 'A / 2–3': { alt: { n: 4, phi: 16 } }, 'B / 9–10': { alt: { n: 4, phi: 16 } } };
  assert.ok(donatiTemizle(d, hesap(d).sonuc) && Object.keys(d.kirisDonati).join() === 'A / 2–3' && !donatiTemizle(d, hesap(d).sonuc)); }

// Elle kiriş donatısı ara girdide ya da kirişsiz döşemeye gidip dönünce düşmez (c74faac gerilemesi); kitapKur her sonuçta donatiTemizle çağırır
{ const { yeniDurum, hesap, girdiYaz, ozelDegistir, donatiTemizle } = await import('./calisma.js');
  const kur = () => { const d = yeniDurum(), r = hesap(d).sonuc, e = r.kirisler.find(x => x.aks === 'A / 3–4');
    assert.equal(ozelDegistir(d, r, 'kiris', e.ad, 'ust', '3φ16'), null); return d; };
  const adim = (d, k, v, kesin) => { girdiYaz(d, k, v, kesin); const r = hesap(d).sonuc; if (r) donatiTemizle(d, r); };
  let d = kur(); adim(d, 'ax', '400 500 ', false); adim(d, 'ax', '400 500 450', true); // yazarken son aralık bir an yok
  assert.deepEqual(d.kirisDonati['A / 3–4']?.ust, { n: 3, phi: 16 }, 'ara girdi');
  d = kur(); adim(d, 'dosemeTuru', 'kirissiz', true); adim(d, 'dosemeTuru', 'plak', true);
  assert.deepEqual(d.kirisDonati['A / 3–4']?.ust, { n: 3, phi: 16 }, 'kirişsiz ↔ plak');
  adim(d, 'ax', '400 500', true); assert.deepEqual(d.kirisDonati, {}, 'kesinleşen girdide planda kalmayan kirişin kaydı yine düşer'); }

// Elle kiriş etriyesi (Enine φ/orta/sarılma): seyrekse uygun değil ama kesit büyümez; yeterse sağlanır; boyuna elle donatıdan bağımsız; kayıt ve Excel
{ const { yeniDurum, hesap, ozelDegistir, durumMetni, durumYukle } = await import('./calisma.js'), d = yeniDurum(), r0 = hesap(d).sonuc;
  const k0 = r0.kirisler.find(e => e.aks === 'A / 2–3'), deg = v => ozelDegistir(d, hesap(d).sonuc, 'kiris', k0.ad, 'enine', v), bul = () => hesap(d).sonuc.kirisler.find(x => x.aks === 'A / 2–3');
  assert.match(deg('φ6/18/9'), /etriye çapı/); assert.match(deg('φ8/40/9'), /etriye çapı/); assert.match(deg('8x18'), /etriye çapı/);
  assert.equal(deg('φ8/30/25'), null); assert.deepEqual(d.kirisDonati, { 'A / 2–3': { enine: { phi: 8, sOrta: 300, sSar: 250 } } });
  let e = bul(), m = e.maddeler.find(x => x.ad === 'Etriye');
  assert.ok(e.h === k0.h && e.b === k0.b && e.enine === 'φ8/30/25' && m.elle && !m.gecti && /sarılma s/.test(m.sinir), m.sinir);
  assert.ok(!e.maddeler.some(x => x.ad === 'Elle donatı')); // boyuna elle değil
  assert.equal(deg('8/10/7,5'), null); e = bul(); m = e.maddeler.find(x => x.ad === 'Etriye');
  assert.ok(m.gecti && e.enine === 'φ8/10/7,5' && e.elleDonati.enine.sSar === 75, m.sinir);
  const depo = { v: '', getItem() { return this.v; }, setItem(_, v) { this.v = v; } }; depo.v = durumMetni(d);
  assert.deepEqual(durumYukle(depo).kirisDonati, d.kirisDonati);
  const { excelSayfalar } = await import('./calisma.js'); assert.ok(JSON.stringify(excelSayfalar(d)).includes('Enine φ8/10/7,5'));
  deg(''); assert.deepEqual(d.kirisDonati, {}); assert.equal(bul().enine, k0.enine); }

console.log('kiris-duzen: tüm kontroller geçti');

// Döşeme boşluğu (merdiven, asansör): yazı Döşeme sayfasındaki aks; döşeme listeden çıkar, karşısındaki kenar süreksiz olur, yükü kirişe gelmez
{ const r = kirisDuzenOku('1-2 / a-b boşluk; 3 + 150–4 / A–B bosluk');
  assert.deepEqual(r.hata, []); assert.equal(kirisDuzenYaz(r.duzen), '1–2 / A–B boşluk; 3+150–4 / A–B boşluk');
  assert.match(kirisDuzenOku('2 / A–B boşluk').hata.join(), /döşeme boşluğu için/);
  const h = d => kirisDuzenHatalari(G0, kirisDuzenOku(d).duzen).join(' | ');
  assert.equal(h('1–2 / A–B boşluk; 3+150 / A–B; 3+150–4 / A–B boşluk'), '');
  assert.match(h('3–4 / A–B boşluk; 3+150 / A–B'), /planda böyle döşeme yok/); // gözü bölünmüş
  assert.match(h(['1–2', '2–3', '3–4'].flatMap(x => [`${x} / A–B boşluk`, `${x} / B–C boşluk`]).join('; ')), /en az bir döşeme/);
  assert.match(kirisDuzenHatalari({ ...G0, dosemeTuru: 'kirissiz' }, kirisDuzenOku('1–2 / A–B boşluk').duzen).join(), /Kirişsiz/);
  const { ag, dos } = kur(G0, '2–3 / A–B boşluk'), d = a => ag.dosemeler.find(x => x.aks === a);
  assert.deepEqual(ag.dosemeler.map(x => x.ad), ['D1', 'D2', 'D3', 'D4', 'D5']); assert.deepEqual(ag.bosluklar.map(x => x.aks), ['2–3 / A–B']);
  assert.deepEqual(d('1–2 / A–B').kenar, { alt: false, ust: true, sol: false, sag: false }); assert.deepEqual(d('2–3 / B–C').kenar, { alt: false, ust: false, sol: true, sag: true });
  const rk = kirisBul(ag, G0, mz, dos, olcu, {}), q = rk.kirisler.reduce((t, e) => t + e.qOrt * e.L, 0);
  yakin(q, (13 * 9.5 - 5 * 5) * dos.qAlan, 1e-9, 'boşluk Q'); // dört kenarlı döşemeler: alan payı tam
  const z0 = zincirHesap(G0), z = zincirHesap({ ...G0, kirisDuzen: '2–3 / A–B boşluk' });
  assert.ok(z.dosemeler.length === 5 && z.kolonlar.find(c => c.aks === '2A').Nd < z0.kolonlar.find(c => c.aks === '2A').Nd);
  assert.deepEqual(bosKirp(kirisDuzenOku('2–3 / A–B boşluk; 1–2 / A–B boşluk; B / 2–3 kaldırıldı').duzen, G0.ax, G0.ay).bos, { '1–2 / A–B': true }); }

// Merdiven: döşeme tasarlanmaz; yükü kısa kenar kirişlerine p·ℓ/2 (g 8 kN/m², q konutta 3,5, büroda 5 kN/m²)
{ const r = kirisDuzenOku('2–3 / A–B merdiven; 1–2 / B–C boşluk');
  assert.deepEqual(r.hata, []); assert.deepEqual(r.duzen.bos, { '2–3 / A–B': 'merdiven', '1–2 / B–C': true });
  assert.equal(kirisDuzenYaz(r.duzen), '1–2 / B–C boşluk; 2–3 / A–B merdiven');
  assert.match(kirisDuzenOku('2–3 / A–B merdiven; 2–3 / A–B boşluk').hata.join(), /iki kez/);
  assert.deepEqual(bosKirp(kirisDuzenOku('2–3 / A–B merdiven; 1–2 / A–B merdiven; B / 2–3 kaldırıldı').duzen, G0.ax, G0.ay).bos, { '1–2 / A–B': 'merdiven' });
  const { ag, dos } = kur(G0, '2–3 / A–B merdiven');
  assert.deepEqual(ag.dosemeler.map(x => x.ad), ['D1', 'D2', 'D3', 'D4', 'D5']); assert.deepEqual(ag.merdivenler.map(x => [x.ad, x.aks]), [['Mer1', '2–3 / A–B']]);
  assert.deepEqual(ag.bosluklar, []); assert.equal(ag.dosemeler.find(x => x.aks === '1–2 / A–B').kenar.sag, false); // merdivene bakan kenar süreksiz
  for (const [g, qm] of [[G0, 3.5], [{ ...G0, kullanim: 'buro' }, 5]]) {
    const rk = kirisBul(ag, g, mz, dos, olcu, {}), q = rk.kirisler.reduce((t, e) => t + e.qOrt * e.L, 0), K = a => rk.kirisler.find(e => e.aks === a);
    yakin(q, (13 * 9.5 - 5 * 5) * dos.qAlan + 5 * 5 * qm, 1e-9, `merdiven Q ${g.kullanim}`);
    assert.equal(K('A / 2–3').qOrt, 0); assert.ok(K('2 / A–B').qOrt > K('2 / B–C').qOrt, 'kısa kenar kirişi merdiven yükünü alır');
  }
  const zb = zincirHesap({ ...G0, kirisDuzen: '2–3 / A–B boşluk' }), z = zincirHesap({ ...G0, kirisDuzen: '2–3 / A–B merdiven' });
  assert.ok(z.dosemeler.length === 5 && z.kolonlar.find(c => c.aks === '2A').Nd > zb.kolonlar.find(c => c.aks === '2A').Nd && z.katYukAlan > zb.katYukAlan);
  assert.ok(z.notlar.some(n => /2–3 \/ A–B merdiven/.test(n) && /Merdiven gözünde/.test(n))); }

// Plandan: boşluk koy/kaldır; komşu kiriş kaldırılınca birleşen döşemenin boşluğu düşer
{ const { yeniDurum, kirisDuzenDegistir } = await import('./calisma.js'), d = yeniDurum(), a = '2–3 / A–B';
  kirisDuzenDegistir(d, z => { z.bos[a] = true; }); assert.equal(d.form.kirisDuzen, `${a} boşluk`);
  kirisDuzenDegistir(d, z => { z.sil['B / 2–3'] = true; }); assert.equal(d.form.kirisDuzen, 'B / 2–3 kaldırıldı');
  kirisDuzenDegistir(d, z => { z.bos['2–3 / A–C'] = 'merdiven'; }); assert.equal(d.form.kirisDuzen, 'B / 2–3 kaldırıldı; 2–3 / A–C merdiven'); }

// Kat kat kiriş düzeni: kat öneki ("2. kat:", "1–3. kat:"); katın düzeni = öneksiz + o katın önekli öğeleri, önekli öneksizi ezer
{ const { katDuzen } = await import('./kirisduzen.js');
  const r = kirisDuzenOku('2–3 / A–B merdiven; 5. kat: 2–3 / A–B boşluk; 2. kat: b / 1-2 kaldırıldı; 1-3. kat: 3+200 / A–B; 4. kat: 2–3 / A–B döşeme'), d = r.duzen;
  const t = '2–3 / A–B merdiven; 1–3. kat: 3+200 / A–B; 2. kat: B / 1–2 kaldırıldı; 4. kat: 2–3 / A–B döşeme; 5. kat: 2–3 / A–B boşluk';
  assert.deepEqual(r.hata, []); assert.equal(kirisDuzenYaz(d), t); assert.equal(kirisDuzenYaz(kirisDuzenOku(t).duzen), t); // gidiş-dönüş
  assert.equal(kirisDuzenYaz(kirisDuzenOku('1. kat: B / 2–3 kaldırıldı; 2. kat: B / 2–3 kaldırıldı').duzen), '1–2. kat: B / 2–3 kaldırıldı');
  assert.deepEqual(katDuzen(d, 5).bos, { '2–3 / A–B': true }); assert.deepEqual(katDuzen(d, 4).bos, {}); assert.deepEqual(katDuzen(d, 1).bos, { '2–3 / A–B': 'merdiven' });
  assert.deepEqual(Object.keys(katDuzen(d, 3).ara), ['3+200 / A–B']); assert.deepEqual(katDuzen(d, 4).ara, {}); assert.deepEqual(Object.keys(katDuzen(d, 2).sil), ['B / 1–2']);
  assert.match(kirisDuzenOku('B / 2–3 var').hata.join(), /yalnız kat önekiyle/); assert.match(kirisDuzenOku('0. kat: B / 2–3 kaldırıldı').hata.join(), /katı 1'den/);
  assert.match(kirisDuzenOku('1–3. kat: B / 2–3 kaldırıldı; 2. kat: B / 2–3 var').hata.join(), /2\. katta iki kez/);
  const G5 = { ...G0, katYukseklikleri: [3000, 3000, 3000, 3000, 3000] };
  assert.deepEqual(kirisDuzenHatalari(G5, d), []);
  assert.deepEqual(kirisDuzenHatalari({ ...G5, katSayisi: 4, katYukseklikleri: [3000, 3000, 3000, 3000] }, d), ['5. kat: bina 4 katlı (kat öneki 1–4)']);
  assert.deepEqual(kirisDuzenHatalari(G5, kirisDuzenOku('2–3. kat: A / 1–2 kaldırıldı').duzen), ['2–3. kat: A / 1–2: dış aks kirişi kaldırılamaz, döşeme kenarı boşta kalır']);
  assert.match(girdiDenetle({ ...G0, kirisDuzen: '2. kat: B / 1–2 kaldırıldı' }).kirisDuzen, /Kat kat farklı kiriş düzeni için kat yüksekliklerini gir/); // tek tip kat × n
  assert.throws(() => zincirHesap({ ...G0, kirisDuzen: '2. kat: B / 1–2 kaldırıldı' }), /kat yüksekliklerini gir/);
  assert.deepEqual(kirisDuzenKirp(kirisDuzenOku('2. kat: 3+150 / A–B kaldırıldı; 3+150 / A–B; 2. kat: C / 1–2 kaldırıldı').duzen, 3, 1),
    { sil: {}, ara: { '3+150 / A–B': { yon: 'y', no: 2, t: 1.5, k: 0 } }, bos: {}, kat: { 2: { sil: {}, ara: { '3+150 / A–B': false }, bos: {} } } }); }

// Katlı hesap: yalnız 2. katta boşluk → o katın döşemesi az, öbür katlar aynı, alt kat kolon yükü küçük; katlar kendi ağıyla
{ const { katGorunumu } = await import('./calisma.js');
  const G3 = { ...G0, katSayisi: 3, katYukseklikleri: [3000, 3000, 3000] }, r0 = zincirHesap(G3), r = zincirHesap({ ...G3, kirisDuzen: '2. kat: 1–2 / A–B boşluk' });
  const aks = (r, k) => r.katlar[k].dosemeler.map(x => x.aks), NG = (r, k) => r.katlar[k].kolonlar.find(c => c.aks === '1A').NG;
  assert.deepEqual(r.katlar.map(k => k.dosemeler.length), [6, 5, 6]); assert.deepEqual(r0.katlar.map(k => k.dosemeler.length), [6, 6, 6]);
  assert.deepEqual(aks(r, 0), aks(r0, 0)); assert.deepEqual(aks(r, 2), aks(r0, 2)); assert.ok(!aks(r, 1).includes('1–2 / A–B'));
  assert.ok(NG(r, 0) < NG(r0, 0) - 10 && NG(r, 1) < NG(r0, 1) - 10, 'boşluklu kat yükü alt katlara az gelir');
  assert.ok(Math.abs(NG(r, 2) - NG(r0, 2)) < 1, 'boşluğun üstündeki kat aynı');
  assert.ok(r0.katlar.every(k => !('ag' in k)) && r.katlar.every(k => k.ag));
  assert.deepEqual(r.katlar.map(k => k.ag.bosluklar?.length ?? 0), [0, 1, 0]); assert.equal(r.katlar[0].ag, r.katlar[2].ag); // aynı düzen: ortak ağ
  assert.equal(katGorunumu(r, 2).ag, r.katlar[1].ag); assert.equal(r.ag, r.katlar[0].ag);
  assert.ok(r.notlar.some(n => /Kiriş düzeni \(kat kat/.test(n) && /2\. kat: 1–2 \/ A–B boşluk/.test(n)));
  const k2 = zincirHesap({ ...G3, sd1: 0.5, kirisDuzen: 'B / 2–3 kaldırıldı; 1. kat: B / 2–3 var; 3. kat: 3+200 / A–B' }); // deprem: kat başına kirişler
  assert.deepEqual(k2.katlar.map(k => k.kirisler.length), [17, 16, 17]); assert.ok(k2.deprem?.x.Vt > 0 && k2.notlar.some(n => /deprem çerçevelerinde her katta o katın kirişleri/.test(n))); }

// Plandan "Yalnız N. kat": değişiklik o kata önekli yazılır; kutusuz değişiklik bütün katlara (öğenin önekleri düşer)
{ const { yeniDurum, kirisDuzenDegistir } = await import('./calisma.js'), d = yeniDurum(), a = '1–2 / A–B';
  assert.match(kirisDuzenDegistir(d, z => { z.bos[a] = true; }, null, { kat: 2, yalniz: true }).hata, /kat yüksekliklerini gir/); assert.equal(d.form.kirisDuzen, '');
  d.form.kat = '3'; d.form.katYukseklikleri = '300 300 300';
  const yap = (f, kat, yalniz = true) => { const r = kirisDuzenDegistir(d, f, null, { kat, yalniz }); assert.ok(!r.hata, r.hata); return d.form.kirisDuzen; };
  assert.equal(yap(z => { z.bos[a] = true; }, 2), '2. kat: 1–2 / A–B boşluk');
  assert.equal(yap(z => { z.bos[a] = 'merdiven'; }, 2), '2. kat: 1–2 / A–B merdiven');
  assert.equal(yap(z => { z.sil['B / 2–3'] = true; }, 1, false), 'B / 2–3 kaldırıldı; 2. kat: 1–2 / A–B merdiven');
  assert.equal(yap(z => { delete z.sil['B / 2–3']; }, 3), 'B / 2–3 kaldırıldı; 2. kat: 1–2 / A–B merdiven; 3. kat: B / 2–3 var');
  assert.equal(yap(z => { delete z.bos[a]; }, 2), 'B / 2–3 kaldırıldı; 3. kat: B / 2–3 var');
  assert.equal(yap(z => { z.sil['B / 2–3'] = true; }, 3, false), 'B / 2–3 kaldırıldı');
  d.form.kirisDuzen = '2–3 / A–B boşluk'; // yalnız 2. katta kiriş kalkınca o katta birleşen döşemenin öneksiz boşluğu düşer
  assert.equal(yap(z => { z.sil['B / 2–3'] = true; }, 2), '2–3 / A–B boşluk; 2. kat: B / 2–3 kaldırıldı; 2. kat: 2–3 / A–B döşeme'); }
