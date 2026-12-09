// Çalıştır: node calisma.test.mjs — ortak kitap (calisma.js): durum, elle değerler ve temizliği, Excel'e aktarma verisi
import assert from 'node:assert/strict';
import { yeniDurum, girdiYaz, girdiOku, yerlesimKaydir, ozelDegistir, hesap, excelSayfalar, durumYukle, durumKaydet, ozelTemizle, dosyaAdi, tabloHtml, katGorunumu, SAYFALAR, GIRDILER, ALANLAR, ANAHTAR } from './calisma.js';
import { xlsxYap } from './xlsx.js';
import { zincirHesap } from './zincir.js';

// Girdiler sayfası formun her alanını taşır
assert.deepEqual(new Set(GIRDILER.filter(x => typeof x !== 'string').map(x => x.k)), new Set([...ALANLAR, 'duvar', 'tutulu']));

// Kat yükseklikleri tabandan yukarı girilir; desteklenmeyen sistemler yanlış sonuç üretmez.
const kh = yeniDurum(); kh.form.kat = '2'; kh.form.katYukseklikleri = '320 320'; // form cm, motor mm
assert.deepEqual(girdiOku(kh).katYukseklikleri, [3200, 3200]); assert.equal(girdiOku(kh).H, 3200);
assert.ok(hesap(kh).sonuc);
kh.form.katYukseklikleri = '320 340';
assert.deepEqual(hesap(kh).sonuc.katlar.map(x => x.H), [3200, 3400]);
kh.form.dosemeTuru = 'kirissiz'; assert.deepEqual(hesap(kh).sonuc.katlar.map(x => x.H), [3200, 3400]);
kh.form.dosemeTuru = 'plak'; kh.form.perdeler = 'A/1–2'; assert.deepEqual(hesap(kh).sonuc.katlar.map(x => x.H), [3200, 3400]);
kh.form.perdeler = '';
assert.equal(excelSayfalar(kh)[0].satirlar.find(x => x[1] === 'Kat yükseklikleri')[2], '320 340');
kh.form.katYukseklikleri = '320'; assert.match(hesap(kh).hata.katYukseklikleri, /Her kat için/);
kh.form.katYukseklikleri = '320 900'; assert.match(hesap(kh).hata.katYukseklikleri, /Her kat için/);
assert.throws(() => zincirHesap(girdiOku(kh)), /Her kat için/);

// Aks ağı değişince: yazarken hiçbir şey düşmez (yalnız kolon boyutları o an uygulanmaz); kesinleşince kolon boyutları (adlar kayar),
// planda kalmayan aksın kiriş boyutu, kırpılan perdenin kalınlığı düşer. Geçersiz girdi bir şey sildirmez.
const d = yeniDurum();
Object.assign(d, { ozel: { S1: { b: 400, h: 400 } }, kirisOzel: { A: { b: 300 }, D: { h: 500 }, 4: { b: 300 } }, perdeOzel: { 'A/1–2': 300, 'C/3–4': 250 }, dosemeOzel: { tur: 'plak', h: 150 } });
d.form.perdeler = 'A/1–2; C/3–4';
assert.deepEqual(girdiOku(d).kolonOzel, { S1: { b: 400, h: 400 } });
girdiYaz(d, 'ax', '400 500', false);
assert.ok(d.ozel.S1 && d.kirisOzel[4] && d.perdeOzel['C/3–4']); assert.deepEqual(girdiOku(d).kolonOzel, {});
const ek = girdiYaz(d, 'ax', '400 500', true);
assert.ok(ek.has('ozel') && ek.has('perdeler') && d.ozelNx === 2);
assert.deepEqual([d.ozel, Object.keys(d.kirisOzel), d.form.perdeler, d.perdeOzel], [{}, ['A'], 'A/1–2', { 'A/1–2': 300 }]); // D (ay 2 açıklık: A–C) ve 4 (ax 2 açıklık: 1–3) yok
girdiYaz(d, 'ay', '500 x', true); assert.ok(d.kirisOzel.A && d.perdeOzel['A/1–2']);                 // geçersiz Y girdisi: dokunulmaz
girdiYaz(d, 'ay', '500 450', true);
girdiYaz(d, 'perdeler', 'a/1-2, A/2-3', true);                                                       // birleşen perde yeni yazım: eski kalınlık düşer
assert.ok(d.form.perdeler === 'A/1–3' && !Object.keys(d.perdeOzel).length);
assert.ok(girdiOku(d).dosemeOzel.h === 150);
girdiYaz(d, 'dosemeTuru', 'disli', false); assert.ok(!girdiOku(d).dosemeOzel && d.dosemeOzel);     // başka türde uygulanmaz,
girdiYaz(d, 'dosemeTuru', 'disli', true); assert.equal(d.dosemeOzel, null);                         // kesinleşince düşer
assert.ok(girdiYaz(d, 'kullanim', 'sinif', true).has('q') && d.form.q === '3,5');                   // TS 498 Çizelge 7

// Plandan kolon taşımak iki aksı birlikte, kiriş taşımak yalnız kendi aksını değiştirir.
const y = yeniDurum();
y.form.kat = '2'; y.form.katYukseklikleri = '300 340'; y.form.perdeler = '4/A–B';
y.ozel.S2 = { b: 350, h: 400 }; y.kirisOzel.A = { b: 300 }; y.perdeOzel['4/A–B'] = 300;
const once = hesap(y).sonuc;
assert.match(yerlesimKaydir(y, { ax: { indeks: 1, metin: '50' }, ay: { indeks: 0, metin: '600' } }).hata, /izin verilen/); // kaydırma cm
assert.deepEqual([y.form.ax, y.form.ay], ['400 500 400', '500 450']); // geçersiz Y, X'i de değiştirmez
assert.deepEqual([...yerlesimKaydir(y, { ax: { indeks: 1, metin: '50' }, ay: { indeks: 0, metin: '-25' } }).degisen], ['ax', 'ay']);
assert.deepEqual([y.form.ax, y.form.ay], ['450 450 400', '525 450']);
const sonra = hesap(y).sonuc;
assert.equal(sonra.ag.xs[1], 4.5);
assert.equal(sonra.ag.ys[1], 5.25);
assert.ok(sonra.katlar.every(k => k.kirisler.find(e => e.ad === 'K1').L === 4.5));
assert.ok(once.katlar.every(k => k.kirisler.find(e => e.ad === 'K1').L === 4));
assert.deepEqual([y.ozel.S2, y.kirisOzel.A, y.form.perdeler, y.perdeOzel], [{ b: 350, h: 400 }, { b: 300 }, '4/A–B', { '4/A–B': 300 }]);
assert.deepEqual([...yerlesimKaydir(y, { ay: { indeks: 2, metin: '+50' } }).degisen], ['ay']);
assert.deepEqual([y.form.ax, y.form.ay], ['450 450 400', '525 500']);

// Hücreye yazılan elle değer: aralık dışı saklanmaz; kiriş aks boyunca, döşeme kat boyunca, kolon öbür kenarı o anki değerle
const d2 = yeniDurum(), r2 = hesap(d2).sonuc;
assert.match(ozelDegistir(d2, r2, 'kiris', 'K1', 'h', '5'), /20–500 cm/); // hücre cm, durum mm
assert.deepEqual(d2.kirisOzel, {});
for (const [t, a, k, v] of [['kiris', 'K1', 'h', '60'], ['doseme', 'D4', 'h', '15'], ['kolon', 'S5', 'b', '45'], ['radye', 'Radye', 'h', '70'], ['radye', 'Radye', 'a', '125']])
  assert.equal(ozelDegistir(d2, r2, t, a, k, v), null);
const S5h = r2.kolonlar.find(c => c.ad === 'S5').h;
assert.deepEqual([d2.kirisOzel, d2.dosemeOzel, d2.ozel, d2.radyeOzel], [{ A: { h: 600 } }, { tur: 'plak', h: 150 }, { S5: { b: 450, h: S5h } }, { h: 700, a: 1.25 }]);
const r3 = hesap(d2).sonuc;
assert.ok(r3.kirisler.filter(e => r3.ag.hatlar[e.hat].aks === 'A').every(e => e.h === 600 && e.ozel.h) && r3.dosemeler.every(e => e.h === 150 && e.ozel.h));
assert.ok(r3.kolonlar.find(c => c.ad === 'S5').b === 450 && r3.radye.h === 700 && r3.radye.a === 1.25);
assert.equal(ozelDegistir(d2, r3, 'kiris', 'K2', 'h', ''), null); assert.deepEqual(d2.kirisOzel, {}); // boş: otomatik
const dt = yeniDurum(); dt.form.dosemeTuru = 'kaset';
assert.equal(ozelDegistir(dt, hesap(dt).sonuc, 'doseme', 'D1', 't', '8'), null);
assert.match(ozelDegistir(dt, hesap(dt).sonuc, 'doseme', 'D1', 'h', '8'), /Tabla kalınlığı t/);   // t < h olmalı
assert.deepEqual(dt.dosemeOzel, { tur: 'kaset', t: 80 });

// Perde uzunluğu kalınlıktan ayrı saklanır ve kat yüksekliği seçicisinden bağımsızdır.
const du = yeniDurum();
Object.assign(du.form, { ax: '400', ay: '400', kat: '2', katYukseklikleri: '300 340', perdeler: 'A/1–2' });
let ru = hesap(du).sonuc;
assert.equal(ru.perdeler[0].lw, 4250);
assert.match(ozelDegistir(du, ru, 'perde', 'P1', 'lw', '600'), /geçemez/);
assert.deepEqual(du.perdeBoyOzel, {});
assert.equal(ozelDegistir(du, ru, 'perde', 'P1', 'lw', '450'), null);
assert.equal(ozelDegistir(du, ru, 'perde', 'P1', 'bw', '30'), null);
ru = hesap(du).sonuc;
assert.ok(ru.katlar.every(k => k.perdeler[0].lw === 4500 && k.perdeler[0].bw === 300 && k.kolonlar.length === 2));
const ps = SAYFALAR.find(s => s.ad === 'perde');
assert.match(tabloHtml(ps, katGorunumu(ru, 2), du), /data-tip="perde" data-ad="P1" data-k="lw" value="450" class="ozel"/);
const pe = excelSayfalar(du, ru).find(s => s.ad === 'Perde');
const peBoy = pe.sutunlar.findIndex(s => s.baslik === 'ℓw (cm)');
assert.ok(peBoy >= 0 && pe.satirlar.every(r => r[peBoy] === 450));
const uzunlukDepo = { veri: '', setItem(_, v) { this.veri = v; }, getItem() { return this.veri; } };
durumKaydet(du, uzunlukDepo);
assert.deepEqual(durumYukle(uzunlukDepo).perdeBoyOzel, { 'A/1–2': 4500 });
assert.equal(ozelDegistir(du, ru, 'perde', 'P1', 'lw', '250'), null);
ru = hesap(du).sonuc;
assert.ok(ru.katlar.every(k => k.perdeler[0].lw === 2500 && k.perdeler[0].kismi && !k.perdeler[0].gecti && k.kolonlar.length === 4 && k.kirisler.length === 4));
assert.ok(Math.abs(ru.perdeler[0].NG - 0.3 * 2.5 * 6.4 * 25) < 1e-8 && ru.perdeler[0].NQ === 0);
assert.equal(ru.radyePerde[0].l1, 2.5);
assert.equal(ru.radye.gecti, false);
assert.equal(ozelDegistir(du, ru, 'perde', 'P1', 'lw', ''), null);
assert.equal(hesap(du).sonuc.perdeler[0].lw, 4300);
girdiYaz(du, 'perdeler', '', true);
assert.deepEqual([du.perdeOzel, du.perdeBoyOzel], [{}, {}]);

// Su basman bir kat elemanı değildir: kolonlar, kirişler ve zımbalama aynıdır, öz ağırlık temele bir kez eklenir.
const ds = yeniDurum();
Object.assign(ds.form, { ax: '400', ay: '500', kat: '2', subasmanH: '100', subasmanBw: '20' });
ds.ozelNx = 1;
ds.ozel = { S1: { b: 300, h: 350 }, S2: { b: 400, h: 350 } };
ds.radyeOzel = { h: 600, a: 0.75 };
for (const katBoylari of ['', '300 340']) {
  ds.form.katYukseklikleri = katBoylari;
  girdiYaz(ds, 'subasman', '');
  const bos = hesap(ds).sonuc;
  girdiYaz(ds, 'subasman', 'a/1-2');
  const dolu = hesap(ds).sonuc, [sb] = dolu.subasmanlar;
  assert.equal(ds.form.subasman, 'A/1–2');
  assert.equal(sb.aks, 'A / 1–2');
  const yakin = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} ≠ ${b}`);
  yakin(sb.bas, 0.15); yakin(sb.son, 3.8); yakin(sb.L, 3.65); yakin(sb.NG, 18.25);
  yakin(dolu.radye.qo - bos.radye.qo, 1.4 * 18.25 / dolu.radye.A);
  assert.equal(sb.gecti, false);
  assert.ok(dolu.radye.maddeler.some(m => m.ad === 'Su basman bağlantısı' && !m.gecti));
  assert.deepEqual(dolu.kolonlar, bos.kolonlar);
  assert.deepEqual(dolu.kirisler, bos.kirisler);
  assert.deepEqual(dolu.radyeZimb.map(e => [e.ad, e.Vpd]), bos.radyeZimb.map(e => [e.ad, e.Vpd]));
  const rapor = excelSayfalar(ds, dolu).find(s => s.ad === 'Su basman');
  assert.deepEqual(rapor.satirlar[0].slice(0, 2), ['SB1', 'A / 1–2']);
}
const sbDepo = { veri: '', setItem(_, v) { this.veri = v; }, getItem() { return this.veri; } };
durumKaydet(ds, sbDepo);
assert.equal(durumYukle(sbDepo).form.subasman, 'A/1–2');
ds.form.subasmanH = '0'; assert.match(hesap(ds).hata.subasmanH, /yüksekliği/);
ds.form.subasmanH = '100'; ds.form.perdeler = 'A/1–2';
assert.match(hesap(ds).hata.subasman, /aynı açıklık/);
ds.form.perdeler = ''; ds.form.subasman = 'A/1–9';
assert.match(hesap(ds).hata.subasman, /aks ağının dışında/);

// Kayıt: aynı anahtar, gidiş-dönüş; eski (elle alanları olmayan) ve bozuk kayıt açılır, geçersiz değerler atılır
const depo = { m: new Map(), getItem(k) { return this.m.get(k) ?? null; }, setItem(k, v) { this.m.set(k, String(v)); } };
const kh40 = yeniDurum(); kh40.form.kat = '40'; kh40.form.katYukseklikleri = Array.from({ length: 40 }, () => '300').join(' ');
durumKaydet(kh40, depo); assert.equal(durumYukle(depo).form.katYukseklikleri, kh40.form.katYukseklikleri);
durumKaydet(d2, depo);
assert.deepEqual(durumYukle(depo), d2);
depo.setItem(ANAHTAR, JSON.stringify({ form: { ax: '4 5 4', kullanim: 'yok', q: '5' }, duvar: false, ozel: { S1: { b: 50 }, S2: { b: 500 } }, ozelNx: 3,
  kirisOzel: { A: { b: 'x', h: '450' }, '?': { b: 300 } }, perdeOzel: { 'A/1–2': 9000 }, dosemeOzel: { tur: 'plak', h: 100, t: 200 }, radyeOzel: { h: 20 } }));
const de = durumYukle(depo);
assert.deepEqual([de.form.kullanim, de.form.q, de.duvar, de.ozel, de.kirisOzel, de.perdeOzel, de.dosemeOzel, de.radyeOzel],
  ['konut', '5', false, { S2: { b: 500 } }, { A: { h: 450 } }, {}, null, {}]);
// 30.11.2026 öncesi kayıt (birim yok): yalnız kayıttaki ölçüler m/mm'den cm'ye çevrilir, kayıtta olmayan alan cm varsayılanında kalır
depo.setItem(ANAHTAR, JSON.stringify({ form: { ax: '4,5 5 3,8', ay: '5', H: '3200', katYukseklikleri: '3200 3000', Df: '1,5', tasma: '0,75', disGen: '125', perdeKal: 'x' } }));
const eski = durumYukle(depo).form;
assert.deepEqual([eski.ax, eski.ay, eski.H, eski.katYukseklikleri, eski.Df, eski.tasma, eski.disGen, eski.perdeKal, eski.subasmanH], ['450 500 380', '500', '320', '320 300', '150', '75', '12,5', 'x', '90']);
assert.deepEqual(girdiOku(durumYukle(depo)).ax, [4.5, 5, 3.8]);
durumKaydet(durumYukle(depo), depo); assert.equal(durumYukle(depo).form.ax, '450 500 380'); // bir kez çevrilir
depo.setItem(ANAHTAR, '{bozuk'); assert.deepEqual(durumYukle(depo), yeniDurum());

// Excel'e aktarma verisi: sayfa adları, ham sayılar, düz başlıklar, Türkçe metin, bütün koşullar, kolon listesi
const liste = { veri: [['S1', '40', '50', '', '', '876', '1262'], ['', '', '', '', '', '', ''], ['P1', '25', '180', '', 'C35', '2400', '']], ayar: { beton: 'C30', H: '300', kirissiz: '' } }; // cm
const s = excelSayfalar(d2, r3, { liste });
assert.deepEqual(s.map(x => x.ad), ['Girdiler', 'Döşeme', 'Kiriş', 'Kolon', 'Kat kolon yükleri', 'Deprem', 'Radye', 'Radye zımbalama', 'Metraj', 'Koşullar', 'Notlar', 'Kolon listesi']);
const gi = s[0].satirlar, sat = ad => gi.find(x => x[1] === ad);
assert.deepEqual([sat('Kat yüksekliği')[2], sat('X aks aralıkları')[2], sat('Temel derinliği')[2], sat('Beton')[2], sat('Döşemelerde bölme duvar var')[2], sat('Döşeme türü')[2]],
  [300, '400 500 400', 150, 'C30', true, 'Kirişli plak']);
// Deprem sayfası: kat satırları, taban kesmesi = kuvvetler toplamı (ham sayı); S_D1 girdisi
const dp = s.find(x => x.ad === 'Deprem'), vx = dp.sutunlar.findIndex(c => c.baslik.startsWith('Vx')), fx = dp.sutunlar.findIndex(c => c.baslik.startsWith('Fx'));
assert.ok(dp.satirlar.length === 5 && vx > 0 && fx > 0, dp.sutunlar.map(c => c.baslik).join());
assert.ok(Math.abs(dp.satirlar[0][vx] - dp.satirlar.reduce((t, x) => t + x[fx], 0)) < 1e-6 && dp.satirlar[0][vx] > 0 && /TBDY 4\.7/.test(dp.not));
assert.equal(sat('S<sub>D1</sub>')[2], 0.5);
assert.ok(sat('Kullanım (TS 498 Çizelge 7)')[2].startsWith('Konut') && sat('S<sub>DS</sub>')[3] === '–');
assert.deepEqual(gi.filter(x => x[0] === 'Elle verilen boyutlar').map(x => [x[1], x[2]]), [['Döşeme h', 15], ['S5 kolonu b', 45], ['S5 kolonu h', S5h / 10], ['Radye h', 70], ['Radye taşması', 125]]);
for (const x of s.slice(1, 6)) assert.ok(x.sutunlar.every(c => c.baslik && !/[<>]/.test(c.baslik)) && x.satirlar.every(r => r.length === x.sutunlar.length), x.ad);
const ki = s[2], kc = b => ki.sutunlar.findIndex(c => c.baslik === b), K1 = ki.satirlar[0], e1 = r3.kirisler[0];
const detay = [['Sol üst', 'solUstEk'], ['Sol alt', 'solAltEk'], ['Üst', 'montaj'], ['Alt', 'duz'], ['Sağ üst', 'sagUstEk'], ['Sağ alt', 'sagAltEk'], ['Gövde', 'govde']];
const ornek = Object.fromEntries(detay.map(([, alan], i) => [alan, alan === 'solUstEk' ? 0 : `${i + 1}φ12`]));
const kd = excelSayfalar(d2, { ...r3, kirisler: [{ ...e1, ...ornek }] })[2];
assert.ok(detay.every(([ad, alan]) => kc(ad) >= 0 && kd.satirlar[0][kc(ad)] === (ornek[alan] || '—') && K1[kc(ad)] === (e1[alan] || '—')));
// ideCAD sırası ve enine yazımı: φ/orta/sarılma (cm), etrOrta ve etrSar ile aynı çubuk
assert.deepEqual(detay.map(([ad]) => kc(ad)), [...detay.keys()].map(i => kc('Sol üst') + i + (i === 6)));
const [, fO, sO] = e1.etrOrta.match(/^φ(\d+)\/(.+)$/), [, fS, sS] = e1.etrSar.match(/^φ(\d+)\/(.+)$/);
assert.ok(fO === fS && K1[kc('Enine (φ/orta/sarılma)')] === `φ${fO}/${sO}/${sS}` && e1.enine === K1[kc('Enine (φ/orta/sarılma)')], e1.enine);
assert.ok(['Orta (üst / alt)', 'Montaj (üst sürekli)', 'Etriye sarılma'].every(b => kc(b) < 0));
assert.deepEqual([K1[kc('Ad')], K1[kc('Aks')], K1[kc('ℓ (cm)')], K1[kc('b (cm)')], K1[kc('h (cm)')], K1[kc('Md mesnet')], K1[kc('Ve (kN)')], K1[kc('Sehim (cm)')], K1[kc('Sehim sınırı (cm)')]],
  [e1.ad, e1.aks, e1.L * 100, e1.b / 10, 60, e1.MdMesnet, e1.Ve, e1.sehim.deger / 10, e1.sehim.sinir / 10]);                    // ham: yuvarlanmamış
assert.ok(!Number.isInteger(e1.MdMesnet * 10) && K1[kc('Kullanım')].bicim === '0%' && K1[kc('Kullanım')].v === e1.belirleyici.kullanim && ['Uygun', 'Uygun değil', 'Uygun · not'].includes(K1[kc('Sonuç')]));
assert.ok(ki.sutunlar[kc('Md mesnet')].sayi && !ki.sutunlar[kc('Aks')].sayi && ki.not.startsWith('Kiriş: 17 eleman'));
const ko = s.find(x => x.ad === 'Kolon'), kon = ad => ko.sutunlar.findIndex(x => x.baslik === ad);
assert.equal(ko.satirlar[0][kon('Majör')], r3.kolonlar[0].boyunaMajor);
assert.equal(ko.satirlar[0][kon('Minör')], r3.kolonlar[0].boyunaMinor);
// Aynı kolonun farklı katlardaki satırları seçilebilir, Excel'e ham sayıyla yazılır; yükler uygunluk sonucu değildir.
const katli = { ...r3, katKolonYukleri: [{ kat: 1, ad: 'S1', aks: '1A', NG: 100, NQ: 20, Nd: 172 }, { kat: 2, ad: 'S1', aks: '1A', NG: 60, NQ: 10, Nd: 100 }] };
const ky = excelSayfalar(d2, katli).find(x => x.ad === 'Kat kolon yükleri'), kys = SAYFALAR.find(x => x.ad === 'katKolonYukleri');
assert.deepEqual(ky.satirlar, [[1, 'S1', '1A', 100, 20, 172], [2, 'S1', '1A', 60, 10, 100]]);
assert.match(ky.not, /ayrı boyut ve donatı hesabı yapılmamıştır/);
assert.match(tabloHtml(kys, katli, d2), /data-ad="1-S1"[\s\S]*data-ad="2-S1"/);
assert.match(tabloHtml(kys, katli, d2, true), /<caption>.*ayrı boyut ve donatı hesabı yapılmamıştır/);
assert.deepEqual(excelSayfalar(d2, { ...r3, katKolonYukleri: undefined }).find(x => x.ad === 'Kat kolon yükleri').satirlar, []);
// Kat seçimi ve Excel: her katta gerçek sonuçlar, temel yalnız bir kez; katlarda ortak hücreyle yanlış düzenleme yapılmaz.
const kr1 = r3.kirisler[0], kr2 = { ...kr1, b: kr1.b + 50 }, story = { ...r3, katlar: [
  { kat: 1, H: 3000, dosemeler: r3.dosemeler, kirisler: [kr1], kolonlar: r3.kolonlar },
  { kat: 2, H: 3400, dosemeler: r3.dosemeler, kirisler: [kr2], kolonlar: r3.kolonlar },
] };
assert.equal(katGorunumu(story, 2).kirisler[0].b, kr2.b);
assert.equal(katGorunumu(story, 2).radye, r3.radye);
assert.throws(() => katGorunumu({ ...story, katlar: [{ kat: 1, dosemeler: [] }] }, 1), /eksik/);
const katKiris = SAYFALAR.find(x => x.ad === 'kiris'), katHTML = tabloHtml(katKiris, katGorunumu(story, 2), d2);
assert.match(katHTML, /data-tip="kiris" data-ad="[^"]*" data-k="[bh]"/); // b, h katlı görünümde de yazılır (elle değer bütün katlara uygulanır)
const ks = excelSayfalar(d2, story), kk = ks.find(x => x.ad === 'Kiriş'), kb = kk.sutunlar.findIndex(x => x.baslik === 'b (cm)');
assert.deepEqual(kk.satirlar.map(row => [row[0], row[kb]]), [[1, kr1.b / 10], [2, kr2.b / 10]]);
assert.equal(ks.find(x => x.ad === 'Radye').satirlar.length, s.find(x => x.ad === 'Radye').satirlar.length);
const katKos = ks.find(x => x.ad === 'Koşullar');
assert.equal(katKos.sutunlar[0].baslik, 'Kat');
assert.ok([1, 2].every(kat => katKos.satirlar.some(row => row[0] === kat && row[1] === kr1.ad && row[3] === 'Kiriş')));
assert.ok(katKos.satirlar.some(row => row[0] === '' && row[3] === 'Radye'));
assert.ok(!ks.some(x => x.ad === 'Kat kolon yükleri'));
const ra = s.find(x => x.ad === 'Radye'), rc = b => ra.sutunlar.findIndex(c => c.baslik === b);
assert.deepEqual([ra.satirlar[0][rc('ℓ1 · h (cm)')], ra.satirlar[0][rc('ℓ2 · taşma (cm)')], ra.satirlar[1][rc('ℓ1 · h (cm)')]], [70, 125, r3.radyeSerit[0].l1 * 100]);
const tumu = [...r3.dosemeler, ...r3.kirisler, ...r3.kolonlar, r3.radye, ...r3.radyeSerit, ...r3.radyeZimb];
assert.equal(s.find(x => x.ad === 'Koşullar').satirlar.length, tumu.reduce((t, e) => t + e.maddeler.length, 0));
const k0 = s.find(x => x.ad === 'Koşullar').satirlar.find(x => x[0] === 'K1' && x[3] === 'Kiriş yüksekliği');
assert.deepEqual([k0[2], k0[4], k0[5], k0[9]], ['Kiriş', 60, 'cm', 'Sağlıyor']);
assert.ok(s.find(x => x.ad === 'Koşullar').satirlar.every(x => x[9] === 'Sağlıyor' || x[9] === 'Sağlamıyor' || x[9] === 'Not') && s.find(x => x.ad === 'Koşullar').satirlar.some(x => typeof x[4] === 'string'));
assert.deepEqual(s.find(x => x.ad === 'Notlar').satirlar.map(x => x[1]), r3.notlar); assert.ok(r3.notlar.some(n => n.startsWith('Elle verilen boyutlar')));
assert.deepEqual(s.find(x => x.ad === 'Kolon listesi').satirlar.map(x => [x[0], x[1], x[3], x[4], x[7], x[13]]), [['S1', 40, 300, 'C30', 'Kolon', 'Uygun'], ['P1', 25, 300, 'C35', 'Perde', 'Uygun']]);
assert.ok(xlsxYap(s).length > 10000);
// Kirişsiz ve perdeli: Şeritler, Zımbalama, Perde sayfaları; girdi hatasında yalnız Girdiler ve Notlar (hata iletisiyle)
const dk = yeniDurum(); Object.assign(dk.form, { dosemeTuru: 'kirissiz', perdeler: 'A/2–3' });
assert.deepEqual(excelSayfalar(dk).map(x => x.ad), ['Girdiler', 'Döşeme', 'Şeritler', 'Zımbalama', 'Kolon', 'Kat kolon yükleri', 'Perde', 'Radye', 'Radye zımbalama', 'Metraj', 'Koşullar', 'Notlar']);
const dh = yeniDurum(); dh.form.ax = '400 x';
const sh = excelSayfalar(dh);
assert.deepEqual(sh.map(x => x.ad), ['Girdiler', 'Notlar']); assert.ok(sh[1].satirlar[0][1].startsWith('Girdi hatası: X aks') && sh[0].satirlar.find(x => x[1] === 'X aks aralıkları')[4].startsWith('Hata:'));
assert.equal(dosyaAdi(new Date(2026, 10, 5)), 'kesit-2026-11-05.xlsx');

// Kirişe elle duvar yükü (kN/m): açıklığa bütün katlarda; boş: formdaki dış/iç duvar. Kayıtta kalır, planda kalmayan açıklık düşer.
const dw = yeniDurum(), rw0 = hesap(dw).sonuc, kw0 = rw0.kirisler.find(e => e.aks === 'A / 1–2'), NG = r => r.kolonlar.reduce((t, c) => t + c.NG, 0);
assert.equal(kw0.duvar, 6);
assert.equal(ozelDegistir(dw, rw0, 'kiris', kw0.ad, 'duvar', '0'), null); assert.deepEqual(dw.kirisDuvar, { 'A / 1–2': 0 });
const rw1 = hesap(dw).sonuc, kw1 = rw1.kirisler.find(e => e.aks === 'A / 1–2');
assert.equal(kw1.duvar, 0); assert.ok(kw1.ozel?.duvar); assert.ok(kw0.gOrt - kw1.gOrt >= 6 - 1e-6);
assert.equal(rw1.kirisler.find(e => e.aks === 'A / 2–3').duvar, 6); assert.ok(!rw1.kirisler.find(e => e.aks === 'A / 2–3').ozel?.duvar);
assert.ok(NG(rw1) < NG(rw0) - 1, 'kaldırılan duvar kolon yükünden düşmeli');
assert.match(kw1.iz.join(' '), /bu kirişe elle/);
assert.match(ozelDegistir(dw, rw1, 'kiris', kw0.ad, 'duvar', '60'), /duvar yükü: 0–50 kN\/m/);
assert.match(tabloHtml(SAYFALAR.find(s => s.ad === 'kiris'), rw1, dw), /data-k="duvar" value="0" class="ozel"/);
assert.ok(excelSayfalar(dw, rw1)[0].satirlar.some(x => x[1] === 'A / 1–2 kirişi duvar yükü' && x[2] === 0));
const dwDepo = { m: new Map(), getItem(k) { return this.m.get(k) ?? null; }, setItem(k, v) { this.m.set(k, String(v)); } };
durumKaydet(dw, dwDepo); assert.deepEqual(durumYukle(dwDepo).kirisDuvar, { 'A / 1–2': 0 });
dw.kirisDuvar['A / 4–5'] = 3; assert.ok(ozelTemizle(dw)); assert.deepEqual(dw.kirisDuvar, { 'A / 1–2': 0 }); // 3 X açıklığı: 4–5 yok
assert.equal(ozelDegistir(dw, rw1, 'kiris', kw0.ad, 'duvar', ''), null); assert.deepEqual(dw.kirisDuvar, {});
// Izgara (kolon kaldırıldı): birleşik kirişin bütün açıklıklarına yazılır
const dz = yeniDurum(); dz.form.kolonDuzen = '2B kaldırıldı';
const rz = hesap(dz).sonuc, kzb = rz.kirisler.find(e => e.k1 > e.k);
assert.ok(kzb, 'kaldırılan kolonda birleşik kiriş olmalı');
assert.equal(ozelDegistir(dz, rz, 'kiris', kzb.ad, 'duvar', '1,5'), null); assert.equal(Object.keys(dz.kirisDuvar).length, kzb.k1 - kzb.k + 1);
const kzb2 = hesap(dz).sonuc.kirisler.find(e => e.ad === kzb.ad);
assert.ok(Math.abs(kzb2.duvar - 1.5) < 1e-9 && kzb2.ozel?.duvar && kzb2.gOrt < kzb.gOrt);

// Kat hareketli yükleri: yalnız katlı hesapta okunur; sayı kat sayısına eşit olmalı
const dq = yeniDurum(); dq.form.kat = '2'; dq.form.katHareketli = '2 5';
assert.equal(girdiOku(dq).katHareketli, undefined); // ortak kesit hesabında yok sayılır
dq.form.katYukseklikleri = '300 300'; assert.deepEqual(girdiOku(dq).katHareketli, [2, 5]);
const rq = katGorunumu(hesap(dq).sonuc, 2), kq = SAYFALAR.find(s => s.ad === 'kiris'); // katlı görünümde duvar ve b/h hücreleri yazılabilir; elle değer bütün katlarda
assert.match(tabloHtml(kq, rq, dq), /data-k="duvar"/); assert.match(tabloHtml(kq, rq, dq), /data-k="h"/); assert.match(tabloHtml(SAYFALAR.find(s => s.ad === 'kolon'), rq, dq), /data-tip="kolon" data-ad="[^"]*" data-k="b"/);
assert.equal(ozelDegistir(dq, rq, 'kiris', 'K1', 'duvar', '2'), null);
assert.ok(hesap(dq).sonuc.katlar.every(k => k.kirisler.find(e => e.ad === 'K1').duvar === 2), 'bütün katlarda');
assert.equal(ozelDegistir(dq, rq, 'kiris', 'K1', 'h', '60'), null); assert.equal(ozelDegistir(dq, rq, 'kolon', rq.kolonlar[0].ad, 'b', '45'), null);
{ const r = hesap(dq).sonuc; assert.ok(r.katlar.every(k => k.kirisler.find(e => e.ad === 'K1').h === 600 && k.kolonlar.find(c => c.ad === rq.kolonlar[0].ad).b === 450), 'elle b/h bütün katlarda'); }
{ // üst katta yalnız b yazılınca h üst katın küçük kesitinden bütün katlara inmez (f462b0a gerilemesi): yazılmayan boyut en büyük kattan
  const dk = yeniDurum(); dk.form.kat = '5'; dk.form.katYukseklikleri = '300 300 300 300 300';
  const r0 = hesap(dk).sonuc, ad = r0.katlar[0].kolonlar[0].ad, hMax = Math.max(...r0.katlar.map(k => k.kolonlar.find(c => c.ad === ad).h));
  assert.ok(r0.katlar[4].kolonlar.find(c => c.ad === ad).h < hMax, 'örnek: üst kat kolonu alt kattan küçük');
  assert.equal(ozelDegistir(dk, katGorunumu(r0, 5), 'kolon', ad, 'b', '50'), null);
  assert.deepEqual(dk.ozel[ad], { b: 500, h: hMax });
  assert.ok(hesap(dk).sonuc.katlar.every(k => k.kolonlar.find(c => c.ad === ad).h === hMax), 'h en büyük kat kesitinde');
}
dq.form.katHareketli = '2'; assert.match(hesap(dq).hata.katHareketli, /Her kat için/);
console.log('calisma: tüm kontroller geçti');
