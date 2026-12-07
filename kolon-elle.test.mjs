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
  assert.equal(deg('etriye', 'φ10/15/8/10/15'), null); assert.deepEqual(d.kolonDonati.S6.etriye, { phi: 10, sOrta: 150, sSar: 80, sBir: 100, sEk: 150 }); // tam yazım: birleşim ve ek de saklanır
  assert.equal(deg('etriye', 'φ10/15/7,5'), null); assert.deepEqual(d.kolonDonati.S6.etriye, { phi: 10, sOrta: 150, sSar: 75 }); // üç parça: birleşim ve ek yeniden türer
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

// Majör/Minör (ideCAD gibi): yüz dağılımı verilen; S6 500×450 (b > h: majör yüzler h yüzleri, nh). Yalnız Majör yazılırsa Minör 0 (ara çubuk yok),
// yalnız Minör yazılırsa Majör 4 (yalnız köşeler). Toplam ile Majör/Minör birlikte saklanmaz: son yazılan kalır. Çaplar aynı olmalı.
{ const d = yeniDurum(), r0 = hesap(d).sonuc, k0 = kolon(r0), deg = (k, v) => ozelDegistir(d, hesap(d).sonuc, 'kolon', 'S6', k, v), sf = SAYFALAR.find(s => s.ad === 'kolon');
  assert.ok(k0.b === 500 && k0.h === 450 && k0.boyuna === '12φ16' && k0.boyunaMajor === '8φ16' && k0.boyunaMinor === '4φ16', `${k0.b}×${k0.h} ${k0.boyuna}`);
  for (const v of ['7φ16', '2φ16', '8φ12', '0']) assert.match(deg('major', v), /majör .*çift sayıda, en az 4 çubuk/, v);
  for (const v of ['3φ16', '4φ12', '62φ16']) assert.match(deg('minor', v), /minör .*çift sayıda, en az 2 çubuk/, v);
  assert.deepEqual(d.kolonDonati, {});
  // Yalnız Majör: Minör 0 → 8φ14 (yetmez: ρ < %1); kesit otomatiktekiyle aynı
  assert.equal(deg('major', '8φ14'), null); assert.deepEqual(d.kolonDonati, { S6: { major: { n: 8, phi: 14 } } });
  let e = kolon(hesap(d).sonuc), m = M(e, 'Elle donatı');
  assert.ok(!e.gecti && e.b === k0.b && e.h === k0.h && e.boyuna === '8φ14' && e.boyunaMajor === '8φ14' && e.boyunaMinor === '—' && e.nb === 2 && e.nh === 4, `${e.boyuna} ${e.nb}/${e.nh}`);
  assert.ok(/ρ = %0,55/.test(m.sinir) && !M(e, 'Boyuna donatı').gecti && elleKotu(e), m.sinir);
  // ideCAD: Majör 8φ14, Minör 4φ14 → 12φ14, yüz başına 4/4 (yetmez: ρ = %0,82); öbürünün çapıyla farklı çap yazılırsa öbürü de o çapa geçer
  assert.equal(deg('minor', '4φ16'), null); assert.deepEqual(d.kolonDonati.S6, { major: { n: 8, phi: 16 }, minor: { n: 4, phi: 16 } });
  assert.equal(deg('minor', '4x14'), null); assert.deepEqual(d.kolonDonati.S6, { major: { n: 8, phi: 14 }, minor: { n: 4, phi: 14 } }); e = kolon(hesap(d).sonuc); m = M(e, 'Elle donatı');
  assert.ok(!e.gecti && e.boyuna === '12φ14' && e.boyunaMajor === '8φ14' && e.boyunaMinor === '4φ14' && e.nb === 4 && e.nh === 4 && /ρ = %0,82/.test(m.sinir) && elleKotu(e), `${e.boyuna} ${m.sinir}`);
  // Çap değiştirmek: Minör 0 (ara çubuk yok, kayıttan düşer), Majör 8φ16, Minör 8φ16 → 16φ16, dağılım verilen (b yüzlerinde 6, otomatikte 4): yeter
  assert.equal(deg('minor', '0'), null); assert.deepEqual(d.kolonDonati.S6, { major: { n: 8, phi: 14 } });
  assert.equal(deg('major', '8φ16'), null); assert.equal(deg('minor', '8φ16'), null);
  e = kolon(hesap(d).sonuc); m = M(e, 'Elle donatı');
  assert.ok(e.gecti && m.gecti && e.b === k0.b && e.h === k0.h && e.boyuna === '16φ16' && e.boyunaMajor === '8φ16' && e.boyunaMinor === '8φ16' && e.nb === 6 && e.nh === 4, `${e.boyuna} ${e.nb}/${e.nh} ${m.sinir}`);
  assert.match(m.sinir, /sığma, e_min, güçlü kolon X, güçlü kolon Y, eğik eğilme/); assert.equal(m.deger, 'Majör 8φ16 · Minör 8φ16');
  // Yazdırma ve ekran: Majör/Minör turuncu (elle), toplam türetilen; Excel Girdiler ve Kolon sayfası
  let r = hesap(d).sonuc;
  assert.match(tabloHtml(sf, r, d, true), /<td class="sayi">16φ16<\/td><td class="sayi">8φ16 \(elle\)<\/td><td class="sayi">8φ16 \(elle\)<\/td>/);
  assert.match(tabloHtml(sf, r, d), /data-k="boyuna" value="16φ16" spellcheck.*data-k="major" value="8φ16" class="ozel".*data-k="minor" value="8φ16" class="ozel"/);
  let ex = excelSayfalar(d, r), ks = ex.find(s => s.ad === 'Kolon'), sut = ks.sutunlar.map(c => c.baslik), sat = ks.satirlar.find(x => x[0] === 'S6');
  assert.ok(ex[0].satirlar.some(x => x[1] === 'S6 kolonu donatısı' && x[2] === 'Majör 8φ16 · Minör 8φ16'));
  assert.deepEqual(['Boyuna toplam', 'Majör', 'Minör'].map(c => sat[sut.indexOf(c)]), ['16φ16', '8φ16', '8φ16']);
  // Toplam yazılınca Majör/Minör silinir; Minör yazılınca toplam silinir (yalnız Minör: Majör 4 köşe → 8φ16)
  assert.equal(deg('etriye', 'φ10/15/8'), null); assert.equal(deg('boyuna', '12φ16'), null);
  assert.deepEqual(d.kolonDonati.S6, { etriye: { phi: 10, sOrta: 150, sSar: 80 }, boyuna: { n: 12, phi: 16 } });
  e = kolon(hesap(d).sonuc); assert.ok(e.gecti && e.boyuna === '12φ16' && e.boyunaMajor === '8φ16' && !e.elleDonati.major, e.boyunaMajor); // toplamda dağılımı araç seçer
  assert.equal(deg('minor', '4φ16'), null); assert.deepEqual(d.kolonDonati.S6, { etriye: { phi: 10, sOrta: 150, sSar: 80 }, minor: { n: 4, phi: 16 } });
  e = kolon(hesap(d).sonuc); assert.ok(!e.gecti && e.boyuna === '8φ16' && e.boyunaMajor === '4φ16' && e.boyunaMinor === '4φ16' && e.nb === 4 && e.nh === 2 && elleKotu(e), `${e.boyuna} ${e.nb}/${e.nh}`);
  assert.match(tabloHtml(sf, hesap(d).sonuc, d), /data-k="major" value="4φ16" spellcheck/); // yazılmayan Majör türetilen (turuncu değil)
  assert.equal(deg('major', '8φ16'), null); assert.deepEqual(Object.keys(d.kolonDonati.S6).sort(), ['etriye', 'major', 'minor']);
  // Kayıt: Majör/Minör ve 5 parçalı etriye yazılıp okunur; bozuk kayıtta toplam varsa Majör/Minör, çaplar farklıysa ikisi düşer
  assert.equal(deg('etriye', 'φ8/15/6/10/10'), null);
  const depo = { v: '', getItem() { return this.v; }, setItem(_, v) { this.v = v; } }; depo.v = durumMetni(d);
  assert.deepEqual(durumYukle(depo).kolonDonati, { S6: { major: { n: 8, phi: 16 }, minor: { n: 4, phi: 16 }, etriye: { phi: 8, sOrta: 150, sSar: 60, sBir: 100, sEk: 100 } } });
  const k = JSON.parse(depo.v); k.kolonDonati = { S5: { boyuna: { n: 8, phi: 16 }, major: { n: 8, phi: 16 } }, S6: { major: { n: 8, phi: 16 }, minor: { n: 4, phi: 14 } },
    S7: { minor: { n: 4, phi: 16 }, etriye: { phi: 8, sOrta: 150, sSar: 60, sEk: 100 } } }; depo.v = JSON.stringify(k);
  assert.deepEqual(durumYukle(depo).kolonDonati, { S5: { boyuna: { n: 8, phi: 16 } }, S7: { minor: { n: 4, phi: 16 } } });
  // Boşaltınca otomatik: Majör ve Minör (ve etriye) silinince sonuç otomatiktekiyle aynı
  for (const x of ['major', 'minor', 'etriye']) assert.equal(deg(x, x === 'minor' ? '—' : ''), null);
  assert.deepEqual(d.kolonDonati, {}); e = kolon(hesap(d).sonuc);
  assert.ok(e.gecti && !e.elleDonati && e.boyuna === k0.boyuna && e.boyunaMajor === k0.boyunaMajor && e.boyunaMinor === k0.boyunaMinor && e.enine === k0.enine); }

// 5 parçalı etriye (φ/orta/sarılma/birleşim/ek): birleşim aralığı TBDY 7.5.2.3 sınırıyla (sarılma etriyesinin %40/%60'ı, aynı kollarla; s ≤ 15/10 cm),
// ek bölgesi s ≤ min(b_min/3; 15 cm) ve orta bölgeden seyrek değil (TBDY 7.3.3.1); yetmezse Elle donatı sağlanmaz, kesit büyümez
{ const d = yeniDurum(), r0 = hesap(d).sonuc, k0 = kolon(r0), deg = v => ozelDegistir(d, hesap(d).sonuc, 'kolon', 'S6', 'etriye', v);
  for (const v of ['φ10/15/8/40/10', 'φ10/15/8/10/4', 'φ10/15/8/10/10/10', 'φ10/15/8/', 'φ10/15/8/10/1,25']) assert.match(deg(v), /çap ve orta\/sarılma/, v);
  assert.deepEqual(d.kolonDonati, {});
  assert.equal(deg('φ8/15/6/10/10'), null); assert.deepEqual(d.kolonDonati.S6.etriye, { phi: 8, sOrta: 150, sSar: 60, sBir: 100, sEk: 100 }); // ideCAD örneği
  let e = kolon(hesap(d).sonuc), m = M(e, 'Elle donatı');
  assert.ok(e.gecti && m.gecti && e.enine === 'φ8/15/6/10/10' && e.etrBirlesim === 'φ8/10' && e.etrEk === 'φ8/10' && M(e, 'Birleşim etriyesi').elle, `${e.enine} ${m.sinir}`);
  assert.match(m.sinir, /sarılma aralığı, orta aralık, birleşim aralığı, ek bölgesi aralığı, kesme/);
  assert.match(tabloHtml(SAYFALAR.find(s => s.ad === 'kolon'), hesap(d).sonuc, d, true), /<td class="sayi">φ8\/15\/6\/10\/10 \(elle\)<\/td>/);
  assert.ok(excelSayfalar(d, hesap(d).sonuc)[0].satirlar.some(x => x[1] === 'S6 kolonu donatısı' && x[2] === 'φ8/15/6/10/10' && /birleşim\/ek/.test(x[4])));
  // Seyrek birleşim: kuşatılmamış birleşimde s ≤ min(10 cm; s_sar/0,6) → Birleşim etriyesi sağlanmaz (elle), kesit aynı
  assert.equal(deg('φ10/15/8/20/10'), null); e = kolon(hesap(d).sonuc); m = M(e, 'Elle donatı');
  assert.ok(!e.gecti && e.b === k0.b && e.h === k0.h && e.enine === 'φ10/15/8/20/10' && e.etrBirlesim === 'φ10/20' && !M(e, 'Birleşim etriyesi').gecti && elleKotu(e), e.maddeler.filter(x => !x.gecti).map(x => x.ad).join());
  assert.match(m.sinir, /^birleşim s = 20 > min\(10 cm; sarılma s\/0,6\) = 10 cm$/);
  // Seyrek ek bölgesi: s ≤ min(b/3; 15 cm; orta s)
  assert.equal(deg('φ10/15/8/10/20'), null); e = kolon(hesap(d).sonuc); m = M(e, 'Elle donatı');
  assert.ok(!e.gecti && !M(e, 'Etriye').gecti && M(e, 'Birleşim etriyesi').gecti && elleKotu(e) && /^ek bölgesi s = 20 > min\(b\/3; 15 cm; orta s\) = 15 cm$/.test(m.sinir), m.sinir);
  assert.equal(deg('φ10/12/8/10/15'), null); assert.match(M(kolon(hesap(d).sonuc), 'Elle donatı').sinir, /ek bölgesi s = 15 > .* = 12 cm/); // orta bölgeden seyrek
  // Dört parça: birleşim elle, ek türer
  assert.equal(deg('φ10/15/8/10'), null); assert.deepEqual(d.kolonDonati.S6.etriye, { phi: 10, sOrta: 150, sSar: 80, sBir: 100 });
  e = kolon(hesap(d).sonuc); assert.ok(e.gecti && e.enine === 'φ10/15/8/10/15', e.enine); }

// Katlı: Majör/Minör ve 5 parçalı etriye her katta aynı; zeminde ρ yetmez (kesit büyümez), üst katlarda yeter; seyrek birleşim her katta yetmez
{ const d = yeniDurum(); girdiYaz(d, 'katYukseklikleri', '400 300 300 300 300');
  const r0 = hesap(d).sonuc, deg = (k, v) => ozelDegistir(d, r0, 'kolon', 'S6', k, v);
  deg('major', '8φ16'); deg('minor', '4φ16'); deg('etriye', 'φ8/15/6/10/10');
  let r = hesap(d).sonuc;
  r.katlar.forEach((k, i) => { const e = kolon(k), e0 = kolon(r0.katlar[i]), m = M(e, 'Elle donatı');
    assert.ok(e.boyuna === '12φ16' && e.boyunaMajor === '8φ16' && e.boyunaMinor === '4φ16' && e.nb === 4 && e.nh === 4 && e.enine === 'φ8/15/6/10/10' && e.b === e0.b && e.h === e0.h, `${k.kat}. kat ${e.b}×${e.h} ${e.enine}`);
    assert.ok(i ? e.gecti && m.gecti : !e.gecti && /^ρ = %0,97/.test(m.sinir) && elleKotu(e), `${k.kat}. kat ${m.sinir}`); });
  deg('etriye', 'φ10/15/8/20/10'); r = hesap(d).sonuc;
  r.katlar.forEach(k => { const e = kolon(k); assert.ok(!M(e, 'Birleşim etriyesi').gecti && /birleşim s = 20 > min\(10 cm; sarılma s\/0,6\)/.test(M(e, 'Elle donatı').sinir) && elleKotu(e), `${k.kat}. kat`); });
  assert.match(tabloHtml(SAYFALAR.find(s => s.ad === 'kolon'), katGorunumu(r, 3), d), /data-k="major" value="8φ16" class="ozel".*data-k="etriye" value="φ10\/15\/8\/20\/10" class="ozel"/); }

// Kirişsiz (birleşim hesabı yok): birleşim aralığı sarılma kadar sık olmalı; verilen Majör dağılımı kısa yüze sığmıyorsa sağlanmaz
{ const d = yeniDurum(); girdiYaz(d, 'dosemeTuru', 'kirissiz');
  const r0 = hesap(d).sonuc, k0 = kolon(r0), deg = (k, v) => ozelDegistir(d, r0, 'kolon', 'S6', k, v);
  assert.ok(k0.b === 300 && k0.h === 450 && k0.enine === 'φ10/15/8/8/10', `${k0.b}×${k0.h} ${k0.enine}`);
  deg('etriye', 'φ10/15/8/8/10'); let e = kolon(hesap(d).sonuc);
  assert.ok(e.gecti && M(e, 'Elle donatı').gecti && /birleşim aralığı, ek bölgesi aralığı/.test(M(e, 'Elle donatı').sinir) && !M(e, 'Birleşim etriyesi'));
  deg('etriye', 'φ8/15/6/10/10'); e = kolon(hesap(d).sonuc);
  assert.ok(!e.gecti && !M(e, 'Etriye').gecti && elleKotu(e) && /^birleşim s = 10 > sarılma s \(birleşim hesabı yok\) = 6 cm$/.test(M(e, 'Elle donatı').sinir), M(e, 'Elle donatı').sinir);
  deg('etriye', ''); deg('major', '12φ16'); e = kolon(hesap(d).sonuc); // b ≤ h: b yüzleri majör, 30 cm'ye 6φ16 sığmaz
  assert.ok(!e.gecti && e.b === k0.b && e.h === k0.h && e.nb === 6 && e.nh === 2 && /12φ16 yüzlere tek sırada sığmıyor/.test(M(e, 'Elle donatı').sinir) && elleKotu(e), M(e, 'Elle donatı').sinir); }

console.log('kolon-elle: tüm kontroller geçti');
