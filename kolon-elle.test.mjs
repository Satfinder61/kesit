// Çalıştır: node kolon-elle.test.mjs — elle kolon donatısı (Kolon sayfası; calisma.js ozelDegistir, kolon.js elleMadde, zincir.js/katli.js)
import assert from 'node:assert/strict';
import { yeniDurum, hesap, ozelDegistir, durumMetni, durumYukle, girdiYaz, excelSayfalar, tabloHtml, katGorunumu, SAYFALAR } from './calisma.js';

const kolon = (r, ad = 'S6') => r.kolonlar.find(x => x.ad === ad), M = (e, ad) => e.maddeler.find(m => m.ad === ad);
const elleKotu = e => e.maddeler.filter(m => !m.gecti && !m.uyari).every(m => m.elle); // yalnız elle donatı maddeleri bozuk

// Tek kat yolu (zincir.js): yetmeyen elle donatı uygun değil ama kesit otomatiktekiyle aynı; yeten sağlanır; yanlış yazım hata verir
{ const d = yeniDurum(), r0 = hesap(d).sonuc, k0 = kolon(r0), deg = (k, v) => ozelDegistir(d, hesap(d).sonuc, 'kolon', 'S6', k, v);
  assert.ok(k0.gecti && !k0.elleDonati && !M(k0, 'Elle donatı'));
  for (const v of ['7φ16', '2φ16', '8φ12', '8φ15', '62x16', '8']) assert.match(deg('boyuna', v), /çift sayıda, en az 4 çubuk/, v);
  for (const v of ['φ10/15', 'φ9/15/10', 'φ10/40/10', 'φ10/15/4', '10']) assert.match(deg('etriye', v), /çap ve orta\/sarılma/, v);
  assert.deepEqual(d.kolonDonati, {});
  assert.equal(deg('boyuna', '4x14'), null); assert.equal(deg('etriye', 'φ8/20/15'), null);
  assert.deepEqual(d.kolonDonati, { S6: { boyuna: { n: 4, phi: 14 }, etriye: { phi: 8, sOrta: 200, sSar: 150 } } });
  let e = kolon(hesap(d).sonuc), m = M(e, 'Elle donatı');
  assert.ok(!e.gecti && e.b === k0.b && e.h === k0.h && e.boyuna === '4φ14' && /^φ8\/20\/15\//.test(e.enine), `${e.b}×${e.h} ${e.boyuna} ${e.enine}`);
  assert.ok(m && !m.gecti && m.elle && /ρ = %0,27/.test(m.sinir) && /sarılma s = 15 >/.test(m.sinir) && /orta s = 20 >/.test(m.sinir), m?.sinir);
  assert.ok(!M(e, 'Boyuna donatı').gecti && !M(e, 'Etriye').gecti && elleKotu(e), e.maddeler.filter(x => !x.gecti).map(x => x.ad).join());
  assert.deepEqual(e.elleDonati, d.kolonDonati.S6);
  for (const x of r0.kolonlar.filter(x => x.ad !== 'S6')) assert.equal(kolon(hesap(d).sonuc, x.ad).boyuna, x.boyuna); // öbür kolonlar otomatik
  // Yeten: otomatik çubuk sayısı, daha sık etriye; birleşim ve ek bölgesi sarılmadan türer
  assert.equal(deg('boyuna', '12φ16'), null); assert.equal(deg('etriye', 'φ10/15/8'), null);
  e = kolon(hesap(d).sonuc); m = M(e, 'Elle donatı');
  assert.ok(e.gecti && m.gecti && e.b === k0.b && e.h === k0.h && e.boyuna === '12φ16' && /^φ10\/15\/8\/\d+\/\d+$/.test(e.enine), `${e.enine} ${m.sinir}`);
  assert.equal(deg('etriye', 'φ10/15/8/10/15'), null); assert.deepEqual(d.kolonDonati.S6.etriye, { phi: 10, sOrta: 150, sSar: 80 }); // tam yazım: birleşim/ek yok sayılır
  assert.equal(deg('etriye', 'φ10/15/7,5'), null); assert.equal(d.kolonDonati.S6.etriye.sSar, 75);
  // Kayda yazılıp okunur; aks sayısı değişince (adlar kayar) düşer
  const depo = { v: '', getItem() { return this.v; }, setItem(_, v) { this.v = v; } }; depo.v = durumMetni(d);
  assert.deepEqual(durumYukle(depo).kolonDonati, d.kolonDonati);
  // Excel: Girdiler'de elle değer, Kolon sayfasında çubuklar; yazdırma hücresi metin + (elle), ekranda turuncu girdi
  const r = hesap(d).sonuc, ex = excelSayfalar(d, r), sf = SAYFALAR.find(s => s.ad === 'kolon');
  assert.ok(ex[0].satirlar.some(x => x[0] === 'Elle verilen boyutlar' && x[1] === 'S6 kolonu donatısı' && x[2] === '12φ16 · φ10/15/7,5'));
  const ks = ex.find(s => s.ad === 'Kolon'), sut = ks.sutunlar.map(c => c.baslik), sat = ks.satirlar.find(x => x[0] === 'S6');
  assert.equal(sat[sut.indexOf('Boyuna toplam')], '12φ16'); assert.match(sat[sut.indexOf('Etriye (φ/orta/sarılma/birleşim/ek)')], /^φ10\/15\/7,5\//);
  assert.match(tabloHtml(sf, r, d, true), /<td class="sayi">12φ16 \(elle\)<\/td>/);
  assert.match(tabloHtml(sf, r, d), /data-tip="kolon" data-ad="S6" data-k="boyuna" value="12φ16" class="ozel"/);
  assert.match(tabloHtml(sf, r, d), /data-tip="kolon" data-ad="S5" data-k="etriye" value="φ\d+\/[^"]+"( spellcheck)/); // otomatik: turuncu değil
  girdiYaz(d, 'ax', '400 500 400 400'); assert.deepEqual(d.kolonDonati, {});
  // Boşaltınca otomatik
  const d2 = yeniDurum(), dg2 = (k, v) => ozelDegistir(d2, r0, 'kolon', 'S6', k, v);
  dg2('boyuna', '4φ14'); dg2('etriye', 'φ8/20/15'); dg2('boyuna', ''); assert.deepEqual(d2.kolonDonati, { S6: { etriye: { phi: 8, sOrta: 200, sSar: 150 } } });
  dg2('etriye', ' '); assert.deepEqual(d2.kolonDonati, {});
  e = kolon(hesap(d2).sonuc); assert.ok(e.gecti && !e.elleDonati && e.boyuna === k0.boyuna && e.enine === k0.enine); }

// Katlı yol (katli.js): her katta aynı çubuklarla denetlenir; yetmezse kesitler otomatiktekiyle aynı, yeterse bütün katlarda sağlanır
{ const d = yeniDurum(); girdiYaz(d, 'katYukseklikleri', '400 300 300 300 300');
  const r0 = hesap(d).sonuc; ozelDegistir(d, r0, 'kolon', 'S6', 'boyuna', '4φ14');
  let r = hesap(d).sonuc;
  r.katlar.forEach((k, i) => { const e = kolon(k), e0 = kolon(r0.katlar[i]);
    assert.ok(!e.gecti && e.boyuna === '4φ14' && e.b === e0.b && e.h === e0.h && !M(e, 'Elle donatı').gecti && elleKotu(e), `${k.kat}. kat ${e.b}×${e.h}`); });
  ozelDegistir(d, r0, 'kolon', 'S6', 'boyuna', '14φ16'); ozelDegistir(d, r0, 'kolon', 'S6', 'etriye', 'φ10/15/8'); r = hesap(d).sonuc;
  r.katlar.forEach(k => { const e = kolon(k); assert.ok(e.boyuna === '14φ16' && e.enine.startsWith('φ10/15/8/') && M(e, 'Elle donatı').gecti, `${k.kat}. kat ${M(e, 'Elle donatı').sinir}`); });
  const sf = SAYFALAR.find(s => s.ad === 'kolon');
  assert.match(tabloHtml(sf, katGorunumu(r, 3), d), /data-tip="kolon" data-ad="S6" data-k="etriye" value="φ10\/15\/8\/[^"]*" class="ozel"/); } // katlı görünümde de yazılır

// Kirişsiz (kesme yok): aralık sınırları ve kollar denetlenir; seyrek etriyenin kolları ara çubukla da bağlanamıyor, kesit yine büyümez
{ const d = yeniDurum(); girdiYaz(d, 'dosemeTuru', 'kirissiz');
  const r0 = hesap(d).sonuc, k0 = kolon(r0); ozelDegistir(d, r0, 'kolon', 'S6', 'etriye', 'φ8/25/20');
  const e = kolon(hesap(d).sonuc), m = M(e, 'Elle donatı');
  assert.ok(!e.gecti && e.b === k0.b && e.h === k0.h && /sarılma s = 20 >/.test(m.sinir) && /kolları/.test(m.sinir) && !/V_e/.test(m.sinir) && elleKotu(e), `${e.b}×${e.h} ${m.sinir}`);
  assert.match(tabloHtml(SAYFALAR.find(s => s.ad === 'kolon'), hesap(d).sonuc, d), /data-k="etriye" value="φ8\/25\/20" class="ozel"/); } // etriye kurulamasa da yazılan görünür

console.log('kolon-elle: tüm kontroller geçti');
