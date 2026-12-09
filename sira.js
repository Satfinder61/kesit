// Döşemeden temele sayfası: girdi → zincirHesap → kat planı, Excel tarzı sayfalar, ayrıntı.
// Proje durumu, sayfalar (Girdiler dahil), hücre düzenleme ve Excel'e aktarma calisma.js'te (tablo.html de kullanır).
import { perdeOku, perdeAciklik, perdeBirlestir, perdeYaz } from './perde.js';
import { tr, simge, HARF, TUR_AD, ALANLAR, ANAHTAR, SECENEK, SAYFALAR, kitapKur, sekmeOk, girdiYaz, kullanimNot, tabloHtml, girdiOzet, durumYukle, excelIndir, aksKaymaSiniri, yerlesimKaydir, kolonDuzenDegistir, kirisDuzenDegistir, girdiOku } from './calisma.js';
import { projeAdi } from './projeler.js';
import { kolonDuzenOku, kolonKaymaSiniri, uzunAciklikYazi } from './kolonduzen.js';
import { girdiDenetle } from './zincir.js';
import { aciklikOku, araAd } from './kirisduzen.js';

const $ = s => document.querySelector(s);
const f = $('#f');
const olc = x => (x * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 }); // plan ölçüsü: m → cm
const cm = v => tr(v / 10, 1), mcm = (v, d = 1) => tr(v * 100, d); // ekranda cm (kesit mm, plan m)
const isaretliCm = v => Math.abs(v) < 5e-5 ? '0' : `${v > 0 ? '+' : '−'}${tr(Math.abs(v) * 100, 1)}`; // kaydırma m → işaretli cm
const PLAN_BASLIK = { doseme: 'Kat planı · döşeme', kiris: 'Kat planı · kirişler', kolon: 'Kat planı · kolonlar ve perdeler', temel: 'Temel planı · radye' };
const FORM = { katSayisi: 'kat', gKaplama: 'g', perdeBoyOzel: 'perdeler' };
const ISARET = { dosemeDuvar: 'duvar', yanalTutulu: 'tutulu' }; // onay kutusu → durum alanı

// Seçenekler (TS 498 Çizelge 7 kullanımları, duvar türleri) calisma.js'ten; değerleri durumdan formaYaz koyar
for (const a of ['beton', 'celik', 'kullanim', 'duvarDisTur', 'duvarIcTur']) f[a].innerHTML = SECENEK[a].map(([v, y]) => `<option value="${v}">${y}</option>`).join('');
const duvarGoster = () => { $('#duvarDis-alan').hidden = f.duvarDisTur.value !== 'elle'; $('#duvarIc-alan').hidden = f.duvarIcTur.value !== 'elle'; };
// Durum → form (Girdiler sayfasından yazılınca ya da başka sekmede değişince); keys verilmezse hepsi
const formaYaz = (keys = [...ALANLAR, 'duvar', 'tutulu']) => { for (const k of keys) {
  if (k === 'duvar') f.dosemeDuvar.checked = K.d.duvar; else if (k === 'tutulu') f.yanalTutulu.checked = K.d.tutulu;
  else if (f[k] && f[k].value !== K.d.form[k]) f[k].value = K.d.form[k]; } };

let adim = 'doseme', perdeMod = false, yerlesimMod = false, subasmanMod = false, kirisMod = false;
const yerlesim = $('#yerlesim'), yerlesimDugme = $('#yerlesim-dugme'), yerlesimEleman = $('#yerlesim-eleman');
const kaydirma = { ax: $('#yerlesim-x'), ay: $('#yerlesim-y') };
const tek = $('#tek-kolon'), kolonD = { dx: $('#kolon-dx'), dy: $('#kolon-dy') };
let yerlesimImza = '', tekImza = '';
const sayfa = $('#sayfa');
const K = kitapKur({ sayfa, kap: $('.kap'), sekmeler: [$('.sekmeler-alt')], ad: $('#ad-kutusu'), formul: $('#formul'), durumSol: $('#durum-sol'), durumSag: $('#durum-sag'),
  ayrinti: $('#ayrinti'), ayrintiBaslik: $('#ayrinti-baslik'), ayrintiNot: $('#ayrinti-not'), iz: $('#iz') },
  { yenile: () => hesapla(), secildi: () => { planSecim(); b3Sec(); }, katDegisti: () => { ozetCiz(); ciz(); }, girdiYazildi: (k, ek) => formaYaz([k, ...ek]) });
K.sayfaAd = 'doseme';

const aciklikAnahtar = a => `${a.yon}:${a.no}:${a.k}`;
const acikliklar = alan => perdeAciklik(perdeOku(K.d.form[alan]).liste);
const ONEK = { D: 'doseme', K: 'kiris', S: 'kolon', P: 'perde', Z: 'zimbD', T: 'radyeZ' }; // plan öğesi ön eki → sayfa (RP…: radye perde satırı)

// Hesap ve kayıt kitapta (K.hesap: X aks sayısı yazılırken eski kolon adları kaymaz); burada form, adımlar ve çizim
function hesapla() {
  K.hesap();
  const F = K.d.form, hata = K.hata;
  $('#dis-alanlari').hidden = !(F.dosemeTuru === 'disli' || F.dosemeTuru === 'kaset');
  duvarGoster(); $('#kullanim-not').textContent = kullanimNot(F);
  $('#katHareketli-alan').hidden = $('#kat-q-ipucu').hidden = !F.katYukseklikleri.trim(); // yalnız katlı hesapta
  for (const k of ALANLAR) f[k]?.removeAttribute('aria-invalid'); // kolon düzeni formda değil: Girdiler sayfası ve yerleşim paneli
  for (const k of Object.keys(hata)) f[FORM[k] ?? k]?.setAttribute('aria-invalid', 'true');
  const var_ = Object.keys(hata).length > 0, hataYazi = var_ ? `<b>Girdi hatası.</b> ${Object.values(hata).map(simge).join(' · ')}` : '';
  $('#hata').hidden = !var_;
  if ($('#hata').innerHTML !== hataYazi) $('#hata').innerHTML = hataYazi; // role=alert: her tuşta yeniden okunmasın
  $('.adimlar [data-adim="kiris"]').disabled = F.dosemeTuru === 'kirissiz';
  $('.lejant span').hidden = F.dosemeTuru === 'kirissiz'; // kirişsizde plan lejantında kiriş yok
  $('#lejant-perde').hidden = !K.sonuc?.perdeler.length;
  $('#subasman-dugme').disabled = !K.sonuc && !subasmanMod;
  if (!K.gorunur().some(s => s.ad === K.sayfaAd)) { // ör. Kiriş adımındayken kirişsiz seçildi: aynı adımın başka sayfası, yoksa döşeme
    K.sayfaAd = K.gorunur().find(s => s.adim === adim)?.ad ?? 'doseme'; adim = K.aktif().adim ?? adim; adimCiz();
  }
  ozetCiz(); ciz(); b3Ciz();
}
function adimCiz() {
  for (const b of document.querySelectorAll('.adimlar [data-adim]')) {
    const on = b.dataset.adim === adim;
    b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
  }
  $('#plan-baslik').textContent = PLAN_BASLIK[adim];
  const pd = $('#perde-dugme'); pd.hidden = !['kiris', 'kolon'].includes(adim);
  if (pd.hidden) { perdeMod = false; yerlesimMod = false; }
  const kd = $('#kiris-duzen-dugme'); kd.hidden = !(adim === 'kiris' || adim === 'doseme' && K.d.form.dosemeTuru !== 'kirissiz');
  kd.textContent = adim === 'doseme' ? 'Boşluk / merdiven' : 'Kiriş ekle/kaldır';
  if (kd.hidden) kirisMod = false;
  kd.setAttribute('aria-pressed', kirisMod);
  yerlesimDugme.hidden = pd.hidden;
  yerlesimDugme.setAttribute('aria-expanded', yerlesimMod);
  pd.setAttribute('aria-pressed', perdeMod);
  const sb = $('#subasman-dugme');
  sb.hidden = adim !== 'temel';
  if (sb.hidden) subasmanMod = false;
  sb.disabled = !K.sonuc && !subasmanMod;
  sb.setAttribute('aria-pressed', subasmanMod);
  const ipucu = $('#perde-mod-ipucu');
  ipucu.hidden = !perdeMod && !subasmanMod && !kirisMod;
  ipucu.textContent = kirisMod && adim === 'doseme' ? 'Döşemeye tıkla: boşluk · boşluğa tıkla: merdiven · merdivene tıkla: döşeme · Esc bitir' : kirisMod ? 'Kirişe tıkla: kaldır · kesikli kirişe tıkla: geri koy · gözde sürükle: ara kiriş çiz · ara kirişi sürükle: taşı · döşemeye tıkla: boşluk · boşluğa tıkla: merdiven · merdivene tıkla: döşeme · Esc bitir' : 'Açıklığa tıkla · Esc bitir';
}
const baslikYaz = (plan = gorunum !== '3b') => { $('#plan-baslik').textContent = plan ? `${K.sonuc?.aktifKat && adim !== 'temel' ? `${K.sonuc.aktifKat}. kat · ` : ''}${PLAN_BASLIK[adim]}` : '3B görünüm · bütün bina'; }; // baskıda hep plan
const ciz = () => { baslikYaz(); K.sekmeCiz(); yerlesimCiz(); planCiz(); K.sayfaCiz(); K.durumCiz(); K.secimCiz(); };

// ── 3B görünüm (bina3b.js, three.js ile; yalnız 3B seçilince yüklenir). Seçim tabloyla iki yönlü: tablo satırı → 3B vurgu, 3B tık → sayfa ve satır.
// Sonuç ve girdi eşleşsin diye girdi sonucun anahtarından (K.anahtar) okunur; işçi hesaplarken eski sonuç kalır.
let gorunum = 'plan', b3 = null, b3Mod = null, b3Kur = null, b3Son, b3Yanki = false; // b3Yanki: 3B tıklaması sayfaya işlenirken tablo seçimi 3B'ye geri yansımasın
const b3Kap = $('#bina3b');
const b3Yukle = async () => b3Mod ??= await import('./bina3b.js');
const b3Ad = ad => !ad ? null : /^[ZT]\d/.test(ad) ? 'S' + ad.slice(1) : /^RP\d/.test(ad) ? ad.slice(1) : /^R[XY]/.test(ad) ? 'Radye' : ad;
function b3Sec() { // katlıda kat: temel elemanları (radye, su basman) 0. katta; radye zımbalama (T) ve radye perde (RP) satırları zemin katın kolonu/perdesi
  if (!b3 || gorunum !== '3b' || b3Yanki) return;
  const ad = b3Ad(K.secili), kat = !K.tumSonuc?.katlar?.length || !ad ? null : ad === 'Radye' || /^SB\d/.test(ad) ? 0 : /^(T|RP)\d/.test(K.secili) ? 1 : K.kat;
  b3.sec(ad, kat);
}
function b3Ciz() {
  if (!b3 || gorunum !== '3b' || K.hesapta) return;
  if (!K.tumSonuc) { b3Son = null; b3.hata(Object.keys(K.hata).length ? 'Girdi hatası: 3B görünüm için önce girdileri düzelt.' : 'Hesap bekleniyor…'); return; }
  if (b3Son !== K.tumSonuc) { b3Son = K.tumSonuc; b3.guncelle(K.tumSonuc, JSON.parse(K.anahtar)); }
  b3Sec();
}
async function b3Secildi(s) { // 3B'de tıklanan eleman: katlıda kat, sonra sayfa ve satır (plan tıklamasıyla aynı yol)
  if (!s) return;
  const sf = /^SB\d/.test(s.ad) ? 'subasman' : s.ad === 'Radye' ? 'radye' : ONEK[s.ad[0]];
  if (!sf || !K.gorunur().some(x => x.ad === sf)) return;
  b3Yanki = true;
  try {
    if (s.kat && K.tumSonuc?.katlar?.length) K.katSec(s.kat);
    if (sf !== K.sayfaAd) await sayfaSec(sf, s.ad); else { K.secili = s.ad; K.secimCiz(); K.satiraKaydir(); }
  } finally { b3Yanki = false; }
}
async function gorunumSec(g) {
  gorunum = g; $('.plan').dataset.gorunum = g; b3Kap.hidden = g !== '3b';
  for (const b of document.querySelectorAll('.gorunum [data-gorunum]')) b.setAttribute('aria-pressed', b.dataset.gorunum === g);
  if (g === '3b') {
    if (yerlesimMod) yerlesimKipi(false); if (perdeMod) perdeKipi(false); if (subasmanMod) subasmanKipi(false); if (kirisMod) kirisKipi(false);
    b3 ??= await (b3Kur ??= b3Yukle().then(m => { // modül yüklenirken yeniden 3B'ye geçilirse ikinci kez kurulmasın
      const sunum = Object.assign(document.createElement('a'), { className: 'b3-dugme', href: 'bina.html', target: '_blank', rel: 'noopener', textContent: 'Sunumda aç ↗' });
      return m.kur(b3Kap, { secildi: b3Secildi, ekDugmeler: [sunum] });
    }));
    if (gorunum === '3b') b3Ciz();
  }
  ciz();
}
$('.gorunum').addEventListener('click', e => { const b = e.target.closest('[data-gorunum]'); if (b && b.dataset.gorunum !== gorunum) gorunumSec(b.dataset.gorunum); });
// Yazdırma resmi: planın yanında sabit açıdan 3B (modül yüklüyse; Yazdır düğmesi yükler). Aynı sonuç için bir kez çizilir.
let resimSonuc;
function baskiResmi() {
  const img = $('#baski-3b');
  if (!b3Mod || !K.tumSonuc) { img.hidden = true; return; }
  if (resimSonuc !== K.tumSonuc) { resimSonuc = K.tumSonuc; const url = b3Mod.binaResmi(K.tumSonuc, JSON.parse(K.anahtar)); img.hidden = !url; if (url) img.src = url; }
}

function ozetCiz() {
  const sonuc = K.sonuc;
  for (const a of ['doseme', 'kiris', 'kolon', 'temel']) {
    const el = $('#ozet-' + a);
    if (!sonuc) { el.textContent = '—'; el.classList.remove('degil'); continue; }
    const bad = K.gorunur().filter(s => s.adim === a && !s.yuk).flatMap(s => s.dizi(sonuc)).filter(e => !e.gecti).length;
    const yok = a === 'kiris' && sonuc.tur === 'kirissiz';
    const elle = x => x ? ' (elle)' : ''; // hücreye yazılan değer
    el.textContent = (a === 'doseme' ? `${TUR_AD[sonuc.tur]} h = ${cm(sonuc.h)} cm${elle(sonuc.dosemeler[0]?.ozel?.h)}` : yok ? 'kirişsiz döşeme: kiriş yok'
      : a === 'kiris' ? `${sonuc.kirisler.length} kiriş` : a === 'kolon' ? `${sonuc.kolonlar.length} kolon${sonuc.perdeler.length ? `, ${sonuc.perdeler.length} perde` : ''}` : `radye h = ${cm(sonuc.radye.h)} cm${elle(sonuc.radye.ozel?.h)}`)
      + (yok ? '' : ` · ${bad ? bad + ' uygun değil' : 'tümü uygun'}`);
    el.classList.toggle('degil', bad > 0);
  }
  $('#notlar').innerHTML = (sonuc?.notlar ?? []).map(n => `<li>${simge(n)}</li>`).join('');
}

// ── Kat planı (SVG, Y aksı yukarı). Temel adımında radye taşması kadar dış pay bırakılır.
function planCiz() {
  const svg = $('#plan'), sonuc = K.sonuc;
  svg.dataset.adim = adim;
  svg.toggleAttribute('data-perde', perdeMod || subasmanMod);
  svg.toggleAttribute('data-kiris', kirisMod);
  const kk = $('#kd-kat-alan'); kk.hidden = !(kirisMod && sonuc?.aktifKat); // katlı sonuçta kipte: değişiklik yalnız bu kata
  if (!kk.hidden) $('#kd-kat-yazi').textContent = `Yalnız ${sonuc.aktifKat}. kat`;
  $('#lejant-subasman').hidden = adim !== 'temel' || !sonuc?.subasmanlar?.length;
  $('#lejant-sil').hidden = !sonuc?.duzen?.sil.length;
  $('#lejant-kesisim').hidden = adim === 'temel' || !sonuc?.duzen?.kesisim.length;
  $('#lejant-konsol').hidden = !sonuc?.kirisler.some(e => e.konsol);
  svg.toggleAttribute('data-yerlesim', yerlesimMod);
  if (!sonuc) { svg.innerHTML = ''; svg.removeAttribute('viewBox'); return; }
  const { ag } = sonuc, W = ag.xs.at(-1), Hh = ag.ys.at(-1), a = adim === 'temel' ? sonuc.radye.a : 0;
  const pay = Math.max(a, ...sonuc.perdeler.map(p => Math.max(p.bw / 2000, (p.lw / 1000 - p.L) / 2)));
  const gen = Math.max(320, svg.clientWidth || 760);
  const s = Math.min((gen - 178) / (W + 2 * pay), Math.max(260, gen * .55) / (Hh + 2 * pay)), as = pay * s;
  const ox = 72 + as, oy = 50 + as;
  svg.setAttribute('viewBox', `0 0 ${((W + 2 * pay) * s + 178).toFixed(1)} ${((Hh + 2 * pay) * s + 116).toFixed(1)}`);
  const X = x => ox + x * s, Y = y => oy + (Hh - y) * s, mm = (v, en = 3) => Math.max(en, v / 1000 * s);
  planOlcek = { ox, oy, s, Hh };
  const r = (cx, cy, w, h) => `x="${(cx - w / 2).toFixed(1)}" y="${(cy - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}"`;
  const durum = (e, sayfalar) => e && sayfalar.includes(K.sayfaAd) && !e.gecti ? ' degil' : '';
  let h = '';
  ag.xs.forEach((x, i) => { h += `<line class="aks" data-aks="ax:${i}" x1="${X(x)}" y1="${oy - 20 - as}" x2="${X(x)}" y2="${Y(0) + 16 + as}"/><g class="balon"><circle cx="${X(x)}" cy="${oy - 32 - as}" r="11"/><text x="${X(x)}" y="${oy - 32 - as}">${i + 1}</text></g>`; });
  ag.ys.forEach((y, j) => { h += `<line class="aks" data-aks="ay:${j}" x1="${ox - 20 - as}" y1="${Y(y)}" x2="${X(W) + 16 + as}" y2="${Y(y)}"/><g class="balon"><circle cx="${ox - 32 - as}" cy="${Y(y)}" r="11"/><text x="${ox - 32 - as}" y="${Y(y)}">${HARF[j]}</text></g>`; });
  const zx = Y(0) + 40 + as, zy = X(W) + 56 + as;
  h += `<line class="olcu-cizgi" x1="${X(0)}" y1="${zx}" x2="${X(W)}" y2="${zx}"/>` + ag.xs.map(x => `<path class="olcu-cizgi" d="M${X(x) - 4} ${zx + 4}l8 -8"/>`).join('') +
    ag.ax.map((v, i) => `<text x="${(X(ag.xs[i]) + X(ag.xs[i + 1])) / 2}" y="${zx - 6}" text-anchor="middle">${olc(v)}</text>`).join('');
  h += `<line class="olcu-cizgi" x1="${zy}" y1="${Y(0)}" x2="${zy}" y2="${Y(Hh)}"/>` + ag.ys.map(y => `<path class="olcu-cizgi" d="M${zy - 4} ${Y(y) + 4}l8 -8"/>`).join('') +
    ag.ay.map((v, j) => `<text x="${zy + 8}" y="${(Y(ag.ys[j]) + Y(ag.ys[j + 1])) / 2}" dominant-baseline="central">${olc(v)}</text>`).join('');
  if (adim === 'temel') {
    const rd = sonuc.radye;
    h += `<rect class="temel${durum(rd, ['radye'])}" data-ad="Radye" x="${X(-a)}" y="${Y(Hh + a)}" width="${(W + 2 * a) * s}" height="${(Hh + 2 * a) * s}"/>`;
    h += `<text class="etiket" x="${X(-a)}" y="${Y(-a) + 16}">Radye h = ${cm(rd.h)} cm · ${mcm(rd.Bx)} × ${mcm(rd.By)} cm</text>`;
  }
  // Döşemeler: dişli = diş çizgileri, kaset = ızgara, plak = 45° yük çizgileri ya da tek doğrultu oku
  const ic = mm(sonuc.kirisler[0]?.b ?? 0, 0) / 2 + 1;
  for (const d of sonuc.dosemeler) {
    const x0 = X(d.x0), x1 = X(d.x0 + d.lx), y0 = Y(d.y0), y1 = Y(d.y0 + d.ly), // kiriş düzeninde birleşen/bölünen döşeme gerçek boyunda
      cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    h += `<rect class="pano${durum(d, ['doseme'])}" data-ad="${d.ad}" x="${x0 + ic}" y="${y1 + ic}" width="${Math.max(0, x1 - x0 - 2 * ic)}" height="${Math.max(0, y0 - y1 - 2 * ic)}"/>`;
    if (adim !== 'doseme') continue;
    const aa = Math.min(x1 - x0, y0 - y1) / 2, yatay = k => `<line class="kirk5" x1="${x0 + ic}" y1="${y1 + (y0 - y1) * k}" x2="${x1 - ic}" y2="${y1 + (y0 - y1) * k}"/>`,
      dusey = k => `<line class="kirk5" x1="${x0 + (x1 - x0) * k}" y1="${y1 + ic}" x2="${x0 + (x1 - x0) * k}" y2="${y0 - ic}"/>`;
    if (sonuc.tur === 'disli') for (let k = 1; k < 7; k++) h += d.durum.includes('X') ? yatay(k / 7) : dusey(k / 7);
    else if (sonuc.tur === 'kaset') for (let k = 1; k < 6; k++) h += yatay(k / 6) + dusey(k / 6);
    else if (sonuc.tur === 'plak' && d.bir) {
      const L = aa * .9;
      h += d.lx < d.ly ? `<path class="yon" d="M${cx - L} ${cy + 16}h${2 * L}M${cx - L + 6} ${cy + 12}l-6 4 6 4M${cx + L - 6} ${cy + 12}l6 4 -6 4"/>`
        : `<path class="yon" d="M${cx + 20} ${cy - L}v${2 * L}M${cx + 16} ${cy - L + 6}l4 -6 4 6M${cx + 16} ${cy + L - 6}l4 6 4 -6"/>`;
    } else if (sonuc.tur === 'plak') {
      h += x1 - x0 >= y0 - y1 ? `<path class="kirk5" d="M${x0} ${y0}L${x0 + aa} ${cy}L${x0} ${y1}M${x0 + aa} ${cy}H${x1 - aa}M${x1} ${y0}L${x1 - aa} ${cy}L${x1} ${y1}"/>`
        : `<path class="kirk5" d="M${x0} ${y0}L${cx} ${y0 - aa}L${x1} ${y0}M${cx} ${y0 - aa}V${y1 + aa}M${x0} ${y1}L${cx} ${y1 + aa}L${x1} ${y1}"/>`;
    }
    h += `<text class="etiket" x="${cx}" y="${cy - 4}" text-anchor="middle">${d.ad}</text><text class="alt-etiket" x="${cx}" y="${cy + 9}" text-anchor="middle">h ${cm(d.h)}</text>`;
  }
  for (const k of sonuc.kirisler) {
    const hat = ag.hatlar[k.hat], bw = mm(k.b), c0 = hat.ara ? hat.ara.c0 : (hat.yon === 'x' ? ag.ys : ag.xs)[hat.no]; // ara kiriş: göz içindeki doğrusu
    const [cx, cy, w, hh] = hat.yon === 'x' // x0, x1: kirişin hat boyunca uçları (kolon düzeni değişince mesnetten mesnede)
      ? [X((k.x0 + k.x1) / 2), Y(c0), k.L * s, bw]
      : [X(c0), Y((k.x0 + k.x1) / 2), bw, k.L * s];
    const baslik = k.konsol || k.birlesik?.length > 1 ? `<title>${k.ad} · ${k.aks}${k.birlesik.length > 1 ? ` · ${k.birlesik.join(' + ')} birleşik` : ''}</title>` : '';
    const egik = k.p0 && (hat.yon === 'x' ? k.p0[1] !== k.p1[1] : k.p0[0] !== k.p1[0]); // kaydırılan kolona yönlendirilen dik kiriş
    if (egik) { // uçları gerçek yerinde, kiriş genişliğinde dörtgen
      const [ax, ay, bx, by] = [X(k.p0[0]), Y(k.p0[1]), X(k.p1[0]), Y(k.p1[1])], l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l * bw / 2, ny = (bx - ax) / l * bw / 2;
      h += `<polygon class="kiris${k.konsol ? ' konsol' : ''}${durum(k, ['kiris'])}" data-ad="${k.ad}" points="${[[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]].map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}">${baslik || `<title>${k.ad} · ${k.aks} · kaydırılan kolona yönlendirildi</title>`}</polygon>`;
    } else h += `<rect class="kiris${k.konsol ? ' konsol' : ''}${hat.ara ? ' ara' : ''}${durum(k, ['kiris'])}" data-ad="${k.ad}" ${r(cx, cy, w, hh)}>${baslik}</rect>`;
    if (adim === 'kiris') h += hat.yon === 'x' ? `<text class="alt-etiket" x="${cx}" y="${cy - bw / 2 - 4}" text-anchor="middle">${k.ad} ${cm(k.b)}×${cm(k.h)}</text>`
      : `<text class="alt-etiket" x="${cx + bw / 2 + 10}" y="${cy}" text-anchor="middle" transform="rotate(-90 ${cx + bw / 2 + 10} ${cy})">${k.ad} ${cm(k.b)}×${cm(k.h)}</text>`;
  }
  // Döşeme boşlukları (asansör, şaft): çarpı işaretli kesikli dikdörtgen; merdiven: uzun doğrultuda basamak çizgileri.
  // Kipte tıklama: boşluk → merdiven → döşeme
  if (adim !== 'temel') for (const b of [...(ag.bosluklar ?? []), ...(ag.merdivenler ?? [])]) {
    const x0 = X(b.x0) + ic, x1 = X(b.x0 + b.lx) - ic, y0 = Y(b.y0) - ic, y1 = Y(b.y0 + b.ly) + ic, mer = !!b.merdiven, ux = b.lx >= b.ly;
    const cz = mer ? Array.from({ length: 9 }, (_, i) => { const t = (i + 1) / 10, x = x0 + t * (x1 - x0), y = y1 + t * (y0 - y1);
      return ux ? `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y0}"/>` : `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}"/>`; }).join('')
      : `<line x1="${x0}" y1="${y1}" x2="${x1}" y2="${y0}"/><line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"/>`;
    h += `<g class="bosluk${mer ? ' merdiven' : ''}" data-kd-bos="${b.aks}"${mer ? ' data-mer' : ''}><rect x="${x0}" y="${y1}" width="${Math.max(0, x1 - x0)}" height="${Math.max(0, y0 - y1)}"/>${cz}` +
      `<text class="alt-etiket" x="${(x0 + x1) / 2}" y="${(y0 + y1) / 2 - 4}" text-anchor="middle">${mer ? 'Merdiven' : 'Boşluk'}</text><title>${b.aks}: ${mer ? 'merdiven, yükü kısa kenar kirişlerine' : 'döşeme boşluğu'} (bütün katlarda)</title></g>`;
  }
  // Kaldırılan kirişler (kiriş düzeni): kesikli boş dikdörtgen; Kiriş ekle/kaldır kipinde tıklanınca geri konur.
  // Boşluktan sonra çizilir: boşluk/merdiven gözündeki kaldırılmış kiriş de tıklanabilsin
  if (adim !== 'temel') for (const a of ag.kirisDuzen?.sil ?? []) {
    const o = aciklikOku(a), bw = mm(250), [cx, cy, w, hh] = o.yon === 'x' ? [(X(ag.xs[o.k]) + X(ag.xs[o.k + 1])) / 2, Y(ag.ys[o.no]), (ag.xs[o.k + 1] - ag.xs[o.k]) * s, bw]
      : [X(ag.xs[o.no]), (Y(ag.ys[o.k]) + Y(ag.ys[o.k + 1])) / 2, bw, (ag.ys[o.k + 1] - ag.ys[o.k]) * s];
    h += `<rect class="kiris-sil" data-kd-sil="${a}" ${r(cx, cy, w, hh)}><title>${a}: kiriş kaldırıldı (${sonuc.katlar?.some(k => k.ag) ? `${sonuc.aktifKat}. kat` : 'bütün katlarda'})</title></rect>`;
  }
  // Perdeler: aks boyunca gerçek toplam uzunlukta taralı dikdörtgen; Perde satırına (P), temelde radye perde satırına (RP) bağlanır
  h += '<defs>' + ['tarama', 'tarama-k'].map(id => `<pattern id="${id}" class="tarama${id.endsWith('k') ? ' k' : ''}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5"/><line x1="0" y1="0" x2="0" y2="5"/></pattern>`).join('') + '</defs>';
  for (const p of sonuc.perdeler) {
    const hat = ag.hatlar[p.hi], t = mm(p.bw, 6), boy = p.lw / 1000 * s, ad = adim === 'temel' ? 'R' + p.ad : p.ad;
    const [cx, cy, w, hh] = hat.yon === 'x' ? [(X(ag.xs[p.k0]) + X(ag.xs[p.k1 + 1])) / 2, Y(ag.ys[hat.no]), boy, t] : [X(ag.xs[hat.no]), (Y(ag.ys[p.k0]) + Y(ag.ys[p.k1 + 1])) / 2, t, boy];
    const kotu = adim === 'temel' ? durum(sonuc.radyePerde.find(x => x.perde === p.ad), ['radye']) : durum(p, ['perde', 'kolon']);
    h += `<rect class="perde${kotu}" data-ad="${ad}" ${r(cx, cy, w, hh)}><title>${ad} · uzunluk ${tr(p.lw / 10, 2)} cm${p.kismi ? ' · kısmi perde' : ''}</title></rect>`;
    if (adim === 'doseme') continue;
    const yazi = `${ad}${adim === 'kolon' ? ` · ${p.bw}` : ''}`;
    h += hat.yon === 'x' ? `<text class="etiket" x="${cx}" y="${cy - t / 2 - 5}" text-anchor="middle">${yazi}</text>`
      : `<text class="etiket" x="${cx + t / 2 + 12}" y="${cy}" text-anchor="middle" transform="rotate(-90 ${cx + t / 2 + 12} ${cy})">${yazi}</text>`;
  }
  if (adim === 'temel') for (const p of sonuc.subasmanlar ?? []) {
    if (!(p.L > 0)) continue;
    const t = mm(p.bw, 6), boy = p.L * s, orta = (p.bas + p.son) / 2;
    const [cx, cy, w, hh] = p.yon === 'x' ? [X(orta), Y(ag.ys[p.no]), boy, t] : [X(ag.xs[p.no]), Y(orta), t, boy];
    h += `<rect class="subasman${durum(p, ['subasman'])}" data-ad="${p.ad}" ${r(cx, cy, w, hh)}><title>${p.ad} · su basman · net boy ${mcm(p.L)} cm</title></rect>`;
    h += `<text class="etiket" x="${p.yon === 'x' ? cx : cx + t / 2 + 7}" y="${p.yon === 'x' ? cy - t / 2 - 5 : cy}" text-anchor="${p.yon === 'x' ? 'middle' : 'start'}">${p.ad}</text>`;
  }
  // Kolonlar: temelde radye zımbalama satırına (T), kirişsiz döşemede döşeme zımbalama satırına (Z) bağlanır
  const zimbOnek = adim === 'temel' ? 'T' : adim === 'doseme' && sonuc.tur === 'kirissiz' ? 'Z' : null;
  // Kolon düzeni: kaydırılan kolondan aks kesişimine ince kesikli çizgi ve kayma yazısı (kolon gerçek yerinde çizilir)
  for (const c of ag.kolonlar) if (!c.sil && (c.dx || c.dy)) {
    const d = c.dx || c.dy, yz = `${c.dx ? 'X' : 'Y'} ${isaretliCm(d)}`;
    h += `<path class="kayma" d="M${X(c.gx).toFixed(1)} ${Y(c.gy).toFixed(1)}L${X(c.x).toFixed(1)} ${Y(c.y).toFixed(1)}"/><circle class="kayma-ucu" cx="${X(c.gx).toFixed(1)}" cy="${Y(c.gy).toFixed(1)}" r="1.8"><title>${c.aks}: ${yz} cm (aks kesişiminden)</title></circle>`;
  }
  for (const c of sonuc.kolonlar) {
    const k = ag.kolonlar.find(x => x.ad === c.ad), w = mm(c.b, 6), hh = mm(c.h, 6);
    const ad = zimbOnek ? c.ad.replace('S', zimbOnek) : c.ad;
    const z = zimbOnek === 'T' ? sonuc.radyeZimb.find(t => t.ad === ad) : zimbOnek === 'Z' ? sonuc.zimbD.find(t => t.ad === ad) : c;
    const kay = k.dx || k.dy ? `${k.dx ? 'X' : 'Y'} ${isaretliCm(k.dx || k.dy)}` : ''; // kaydırılan kolon: kayma yazısı ölçü satırında
    h += `<rect class="kolon${durum(z, ['kolon', 'radyeZ', 'zimbD'])}" data-ad="${ad}" ${r(X(k.x), Y(k.y), w, hh)}>${kay ? `<title>${ad} · ${k.aks} · ${kay} cm kaydırıldı</title>` : ''}</rect>`;
    if (adim === 'kolon' || adim === 'temel') h += `<text class="etiket" x="${X(k.x) + w / 2 + 4}" y="${Y(k.y) - hh / 2 - 4}">${ad}</text>`;
    // Dar planda (telefon) kayma yazısı komşu etiketlerle çakışır: yalnız geniş ölçekte; kesikli çizgi ve ipucu her zaman var
    if (adim === 'kolon') h += `<text class="alt-etiket" x="${X(k.x) + w / 2 + 4}" y="${Y(k.y) + hh / 2 + 12}">${cm(c.b)}×${cm(c.h)}${kay && s >= 36 ? ` · ${kay}` : ''}</text>`;
  }
  // Kaldırılan kolon: aks kesişiminde soluk kesikli kare ve × (yerleşim kipinde seçilir, Geri al); kolonsuz kesişim: küçük halka
  for (const c of ag.kolonlar) if (c.sil) {
    const w = mm(300, 6), x0 = X(c.x) - w / 2, y0 = Y(c.y) - w / 2;
    h += `<g class="kolon-sil" data-ad="${c.ad}"><rect ${r(X(c.x), Y(c.y), w, w)}/><path d="M${x0.toFixed(1)} ${y0.toFixed(1)}l${w.toFixed(1)} ${w.toFixed(1)}m0 ${(-w).toFixed(1)}l${(-w).toFixed(1)} ${w.toFixed(1)}"/><title>${c.ad} · ${c.aks}: kolon kaldırıldı (bütün katlarda)</title></g>`;
    if (adim === 'kolon') h += `<text class="alt-etiket" x="${X(c.x) + w / 2 + 4}" y="${Y(c.y) - w / 2 - 4}">${c.aks} ×</text>`;
  }
  if (adim !== 'temel') for (const k of sonuc.duzen?.kesisim ?? [])
    h += `<circle class="kesisim" cx="${X(k.x).toFixed(1)}" cy="${Y(k.y).toFixed(1)}" r="${k.kacik ? 4 : (mm(300, 6) / 2 + 3).toFixed(1)}"><title>${k.aks}: kolonsuz kesişim · ${k.kirisler.join(' – ')} birbirine oturur · F_d ${tr(k.Fd, 1)} kN, askı donatısı ≥ ${tr(k.As / 100, 2)} cm²</title></circle>`;
  // Perde ekle/kaldır kipi: her açıklıkta tıklanır hedef (kirişsizde de); perdeli açıklık tıklanınca kaldırılır
  if (perdeMod || subasmanMod) {
    const alan = subasmanMod ? 'subasman' : 'perdeler';
    const var_ = new Set(acikliklar(alan).map(aciklikAnahtar));
    const diger = new Set(acikliklar(subasmanMod ? 'perdeler' : 'subasman').map(aciklikAnahtar));
    const ad = subasmanMod ? 'su basmanı' : 'perdeyi';
    for (const hat of ag.hatlar) if (!hat.ara) hat.L.forEach((L, k) => {
      const key = `${hat.yon}:${hat.no}:${k}`, [cx, cy, w, hh] = hat.yon === 'x' ? [(X(ag.xs[k]) + X(ag.xs[k + 1])) / 2, Y(ag.ys[hat.no]), Math.max(4, L * s - 14), 16]
        : [X(ag.xs[hat.no]), (Y(ag.ys[k]) + Y(ag.ys[k + 1])) / 2, 16, Math.max(4, L * s - 14)];
      const aks = hat.yon === 'x' ? `${hat.aks}/${k + 1}–${k + 2}` : `${hat.aks}/${HARF[k]}–${HARF[k + 1]}`;
      const engelli = diger.has(key) && !var_.has(key);
      const islem = engelli ? 'bu açıklıkta başka perde var' : var_.has(key) ? `${ad} kaldır` : `${ad} ekle`;
      h += `<rect class="aciklik${var_.has(key) ? ' var' : ''}${engelli ? ' engelli' : ''}" data-bay="${key}" ${r(cx, cy, w, hh)}><title>${aks}: ${islem}</title></rect>`;
    });
  }
  svg.innerHTML = h;
}

// Plan vurgusu: kitapta seçilen satır (Girdiler satırlarının planda karşılığı yok)
function planSecim() {
  document.querySelectorAll('#plan .secili, #plan .aks-secili').forEach(x => x.classList.remove('secili', 'aks-secili'));
  const secili = yerlesimMod ? yerlesimEleman.value : K.secili;
  document.querySelectorAll(`#plan [data-ad="${secili}"]`).forEach(x => x.classList.add('secili'));
  if (yerlesimMod) for (const [alan, i] of Object.entries(yerlesimAkslari()))
    $(`#plan [data-aks="${alan}:${i}"]`)?.classList.add('aks-secili');
}

// Sayfa seç; başka adıma aitse adımı da değiştir (Girdiler adımı değiştirmez). Düzenlenen hücre yeniden çizimden önce kaydedilsin diye odak bırakılır.
// Destek varsa ve hareket azaltılmadıysa View Transitions ile (gecis.css); DOM güncellenince çözülen söz döner.
const azHareket = matchMedia('(prefers-reduced-motion: reduce)');
let gecis = null;
function sayfaSec(ad, sec = null) {
  if (sayfa.contains(document.activeElement)) document.activeElement.blur();
  const sf = SAYFALAR.find(s => s.ad === ad), sira = s => SAYFALAR.findIndex(x => x.ad === s), yeni = sf.adim ?? adim;
  const tur = ad === K.sayfaAd ? null : yeni === adim ? 'sekme' : 'adim', yon = sira(ad) > sira(K.sayfaAd) ? 'ileri' : 'geri';
  if (yeni !== adim) kirisMod = false; // kiriş kipi (Kiriş: ekle/kaldır, Döşeme: boşluk) adımlar arasında taşınmaz
  K.sayfaAd = ad; K.secili = sec; adim = yeni; // durum hemen; çizim geçiş içinde (bekleyen geçiş de son durumu çizer)
  const guncelle = () => { adimCiz(); ciz(); K.satiraKaydir(); };
  gecis?.skipTransition();
  if (!tur || !document.startViewTransition || azHareket.matches || document.documentElement.dataset.hareket === 'az') { guncelle(); return Promise.resolve(); }
  const h = document.documentElement.dataset;
  h.vt = tur; h.vtYon = yon;
  const vt = gecis = document.startViewTransition(guncelle);
  vt.ready.catch(() => {}); // atlanan geçiş (hızlı ardışık tıklama, gizli sekme) ready'yi reddeder; güncelleme yine çalışır
  vt.finished.finally(() => { if (gecis === vt) { gecis = null; delete h.vt; delete h.vtYon; } });
  return vt.updateCallbackDone;
}
const adimSec = a => sayfaSec(K.gorunur().find(s => s.adim === a)?.ad ?? 'doseme');

// Seçili kolon iki kesişim aksını, kiriş kendi eksenine dik yöndeki konumunu değiştirir.
function yerlesimAkslari() {
  const r = K.sonuc, ad = yerlesimEleman.value;
  if (!r) return {};
  const c = r.kolonlar.find(e => e.ad === ad) ?? r.ag.kolonlar.find(e => e.ad === ad && e.sil);
  if (c) return { ax: c.i, ay: c.j };
  const k = r.kirisler.find(e => e.ad === ad);
  if (!k) return {};
  const hat = r.ag.hatlar[k.hat];
  if (hat.ara) return {}; // ara kiriş aksa bağlı değil
  return hat.yon === 'x' ? { ay: hat.no } : { ax: hat.no };
}
function yerlesimHata(yazi = '', alan) { // alan: 'ax' | 'ay' (aks) ya da 'dx' | 'dy' (tek kolon)
  const el = $('#yerlesim-hata');
  el.hidden = !yazi; el.textContent = yazi;
  for (const [k, input] of [...Object.entries(kaydirma), ...Object.entries(kolonD)]) {
    if (k === alan) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
}
function yerlesimCiz() {
  const r = K.sonuc;
  yerlesimDugme.disabled = !r || !(r.kolonlar.length || r.kirisler.length);
  yerlesim.hidden = !yerlesimMod;
  if (!yerlesimMod) return;
  const grup = (ad, elemanlar) => elemanlar?.length ? `<optgroup label="${ad}">${elemanlar.map(e => `<option value="${e.ad}">${e.ad} · ${e.aks}</option>`).join('')}</optgroup>` : '';
  const secili = yerlesimEleman.value || K.secili;
  const silinen = grup('Kaldırılan kolonlar', r?.ag.kolonlar.filter(c => c.sil).map(c => ({ ad: c.ad, aks: `${c.aks} (kaldırıldı)` })));
  const secenekler = adim === 'kiris'
    ? grup('Kirişler', r?.kirisler) + grup('Kolonlar', r?.kolonlar) + silinen
    : grup('Kolonlar', r?.kolonlar) + silinen + grup('Kirişler', r?.kirisler);
  if (yerlesimEleman.innerHTML !== secenekler) {
    yerlesimEleman.innerHTML = secenekler;
    if ([...yerlesimEleman.options].some(o => o.value === secili)) yerlesimEleman.value = secili;
  }
  const akslar = Object.entries(yerlesimAkslari());
  const imza = JSON.stringify([yerlesimEleman.value, ...akslar.map(([alan, i]) => [alan, i, r.ag[alan]])]);
  if (yerlesimImza !== imza) {
    for (const input of Object.values(kaydirma)) input.value = '0';
    yerlesimHata();
    yerlesimImza = imza;
  }
  for (const [alan, input] of Object.entries(kaydirma)) {
    input.disabled = !akslar.some(([k]) => k === alan);
    input.closest('label').hidden = input.disabled;
  }
  $('#yerlesim-uygula').disabled = !akslar.length;
  const bilgi = akslar.map(([alan, i]) => {
    const [alt, ust] = aksKaymaSiniri(r.ag[alan], i), x = alan === 'ax';
    return `${x ? 'X' : 'Y'} (${x ? i + 1 : HARF[i]} aksı) ${mcm(alt)} … ${mcm(ust)} cm`;
  }).join(' · ');
  const yazi = bilgi ? `${bilgi}. Pozitif X sağa, pozitif Y yukarı.` : 'Yerleşimi düzenlemek için geçerli bir aks ağı gir.';
  const el = $('#yerlesim-bilgi');
  if (el.textContent !== yazi) el.textContent = yazi;
  tekKolonCiz();
}
// Yalnız seçili kolon: kaldır / geri al / kendi kiriş aksı boyunca kaydır (calisma.js kolonDuzenDegistir; denetim kolonduzen.js)
function tekKolonCiz() {
  const r = K.sonuc, ad = yerlesimEleman.value, c = r?.ag.kolonlar.find(x => x.ad === ad);
  const kolonMu = !!c && (c.sil || r.kolonlar.some(x => x.ad === ad));
  tek.hidden = !kolonMu;
  if (!kolonMu) return;
  const duzen = kolonDuzenOku(K.d.form.kolonDuzen).duzen, o = duzen[c.aks] ?? {}, kirissiz = r.tur === 'kirissiz';
  const imza = JSON.stringify([ad, o]);
  if (tekImza !== imza) { kolonD.dx.value = mcm(o.dx ?? 0); kolonD.dy.value = mcm(o.dy ?? 0); tekImza = imza; }
  for (const x of ['kolon-dx-alan', 'kolon-dy-alan', 'kolon-kaydir']) $('#' + x).hidden = !!o.sil;
  $('#kolon-sil').hidden = !!o.sil; $('#kolon-sil').disabled = kirissiz;
  $('#kolon-sil').title = kirissiz ? 'Kirişsiz döşemede kolon kaldırılamaz (TS 500 11.4.4: düzenli kolon ağı)' : '';
  $('#kolon-geri').hidden = !(o.sil || o.dx || o.dy);
  const sn = kolonKaymaSiniri(girdiOku(K.d), c.aks, duzen), ara = ([a, b]) => `${isaretliCm(a)} … ${isaretliCm(b)}`;
  const yazi = o.sil ? `${c.aks} kaldırıldı (bütün katlarda): kirişler ızgara olarak çözülüyor, komşu açıklıklar birleşti${c.i === 0 || c.j === 0 || c.i === r.ag.nx || c.j === r.ag.ny ? ', uçta konsol ya da kirişe oturan kiriş oluştu' : ''}.`
    : `${c.aks}: yalnız bir doğrultuda, X ${ara(sn.x)} cm ya da Y ${ara(sn.y)} cm (komşu kolonların arasında)` +
      (kirissiz ? `; kirişsizde en çok ±${mcm(sn.kirissiz)} cm (TS 500 11.4.4.2(d)), kaldırma yok.` : `. Dik kiriş kolona yönlendirilir: X kaydırmasında en çok ±${mcm(sn.yon.x)} cm, Y kaydırmasında ±${mcm(sn.yon.y)} cm (komşu dik açıklığın 1/10'u); daha fazlasında kolona birleşmez, öbür kirişe oturur.`);
  const el = $('#kolon-bilgi'); if (el.textContent !== yazi) el.textContent = yazi;
  // Uzun açıklık uyarısı: bu kolonun kaldırılmasıyla oluşan uzun birleşik açıklık ya da konsol (sonuçtan; bilgi, denetim değil)
  const uyari = o.sil && c.sil ? (r.duzen?.uzun ?? []).filter(u => u.sil.includes(c.aks)).map(u => uzunAciklikYazi(u, c.aks)).join('\n') : ''; // her kiriş ayrı satır
  const ue = $('#kolon-uyari'); ue.hidden = !uyari; if (ue.textContent !== uyari) ue.textContent = uyari;
}
const sayiOkuM = v => { const t = v.trim().replace(/[−–]/g, '-') || '0'; return /^[+-]?(?:\d+(?:[.,]\d)?|[.,]\d)$/.test(t) ? Number(t.replace(',', '.')) / 100 : NaN; }; // cm yazılır, m döner
async function kolonUygula(deger, odak) { // denetim eşzamanlı (girdiDenetle, ucuz); ileti hesap gelince
  K.bekleyeni();
  const c = K.sonuc?.ag.kolonlar.find(x => x.ad === yerlesimEleman.value); if (!c) return;
  const { hata } = kolonDuzenDegistir(K.d, c.aks, deger);
  if (hata) { yerlesimHata(hata, odak); if (odak) kolonD[odak].focus(); return; }
  yerlesimHata(); tekImza = ''; K.simdi(); await K.hazir();
  $('#kolon-bilgi').prepend(deger?.sil ? 'Kolon kaldırıldı ve hesap güncellendi. ' : deger ? 'Kolon kaydırıldı ve hesap güncellendi. ' : 'Kolon aks kesişimine geri alındı. ');
}
function kolonKaydir() {
  const dx = sayiOkuM(kolonD.dx.value), dy = sayiOkuM(kolonD.dy.value);
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) { const a = Number.isFinite(dx) ? 'dy' : 'dx'; yerlesimHata(`${a === 'dx' ? 'X' : 'Y'} kaydırmasını cm cinsinden, en çok bir ondalık basamakla gir (ör. 40).`, a); kolonD[a].focus(); return; }
  kolonUygula(dx || dy ? { ...(dx ? { dx } : {}), ...(dy ? { dy } : {}) } : null, dx ? 'dx' : 'dy');
}
$('#kolon-kaydir').addEventListener('click', kolonKaydir);
$('#kolon-sil').addEventListener('click', () => kolonUygula({ sil: true }));
$('#kolon-geri').addEventListener('click', () => kolonUygula(null));
function yerlesimKipi(on) {
  yerlesimMod = on;
  if (on) { perdeMod = false; kirisMod = false; yerlesimImza = ''; }
  adimCiz(); yerlesimCiz(); planCiz(); planSecim();
  (on ? yerlesimEleman : yerlesimDugme).focus({ preventScroll: true });
}
yerlesimDugme.addEventListener('click', () => yerlesimKipi(!yerlesimMod));
yerlesimEleman.addEventListener('change', () => { yerlesimCiz(); planSecim(); });
yerlesim.addEventListener('input', () => yerlesimHata());
yerlesim.addEventListener('submit', async e => {
  e.preventDefault();
  if (Object.values(kolonD).includes(document.activeElement)) return kolonKaydir(); // Enter tek kolon alanında: yalnız o kolon
  K.bekleyeni();
  const kaymalar = Object.fromEntries(Object.entries(yerlesimAkslari()).map(([alan, indeks]) =>
    [alan, { indeks, metin: kaydirma[alan].value }]));
  if (!Object.keys(kaymalar).length) return;
  const { degisen, hata, alan } = yerlesimKaydir(K.d, kaymalar);
  if (hata) { yerlesimHata(hata, alan); kaydirma[alan]?.focus(); return; }
  yerlesimHata();
  if (!degisen.size) return;
  formaYaz(degisen);
  yerlesimImza = ''; K.simdi(); await K.hazir(); // kaydırma alanları hemen 0'a döner (hesap sürerken ikinci kez uygulanmasın)
  $('#yerlesim-bilgi').prepend('Akslar kaydırıldı ve hesap güncellendi. ');
});

// Olaylar (sayfa hücreleri kitapta: calisma.js)
// Perde girdisi açıklık listesi olarak değişir; metin her zaman düzgün biçimde yeniden yazılır (A/1–2; 3/A–B)
const aciklikAd = ad => { const sonuc = K.sonuc, k = sonuc.kirisler.find(e => e.ad === ad), p = sonuc.perdeler.find(e => e.ad === ad);
  if (k) return sonuc.ag.hatlar[k.hat].ara ? [] : [{ yon: sonuc.ag.hatlar[k.hat].yon, no: sonuc.ag.hatlar[k.hat].no, k: k.k }];
  return p ? Array.from({ length: p.k1 - p.k0 + 1 }, (_, i) => ({ yon: p.yon, no: p.no, k: p.k0 + i })) : []; };
function perdeDegistir(liste_, alan = 'perdeler') {
  if (!liste_.length) return;
  const digerAlan = alan === 'subasman' ? 'perdeler' : 'subasman';
  const r = perdeOku(K.d.form[alan]);
  if (r.hata.length) { $('#durum-sol').textContent = 'Açıklık alanındaki yazım hatasını düzelt, sonra planda değiştir'; return; }
  const var_ = perdeAciklik(r.liste), secilen = new Set(liste_.map(aciklikAnahtar));
  const ks = new Set(var_.map(aciklikAnahtar)), hepsi = [...secilen].every(key => ks.has(key));
  if (!hepsi && acikliklar(digerAlan).some(a => secilen.has(aciklikAnahtar(a)))) {
    const mesaj = 'Aynı açıklığa taşıyıcı perde ve su basman perdesi eklenemez.';
    $('#perde-mod-ipucu').textContent = mesaj;
    $('#durum-sol').textContent = mesaj;
    return;
  }
  const yeni = hepsi ? var_.filter(a => !secilen.has(aciklikAnahtar(a))) : [...var_, ...liste_], yazi = perdeYaz(perdeBirlestir(yeni));
  const den = girdiDenetle(girdiOku({ ...K.d, form: { ...K.d.form, [alan]: yazi } })), hata = den[alan] ?? den.kolonDuzen ?? den.kirisDuzen;
  if (hata && !girdiDenetle(girdiOku(K.d))[alan]) { // yeni bir hata doğuruyorsa uygulama: plan boşalmasın
    $('#perde-mod-ipucu').textContent = hata; $('#durum-sol').textContent = hata; return;
  }
  girdiYaz(K.d, alan, yazi, true);
  formaYaz([alan]); K.simdi(); adimCiz();
  if (alan === 'subasman' && !hepsi) K.hazir().then(() => { // eklenen perde yeni sonuçta
    const ek = K.sonuc?.subasmanlar.find(x => secilen.has(aciklikAnahtar(x)));
    if (ek) sayfaSec('subasman', ek.ad);
  });
}
const perdeKipi = on => { perdeMod = on; if (on) { yerlesimMod = false; kirisMod = false; } adimCiz(); yerlesimCiz(); planCiz(); K.secimCiz(); };
const kirisKipi = on => { kirisMod = on; if (on) { perdeMod = false; yerlesimMod = false; } adimCiz(); yerlesimCiz(); planCiz(); K.secimCiz(); };
$('#kiris-duzen-dugme').addEventListener('click', () => kirisKipi(!kirisMod));
// ── Kiriş ekle/kaldır kipi (kiriş düzeni, calisma.js kirisDuzenDegistir; denetim kirisduzen.js). Ara kiriş konumu 5 cm'ye yuvarlanır,
// göz kenarından en az 10 cm içeride.
let planOlcek = null, kdSurukle = null;
const planNokta = e => { const svg = $('#plan'), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()), o = planOlcek;
  return { x: (p.x - o.ox) / o.s, y: o.Hh - (p.y - o.oy) / o.s, cx: e.clientX, cy: e.clientY }; };
async function kirisUygula(f, mesaj, tasi = null) {
  K.bekleyeni();
  const kat = K.sonuc?.aktifKat ?? null, yalniz = !!kat && $('#kd-kat').checked; // katlıda planda görünen kat; kutu: yalnız o kata önekli
  const { hata, degisen } = kirisDuzenDegistir(K.d, f, tasi, { kat, yalniz }), ip = $('#perde-mod-ipucu');
  if (hata) { ip.textContent = hata; $('#durum-sol').textContent = hata; planCiz(); return; }
  if (!degisen.size) { planCiz(); return; }
  K.simdi(); await K.hazir(); ip.textContent = `${mesaj}${yalniz ? ` (yalnız ${kat}. kat)` : ''} · Esc bitir`;
}
// Sürüklenen ara kirişin yeri: { yon, no, k, t } (t göz içinde, 5 cm'ye yuvarlanmış); gözü çok darsa null
function araYeri(yon, no, k, t) {
  const { xs, ys } = K.sonuc.ag, P = yon === 'y' ? xs : ys, w = P[no + 1] - P[no];
  return w < 0.2 + 1e-9 ? null : { yon, no, k, t: Math.min(w - 0.1, Math.max(0.1, Math.round(t * 20) / 20)) };
}
function kirisBas(e) {
  const r = K.sonuc; if (!r || e.button > 0) return;
  const sil = e.target.closest('[data-kd-sil]');
  if (sil) { e.preventDefault(); return kirisUygula(z => { delete z.sil[sil.dataset.kdSil]; }, `${sil.dataset.kdSil} kirişi geri kondu`); }
  const bos = e.target.closest('[data-kd-bos]');
  if (bos) { e.preventDefault(); const a = bos.dataset.kdBos, mer = bos.hasAttribute('data-mer');
    return kirisUygula(z => { if (mer) delete z.bos[a]; else z.bos[a] = 'merdiven'; }, `${a} ${mer ? 'döşemesi geri kondu' : 'merdiven oldu'}`); }
  const n = planNokta(e), el = e.target.closest('.kiris[data-ad]');
  e.preventDefault();
  if (adim === 'doseme') return bosAc(n); // Döşeme sayfasında kip yalnız boşluk
  if (el) {
    const k = r.kirisler.find(x => x.ad === el.dataset.ad), hat = r.ag.hatlar[k.hat];
    if (hat.ara) { kdSurukle = { tur: 'tasi', ad: hat.kirisler[0].aks, o: hat.ara, bas: n }; return; }
    const ler = []; for (let i = k.k; i <= (k.k1 ?? k.k); i++) ler.push(hat.kirisler[i].aks);
    return kirisUygula(z => { for (const a of ler) z.sil[a] = true; }, `${ler.join(', ')} kirişi kaldırıldı`);
  }
  const { xs, ys } = r.ag, ara = (P, v) => P.findIndex((p, q) => q < P.length - 1 && v >= p && v <= P[q + 1]), i = ara(xs, n.x), j = ara(ys, n.y);
  if (i >= 0 && j >= 0) kdSurukle = { tur: 'ciz', i, j, bas: n };
}
function bosAc(p) { // tıklanan döşeme boşluk olur
  const ds = K.sonuc.dosemeler.find(x => p.x >= x.x0 && p.x <= x.x0 + x.lx && p.y >= x.y0 && p.y <= x.y0 + x.ly);
  return ds && kirisUygula(z => { z.bos[ds.aks] = true; }, `${ds.aks} döşemesi boşluk oldu`);
}
function kirisSonuc(d, e) { // sürüklemenin vardığı ara kiriş (yoksa null: kısa hareket tıklama sayılır)
  const n = planNokta(e); if (Math.hypot(n.cx - d.bas.cx, n.cy - d.bas.cy) < 6) return null;
  if (d.tur === 'tasi') return araYeri(d.o.yon, d.o.no, d.o.k, d.o.t + (d.o.yon === 'y' ? n.x - d.bas.x : n.y - d.bas.y));
  return Math.abs(n.y - d.bas.y) > Math.abs(n.x - d.bas.x) ? araYeri('y', d.i, d.j, d.bas.x - K.sonuc.ag.xs[d.i]) : araYeri('x', d.j, d.i, d.bas.y - K.sonuc.ag.ys[d.j]);
}
addEventListener('pointermove', e => {
  if (!kdSurukle) return;
  const svg = $('#plan'), o = kirisSonuc(kdSurukle, e), { xs, ys } = K.sonuc.ag, { ox, oy, s, Hh } = planOlcek;
  let l = svg.querySelector('.kd-onizleme'); if (!l) { l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('class', 'kd-onizleme'); svg.append(l); }
  l.toggleAttribute('hidden', !o); if (!o) return;
  const X = x => ox + x * s, Y = y => oy + (Hh - y) * s, c = (o.yon === 'y' ? xs : ys)[o.no] + o.t;
  const [x1, y1, x2, y2] = o.yon === 'y' ? [X(c), Y(ys[o.k]), X(c), Y(ys[o.k + 1])] : [X(xs[o.k]), Y(c), X(xs[o.k + 1]), Y(c)];
  Object.entries({ x1, y1, x2, y2 }).forEach(([a, v]) => l.setAttribute(a, v.toFixed(1)));
  $('#perde-mod-ipucu').textContent = `${araAd(o)} · bırak: ${kdSurukle.tur === 'tasi' ? 'taşı' : 'ekle'}`;
});
addEventListener('pointerup', e => {
  const d = kdSurukle; if (!d) return; kdSurukle = null;
  const o = kirisSonuc(d, e); $('#plan .kd-onizleme')?.remove();
  if (d.tur === 'tasi' && !o) return kirisUygula(z => { delete z.ara[d.ad]; }, `${d.ad} ara kirişi kaldırıldı`);
  if (!o) return bosAc(d.bas); // gözde kısa tıklama
  const a = araAd(o);
  if (d.tur === 'tasi') return a === d.ad ? planCiz() : kirisUygula(z => { delete z.ara[d.ad]; z.ara[a] = o; }, `${d.ad} → ${a} taşındı`, [d.ad, a]);
  kirisUygula(z => { z.ara[a] = o; }, `${a} ara kirişi eklendi`);
});
addEventListener('pointercancel', () => { kdSurukle = null; $('#plan .kd-onizleme')?.remove(); });
const subasmanKipi = on => { subasmanMod = on; adimCiz(); planCiz(); K.secimCiz(); };
$('#perde-dugme').addEventListener('click', () => perdeKipi(!perdeMod));
$('#subasman-dugme').addEventListener('click', () => subasmanKipi(!subasmanMod));
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (yerlesimMod) yerlesimKipi(false);
  else if (perdeMod) perdeKipi(false);
  else if (subasmanMod) subasmanKipi(false);
  else if (kirisMod) { kdSurukle = null; kirisKipi(false); }
});
const adimListe = $('.adimlar'), sekmeListe = $('.sekmeler-alt');
adimListe.addEventListener('click', e => { const b = e.target.closest('[data-adim]'); if (b) adimSec(b.dataset.adim); });
sekmeOk(adimListe, '[data-adim]', b => b.dataset.adim, adimSec, () => adim);
sekmeListe.addEventListener('click', async e => {
  const b = e.target.closest('[data-sayfa]'); if (!b) return;
  const odak = sekmeListe.contains(document.activeElement);
  await sayfaSec(b.dataset.sayfa);
  if (odak) sekmeListe.querySelector('[aria-selected="true"]')?.focus(); // sekmeler yeniden çizildi, odak body'ye düşmesin
});
sekmeOk(sekmeListe, '[data-sayfa]', b => b.dataset.sayfa, sayfaSec, () => K.sayfaAd);
// Seçim pointerdown'da: bir kolon hücresinin change olayı yeniden çizmeden önce tıklanan eleman seçilmiş olur.
$('#plan').addEventListener('pointerdown', e => {
  if (kirisMod) return kirisBas(e);
  const bay = e.target.closest('[data-bay]');
  if (bay) { e.preventDefault(); const [yon, no, k] = bay.dataset.bay.split(':'); return perdeDegistir([{ yon, no: +no, k: +k }], subasmanMod ? 'subasman' : 'perdeler'); }
  const el = e.target.closest('[data-ad]'); if (!el) return;
  const ad = el.dataset.ad;
  if (yerlesimMod) {
    if (el.matches('.kolon, .kiris, .kolon-sil')) {
      e.preventDefault();
      yerlesimEleman.value = ad;
      yerlesimCiz(); planSecim();
      Object.values(kaydirma).find(input => !input.disabled)?.focus({ preventScroll: true });
    }
    return;
  }
  if ((e.altKey || e.shiftKey) && K.sonuc && /^[KP]\d/.test(ad)) { e.preventDefault(); return perdeDegistir(aciklikAd(ad)); } // kiriş → perde, perde → kaldır
  const sf = /^SB\d/.test(ad) ? 'subasman' : ad === 'Radye' || /^RP\d/.test(ad) ? 'radye' : ONEK[ad[0]];
  if (!sf) return;
  if (sf !== K.sayfaAd) return sayfaSec(sf, ad);
  K.secili = ad; K.secimCiz(); K.satiraKaydir();
});
// Geçiş sürerken plan ve sayfa (adlı bölgeler) vurulamaz, tıklama kaba düşer: geçişi bitir, olayı alttaki öğeye yeniden gönder.
// Geçiş başlarken (ilk kare çizilene dek) her tıklama <html>'e düşer; ardından gelen click de aynı öğeye taşınır.
let yonlu = null;
document.addEventListener('pointerdown', e => {
  if (!e.isTrusted) return;
  yonlu = null;
  if (!gecis || !['.kap', '.plan-alan'].some(s => e.target.contains($(s)))) return;
  gecis.skipTransition();
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (!el || el === e.target) return;
  e.stopImmediatePropagation(); e.preventDefault(); // kabın odak varsayılanı çalışmasın
  el.dispatchEvent(new PointerEvent('pointerdown', e));
  el.closest('input, [tabindex]')?.focus({ preventScroll: true }); // tıklamanın odaklayacağı öğe
  yonlu = el;
}, true);
document.addEventListener('click', e => {
  const y = yonlu; yonlu = null;
  if (!y || !e.isTrusted) return;
  const el = y.isConnected ? y : document.elementFromPoint(e.clientX, e.clientY); // sekme düğmesi yeniden çizildiyse yenisi
  if (!el || el === e.target || !e.target.contains(el)) return;
  e.stopImmediatePropagation(); e.preventDefault();
  el.dispatchEvent(new PointerEvent('click', e));
}, true);
f.addEventListener('submit', e => e.preventDefault());
// Form → durum (Girdiler sayfası aynı durumu gösterir). Yazarken 150 ms gecikmeyle; change: aks/perde/tür temizliği, ek değişiklik varsa hemen.
// Kullanım seçilince q Çizelge 7 değeriyle dolar (elle değiştirilebilir); X aks sayısı kesinleşip değişirse kolona özel boyutlar silinir.
const alanAd = el => ISARET[el.name] ?? el.name, alanDeger = el => el.type === 'checkbox' ? el.checked : el.value;
f.addEventListener('input', e => { if (!e.target.name) return; formaYaz([...girdiYaz(K.d, alanAd(e.target), alanDeger(e.target), false)]); K.geciktir(); });
f.addEventListener('change', e => { if (!e.target.name) return; const ek = girdiYaz(K.d, alanAd(e.target), alanDeger(e.target), true); formaYaz([...ek]); if (ek.size) K.simdi(); });
// Başka sekmede (Tablo sayfası) aynı proje değişince
addEventListener('storage', e => { if (e.key === ANAHTAR) { K.d = durumYukle(undefined, false); formaYaz(); K.simdi(); } });

$('#yazdir').addEventListener('click', async () => { await K.hazir(); await b3Yukle().catch(() => null); baskiResmi(); print(); }); // hesap sürüyorsa önce sonuç; 3B resim için modül
// Excel'e aktar: düzenlenen hücre ve bekleyen hesap önce işlenir (işçideki hesap beklenir)
$('#excel').addEventListener('click', async () => { if (sayfa.contains(document.activeElement) || f.contains(document.activeElement)) document.activeElement.blur(); await K.hazir(); excelIndir(K.d, K.tumSonuc, { ad: projeAdi() }); });
addEventListener('beforeprint', () => {
  if (sayfa.contains(document.activeElement)) document.activeElement.blur(); // düzenlenen hücre çıktıya girsin
  K.kesinlestir(); planOlc(); // sonuç güncel değilse eşzamanlı hesap (tarayıcı menüsünden yazdırma); tema.js yazı boyutunu baskı için %100'e çekti: plan o genişlikle
  document.querySelectorAll('#plan .secili, #plan .aks-secili').forEach(x => x.classList.remove('secili', 'aks-secili')); // raporda seçim vurgusu olmasın (afterprint → planOlc geri koyar)
  $('#tarih').textContent = `${projeAdi()} · ${new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}`;
  $('#girdi-ozet').innerHTML = girdiOzet(K.d, K.sonuc);
  baslikYaz(true); // 3B açıkken de çıktıda 2B plan var
  baskiResmi(); // tarayıcı menüsünden yazdırmada 3B modülü yüklenmemişse resim yok (ponytail: Yazdır düğmesi yükler)
  $('#baski').innerHTML = K.sonuc ? K.gorunur().filter(s => !s.girdi).map((s, i) => `<section class="baski-sayfa"><h2>${i + 1}. ${s.baslik}${K.sonuc.aktifKat && s.adim !== 'temel' ? ` · ${K.sonuc.aktifKat}. kat` : ''}</h2>${tabloHtml(s, K.sonuc, K.d, true)}</section>`).join('') : '';
});

const planOlc = () => { planCiz(); K.secimCiz(); }; // plan ekrandaki genişliğe göre çizilir
addEventListener('afterprint', () => { planOlc(); baslikYaz(); });
new ResizeObserver(planOlc).observe($('.plan-alan'));
formaYaz();
hesapla();
adimSec('doseme');
