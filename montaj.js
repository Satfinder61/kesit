// Ana sayfa «Üç adımda ön boyut» figürü: örnek bina, üstündeki üç adımın sırasıyla kendini kurar.
// 01 aks ağı, ölçü zincirleri ve katlar; 02 hesap zincirinin sırasıyla döşeme, kiriş, kolon/perde, radye (her grup önce turuncu
// çizgiyle çizilir, ardından dolar, çizgi mürekkebe döner); 03 kâğıt çerçevesi ve A4 rapor anteti. Sayılar gerçek hesaptan
// (zincirHesap; girdiler index.html'deki örnek paftayla aynı), kutular bina.js'ten, çizim yardımcıları ve renkler bina3b.js'ten.
// index.html figür yakına gelince yükler. Bir kez oynar (T.son ≈ 11 sn) ve son hâlde durur; ekran dışındayken bekler, düğmeyle
// duraklatılır. Hareket azaltılmışsa (sistem ya da Görünüm paneli) doğrudan son hâl. WebGL yoksa kur() hata atar: sayfa resmi gösterir.
import * as THREE from './vendor/three.module.min.js';
import { zincirHesap } from './zincir.js';
import { binaModeli } from './bina.js';
import { bicim } from './bicim.js';
import { P, SIRA, kutuGeo, kenarlar, temaRengi, isik } from './bina3b.js';

const TUR = { plak: 'Kirişli plak', kirissiz: 'Kirişsiz', disli: 'Dişli', kaset: 'Kaset' }; // calisma.js TUR_AD ile aynı
// Zaman çizelgesi, ms. 01: 0–T.doseme, 02: T.doseme–T.rapor (grup başına 1,5 sn), 03: T.rapor–T.son
const T = { olcu: 800, kat: 1500, doseme: 2700, kiris: 4200, kolon: 5700, radye: 7200, rapor: 8900, antet: 9400, son: 11000 };
const AZ = [-1.02, -.72], EL = .56; // güneybatıdan eksenometrik bakış; baştan sona 17° döner, son açı 3B Bina ile aynı
const ara = (t, a, d) => Math.min(1, Math.max(0, (t - a) / d));
const cik = x => 1 - (1 - x) ** 4;                                      // dördüncü derece yavaşlayan
const yumusak = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;  // kübik gir-çık
const tr = (x, d = 2) => bicim(x, d);
const olc = x => (x * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 }); // sira.js plan ölçüsü: m → cm
const IKON = {
  evet: '<path d="M3.5 8.5l3 3 6-7"/>', hayir: '<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>',
  dur: '<path d="M5.5 3.5v9M10.5 3.5v9"/>', oyna: '<path d="M5 3.25v9.5L12.5 8z" stroke-linejoin="round"/>',
  bas: '<path d="M3.25 8a4.75 4.75 0 1 0 1.4-3.36"/><path d="M4.25 1.75V4.9h3.15"/>',
  marka: '<rect x="4" y="8" width="18" height="10"/><path d="M4 13h18M13 4v18" stroke-dasharray="3 2 1 2"/><path d="M4 21.5h18M3 20.5l2 2M21 20.5l2 2" stroke-width="1.2"/>',
};
function ikon(ad) {
  const t = document.createElement('template'), k = ad === 'marka' ? 26 : 16;
  t.innerHTML = `<svg viewBox="0 0 ${k} ${k}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">${IKON[ad]}</svg>`;
  return t.content.firstChild;
}
const el = (ad, sinif, ...ic) => { const e = document.createElement(ad); if (sinif) e.className = sinif; e.append(...ic); return e; };
// Yazı parçaları: 'söz' Hanken Grotesk, ['ölçü'] JetBrains Mono, { ikon }
const yaz = (hedef, l) => hedef.replaceChildren(...l.map(p => typeof p === 'string' ? p : Array.isArray(p) ? el('span', 'o', p[0]) : ikon(p.ikon)));
const duz = l => l.map(p => typeof p === 'string' ? p : Array.isArray(p) ? p[0] : '').join('').trim();

// Adım özetleri: sira.html'deki adım çubuğunun yazımı, gerçek sonuçtan
function ozetler(r, g, model) {
  const enBuyuk = l => l.reduce((m, e) => e.b * e.h > m.b * m.h ? e : m, l[0]);
  const c = v => tr(v / 10, 1); // ekranda cm (motor mm)
  const kesit = l => { const e = enBuyuk(l); return [l.every(x => x.b === e.b && x.h === e.h) ? '' : 'en çok ', [`${c(e.b)} × ${c(e.h)}`], ' cm']; };
  const H = model.z.slice(1).map((z, i) => Math.round((z - model.z[i]) * 1000)), nP = r.perdeler?.length ?? 0, kotu = model.uygunDegil.length;
  return {
    aks: [[g.ax.map(olc).join(' · ')], ' cm × ', [g.ay.map(olc).join(' · ')], ' cm'],
    kat: H.every(h => h === H[0]) ? [[String(H.length)], ' kat × ', [c(H[0])], ' cm'] : [[String(H.length)], ' kat, ', [H.map(c).join(' · ')], ' cm'],
    doseme: [`${TUR[r.tur] ?? 'Döşeme'} `, [`h = ${c(r.h)}`], ' cm'],
    kiris: r.kirisler.length ? [[String(r.kirisler.length)], ' kiriş · ', ...kesit(r.kirisler)] : ['kirişsiz döşeme: kiriş yok'],
    kolon: [[String(r.kolonlar.length)], ' kolon', ...(nP ? [', ', [String(nP)], ' perde'] : []), ' · ', ...kesit(r.kolonlar)],
    temel: ['Radye ', [`h = ${c(r.radye.h)}`], ' cm'],
    sonuc: kotu ? [{ ikon: 'hayir' }, [String(kotu)], ' eleman uygun değil'] : [{ ikon: 'evet' }, 'Bütün elemanlar uygun'],
    kisa: [ // antet hücreleri
      ['Döşeme', [[`h = ${c(r.h)}`], ' cm']], ['Kiriş', r.kirisler.length ? [[String(r.kirisler.length)], ' adet'] : ['yok']],
      [nP ? 'Kolon / perde' : 'Kolon', [[String(r.kolonlar.length)], ' adet', ...(nP ? [' + ', [String(nP)]] : [])]], ['Radye', [[`h = ${c(r.radye.h)}`], ' cm']],
    ],
    kotu, nP,
  };
}

// Önceden ayrılmış tamponlu çizgi parçaları (plan koordinatı [x, y, z] çiftleri); kesikli malzemede uzaklıklar parça başına
function cizgiKur(enCok, malzeme) {
  const g = new THREE.BufferGeometry(), konum = new Float32Array(enCok * 6), uz = new Float32Array(enCok * 2);
  g.setAttribute('position', new THREE.BufferAttribute(konum, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('lineDistance', new THREE.BufferAttribute(uz, 1).setUsage(THREE.DynamicDrawUsage));
  const l = new THREE.LineSegments(g, malzeme); l.frustumCulled = false;
  l.yaz = parcalar => {
    let i = 0;
    for (const [a, b] of parcalar.slice(0, enCok)) {
      konum.set([a[0], a[2], -a[1], b[0], b[2], -b[1]], i * 6);
      uz[i * 2] = 0; uz[i * 2 + 1] = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); i++;
    }
    g.setDrawRange(0, i * 2); g.attributes.position.needsUpdate = g.attributes.lineDistance.needsUpdate = true;
  };
  return l;
}

// Kutuların n doğrultusundaki (plan) izdüşüm aralığı: süpürme bu aralıkta ilerler
function aralik(kutular, n) {
  let lo = Infinity, hi = -Infinity;
  for (const k of kutular) for (const sa of [-1, 1]) for (const sb of [-1, 1]) for (const sh of [-1, 1]) {
    const x = k.c[0] + sa * k.a * k.u[0] - sb * k.b * k.u[1], y = k.c[1] + sa * k.a * k.u[1] + sb * k.b * k.u[0], z = k.c[2] + sh * k.h;
    const d = n[0] * x + n[1] * y + n[2] * z; lo = Math.min(lo, d); hi = Math.max(hi, d);
  }
  return [lo - .02, hi + .02];
}

export function kur(kap, g, { adim = () => {}, hata = () => {} } = {}) {
  const alan = kap.querySelector('.kurgu-alan');
  const cizici = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); // WebGL yoksa hata atar
  cizici.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.5 : 2));
  cizici.setClearColor(0x000000, 0); cizici.localClippingEnabled = true;
  const tuval = cizici.domElement; tuval.setAttribute('aria-hidden', 'true');
  tuval.addEventListener('webglcontextlost', () => { durdur(); dugme.remove(); hata(); });

  const r = zincirHesap(g), model = binaModeli(r, g), OZ = ozetler(r, g, model), ag = r.ag;
  const W = ag.xs.at(-1), L = ag.ys.at(-1), a = r.radye.a ?? 0, yD = -(a + .55), xB = -(a + .55), xD = W + a + .55, zUst = model.z.at(-1);
  const sag = [Math.cos(AZ[1]), Math.sin(AZ[1])]; // son bakışta ekranın sağı (plan): kat ölçüsünün yazı ve çentik doğrultusu
  const UZA = 1; // aks çizgisi balon tarafında 1 m daha uzar: balonlar ölçü yazılarının dışında kalsın, üst üste binmesin
  const akslar = model.aks.map(x => { const dx = x.q[0] - x.p[0], dy = x.q[1] - x.p[1], l = Math.hypot(dx, dy), u = [dx / l, dy / l];
    return { ...x, u, p: [x.p[0] - u[0] * UZA, x.p[1] - u[1] * UZA] }; });
  const GRUP = [ // tip → grup; n: süpürme doğrultusu (plan), görünen kısım n·p ≤ c
    { ad: 'Döşeme', tipler: ['doseme'], t: T.doseme, n: [Math.SQRT1_2, Math.SQRT1_2, 0], ozet: OZ.doseme },
    { ad: 'Kiriş', tipler: ['kiris'], t: T.kiris, n: [1, 0, 0], ozet: OZ.kiris },
    { ad: OZ.nP ? 'Kolon / perde' : 'Kolon', tipler: ['kolon', 'perde'], t: T.kolon, n: [0, 0, -1], ozet: OZ.kolon }, // yukarıdan aşağı: yük yolu
    { ad: 'Temel', tipler: ['radye', 'subasman'], t: T.radye, n: [0, 1, 0], ozet: OZ.temel },
  ];
  alan.setAttribute('aria-label', `Örnek bina, hesap sırasıyla kendini kurar. Aks ağı ${duz(OZ.aks)}, ${duz(OZ.kat)}. `
    + `Döşeme: ${duz(OZ.doseme)}. Kiriş: ${duz(OZ.kiris)}. Kolon: ${duz(OZ.kolon)}. Temel: ${duz(OZ.temel)}. Rapor: ${duz(OZ.sonuc)}.`);

  // ── Sahne
  const sahne = new THREE.Scene(); isik(sahne);
  let renk; // boya() doldurur
  const kesikli = new THREE.LineDashedMaterial({ dashSize: .6, gapSize: .25 });
  const aksCizgi = cizgiKur(model.aks.length, kesikli);
  const hayalet = cizgiKur(4 * model.katSayisi + 4, new THREE.LineDashedMaterial({ dashSize: .35, gapSize: .25, transparent: true, depthWrite: false }));
  const olcuCizgi = cizgiKur(64, new THREE.LineBasicMaterial({ transparent: true, opacity: .9 }));
  sahne.add(aksCizgi, hayalet, olcuCizgi);

  const gruplar = GRUP.map(G => {
    const els = model.elemanlar.filter(e => G.tipler.includes(e.tip));
    const duzD = new THREE.Plane(new THREE.Vector3(-G.n[0], -G.n[2], G.n[1]), 0), duzK = duzD.clone(); // dolgu ve çizgi kesme düzlemi
    const [lo, hi] = els.length ? aralik(els.flatMap(e => e.kutular), G.n) : [0, 1];
    const kova = new Map(); // bina3b SIRA ile polygonOffset: çaprazlanan kirişler ve kolon başları titreşmesin
    for (const e of els) { const k = e.tip === 'kiris' ? 'kiris' + e.yon : e.tip; if (!kova.has(k)) kova.set(k, []); kova.get(k).push(e); }
    const aglar = [...kova].map(([k, l]) => {
      const kutular = l.flatMap(e => e.kutular), tur = l.flatMap(e => e.kutular.map(() => e.gecti ? e.tip : 'kotu'));
      const geo = kutuGeo(kutular), rnk = new Float32Array(kutular.length * 72);
      geo.setAttribute('color', new THREE.BufferAttribute(rnk, 3));
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: SIRA[k] * 2, clippingPlanes: [duzD] }));
      m.boya = () => { tur.forEach((t, i) => { const c = renk[t]; for (let v = 0; v < 24; v++) rnk.set([c.r, c.g, c.b], i * 72 + v * 3); }); geo.attributes.color.needsUpdate = true; };
      sahne.add(m); return m;
    });
    const kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.Float32BufferAttribute(kenarlar(els.flatMap(e => e.kutular), []), 3));
    const kenar = new THREE.LineSegments(kg, new THREE.LineBasicMaterial({ transparent: true, opacity: .8, clippingPlanes: [duzK] }));
    sahne.add(kenar);
    return { ...G, aglar, kenar, duzD, duzK, lo, hi };
  });
  function boya() {
    renk = temaRengi();
    const cizgi = renk.zemin.clone().lerp(renk.yazi, .7); // aks ve ölçü: 01'in konusu, açık temada da seçilsin
    kesikli.color.copy(cizgi); olcuCizgi.material.color.copy(cizgi); hayalet.material.color.copy(renk.aks);
    for (const G of gruplar) for (const m of G.aglar) m.boya();
  }
  boya();

  // ── Kamera: eksenometrik (dik izdüşüm); ölçek dönüş boyunca sabit, bina etiketlerle birlikte sığar
  const kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400), s = model.sinir, mrk = P((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, (s.z0 + s.z1) / 2);
  const bakis = az => { kam.position.set(mrk.x + 150 * Math.cos(EL) * Math.sin(az), mrk.y + 150 * Math.sin(EL), mrk.z + 150 * Math.cos(EL) * Math.cos(az)); kam.lookAt(mrk); kam.updateMatrixWorld(); };
  const yari = [0, 0], v = new THREE.Vector3();
  for (let i = 0; i <= 8; i++) {
    bakis(AZ[0] + (AZ[1] - AZ[0]) * i / 8);
    for (const x of [s.x0 - .9 - UZA, s.x1 + .9]) for (const y of [s.y0 - .9 - UZA, s.y1 + .9]) for (const z of [s.z0, s.z1]) {
      v.copy(P(x, y, z)).applyMatrix4(kam.matrixWorldInverse); yari[0] = Math.max(yari[0], Math.abs(v.x)); yari[1] = Math.max(yari[1], Math.abs(v.y));
    }
  }
  const darMi = matchMedia('(max-width: 640px)'); // index.html'deki telefon düzeniyle aynı ölçüt (figür değil, ekran genişliği)
  let gen = 0, yuk = 0, oran = 1, oranSon = 1, cy = 0, kayEn = 0;
  function boyut() {
    gen = alan.clientWidth; yuk = alan.clientHeight; if (!gen || !yuk) return false;
    cizici.setSize(gen, yuk, false);
    const dar = darMi.matches, [ust, alt, yan] = dar ? [92, 14, 14] : [40, 28, 32]; // dar ekranda üstte not ve antet payı
    oran = Math.min((gen - 2 * yan) / (2 * yari[0]), (yuk - ust - alt) / (2 * yari[1])); cy = ust + (yuk - ust - alt) / 2;
    // 03'te bina, sağ alt köşedeki antete yer açacak kadar sola kayar; yer yetmezse küçülür (dar ekranda antet üstte, kayma yok)
    oranSon = dar ? oran : Math.min(oran, (gen - yan - antet.offsetWidth - 30) / (2 * yari[0]));
    kayEn = dar ? 0 : Math.max(0, yari[0] * oranSon + antet.offsetWidth + 30 - gen / 2);
    return true;
  }
  function pafta(k) { // k: 0 ortada, 1 antete yer açılmış
    const cx = gen / 2 - kayEn * k, o = oran + (oranSon - oran) * k;
    kam.left = -cx / o; kam.right = (gen - cx) / o; kam.top = cy / o; kam.bottom = -(yuk - cy) / o; kam.updateProjectionMatrix();
  }

  // ── Üst katman: aks balonları, ölçü yazıları, not, çerçeve, antet (hepsi aria-hidden; metin karşılığı alan'ın aria-label'ı)
  const katman = el('div', 'kurgu-katman'), etiketler = [];
  const etiket = (sinif, yazi, p, op, { olcek = false, sola = false } = {}) => { const e = el('span', sinif, yazi); katman.append(e); etiketler.push({ e, p, op, olcek, hiza: sola ? 'translate(0, -50%)' : 'translate(-50%, -50%)' }); };
  akslar.forEach((x, i) => etiket('kurgu-balon', x.yazi, P(x.p[0] - x.u[0] * .5, x.p[1] - x.u[1] * .5, 0), t => ara(t, i * 90 + 320, 240), { olcek: true }));
  ag.ax.forEach((d, i) => etiket('kurgu-olcu', olc(d), P((ag.xs[i] + ag.xs[i + 1]) / 2, yD - .45, 0), t => ara(t, T.olcu + 250 + i * 70, 240)));
  ag.ay.forEach((d, j) => etiket('kurgu-olcu', olc(d), P(xB - .45, (ag.ys[j] + ag.ys[j + 1]) / 2, 0), t => ara(t, T.olcu + 400 + j * 70, 240)));
  model.z.slice(1).forEach((z, k) => etiket('kurgu-olcu', olc(z - model.z[k]), P(xD + .3 * sag[0], yD + .3 * sag[1], (z + model.z[k]) / 2), t => ara(t, T.kat + 700 + k * 60, 240), { sola: true }));

  const evreNo = el('i'), evreAd = el('b'), d1 = el('p', 'kurgu-deger'), d2 = el('p', 'kurgu-deger'), bar = el('div', 'kurgu-bar', ...GRUP.map(() => el('i')));
  const not = el('div', 'kurgu-not', el('p', 'kurgu-evre', evreNo, evreAd), d1, d2, bar);
  const cerceve = el('div', 'kurgu-cerceve');
  const antetBas = el('div', 'kurgu-antet-bas', ikon('marka'), el('b', null, 'Döşemeden temele ön boyut raporu'), el('span', null, 'A4'));
  const antetAlt = el('p', 'kurgu-antet-alt'); yaz(antetAlt, [...OZ.aks, ' · ', ...OZ.kat]);
  const dl = el('dl', null, ...OZ.kisa.map(([ad, l]) => { const dd = el('dd'); yaz(dd, l); return el('div', null, el('dt', null, ad), dd); }));
  const sonuc = el('p', `kurgu-sonuc${OZ.kotu ? ' degil' : ''}`); yaz(sonuc, OZ.sonuc);
  const antet = el('div', 'kurgu-antet', antetBas, antetAlt, dl, sonuc);
  for (const e of [katman, not, cerceve, antet]) e.setAttribute('aria-hidden', 'true');
  alan.replaceChildren(tuval, katman, not, cerceve, antet);

  // ── Durum: her şey t'nin saf işlevi (duraklatma, hareket azaltma ve yeniden oynatma bununla kolay)
  const tikPlan = (x, y) => [[x - .16, y - .16, 0], [x + .16, y + .16, 0]];
  const tikDik = z => [[xD - .16 * sag[0], yD - .16 * sag[1], z - .16], [xD + .16 * sag[0], yD + .16 * sag[1], z + .16]];
  const evreBul = t => t < T.doseme ? 0 : t < T.rapor ? 1 : 2;
  let cizgiT = -1, hayaletT = -1, notAnahtar = '';
  function durum(t) {
    bakis(AZ[0] + (AZ[1] - AZ[0]) * yumusak(t / T.son)); pafta(yumusak(ara(t, T.rapor - 200, 800)));
    const tc = Math.min(t, T.kat + 900); // 01 çizgileri bu andan sonra değişmez
    if (tc !== cizgiT) {
      cizgiT = tc;
      aksCizgi.yaz(akslar.map((x, i) => [x, cik(ara(t, i * 90, 700))]).filter(([, e]) => e > 0)
        .map(([x, e]) => [[x.p[0], x.p[1], .004], [x.p[0] + (x.q[0] - x.p[0]) * e, x.p[1] + (x.q[1] - x.p[1]) * e, .004]]));
      const p = [], eX = cik(ara(t, T.olcu, 600)), eY = cik(ara(t, T.olcu + 150, 600)), eK = cik(ara(t, T.kat, 900));
      if (eX > 0) { p.push([[0, yD, 0], [W * eX, yD, 0]]); for (const x of ag.xs) if (x <= W * eX + 1e-6) p.push(tikPlan(x, yD)); }
      if (eY > 0) { p.push([[xB, 0, 0], [xB, L * eY, 0]]); for (const y of ag.ys) if (y <= L * eY + 1e-6) p.push(tikPlan(xB, y)); }
      if (eK > 0) { p.push([[xD, yD, 0], [xD, yD, zUst * eK]]); for (const z of model.z) p.push(tikDik(z * eK)); }
      olcuCizgi.yaz(p);
    }
    const th = Math.min(t, T.doseme + 900), hOp = ara(t, T.kat, 200) * (1 - ara(t, T.doseme, 900)); // kat hayaletleri: yükselir, döşemeyle söner
    hayalet.visible = hOp > 0; hayalet.material.opacity = .6 * hOp;
    if (th !== hayaletT && hOp > 0) {
      hayaletT = th;
      const eK = cik(ara(t, T.kat, 900)), p = [], K = [[0, 0], [W, 0], [W, L], [0, L]];
      for (const z0 of model.z.slice(1)) { const z = z0 * eK; for (let i = 0; i < 4; i++) p.push([[...K[i], z], [...K[(i + 1) % 4], z]]); }
      for (const k of K) p.push([[...k, 0], [...k, zUst * eK]]);
      hayalet.yaz(p);
    }
    for (const G of gruplar) { // 02: çizgi önde, dolgu 260 ms arkada; dolunca çizgi turuncudan mürekkebe
      const sK = yumusak(ara(t, G.t, 900)), sD = yumusak(ara(t, G.t + 260, 900));
      G.duzK.constant = G.lo + (G.hi - G.lo) * sK; G.duzD.constant = G.lo + (G.hi - G.lo) * sD;
      for (const m of G.aglar) m.visible = sD > 0;
      G.kenar.visible = sK > 0;
      G.kenar.material.color.copy(renk.secim).lerp(renk.kenar, cik(ara(t, G.t + 1160, 420)));
    }
    cerceve.style.opacity = ara(t, T.rapor, 320); // 03: kâğıt çerçevesi, sonra antet köşeye basılır
    const aA = ara(t, T.antet, 280);
    antet.style.opacity = aA; antet.style.transform = aA > 0 && aA < 1 ? `scale(${1.03 - .03 * cik(aA)})` : '';
    notYaz(t);
  }
  function notYaz(t) {
    const e = evreBul(t), gi = e === 1 ? gruplar.findLastIndex(G => t >= G.t) : -1;
    const v1 = e === 0 ? (t >= 300 ? 'aks' : '') : e === 1 ? 'grup' : 'sonuc', v2 = e === 0 && t >= T.kat + 300 ? 'kat' : '';
    const anahtar = `${e}|${gi}|${v1}|${v2}`; if (anahtar === notAnahtar) return;
    const yeni = !notAnahtar.startsWith(`${e}|${gi}|`); notAnahtar = anahtar;
    alan.dataset.evre = e;
    evreNo.textContent = `0${e + 1}`; evreAd.textContent = e === 0 ? 'Aks ağı' : e === 1 ? gruplar[gi].ad : 'Rapor';
    yaz(d1, v1 === 'aks' ? OZ.aks : v1 === 'grup' ? gruplar[gi].ozet : OZ.sonuc);
    d1.classList.toggle('sonuc', v1 === 'sonuc'); d1.classList.toggle('degil', v1 === 'sonuc' && OZ.kotu > 0);
    yaz(d2, v2 ? OZ.kat : []); d2.hidden = !v2;
    bar.hidden = e === 0;
    [...bar.children].forEach((b, i) => { b.dataset.d = e === 2 || i < gi ? 'bitti' : i === gi ? 'etkin' : 'bekler'; });
    if (yeni && !az() && t > 0) not.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  }
  function katmanCiz(t) {
    const balonlar = [];
    for (const l of etiketler) {
      const op = l.op(t);
      l.e.style.opacity = op; l.e.style.visibility = op > 0 ? 'visible' : 'hidden';
      l.acik = op > 0; if (!l.acik) continue;
      v.copy(l.p).project(kam); l.x = (v.x + 1) / 2 * gen; l.y = (1 - v.y) / 2 * yuk;
      if (l.olcek) { l.s = .7 + .3 * cik(op); balonlar.push(l); }
    }
    for (const l of etiketler) {
      if (!l.acik) continue;
      if (!l.olcek) for (let i = 0; i < 2; i++) for (const b of balonlar) itBalondan(l, b);
      l.e.style.transform = `translate(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px) ${l.hiza}${l.olcek ? ` scale(${l.s.toFixed(3)})` : ''}`;
    }
  }
  // Küçük çizimde yazılar metreye göre büyük kalır: ölçü yazısı bir balona değiyorsa ekranda balondan uzağa itilir (en az 3 px boşluk).
  function itBalondan(l, b) {
    if (!l.w) { l.w = l.e.offsetWidth; l.h = l.e.offsetHeight; }
    const yw = l.w / 2, yh = l.h / 2, cx = l.x + (l.hiza.startsWith('translate(0') ? yw : 0), cy = l.y, r = b.e.offsetWidth / 2 * b.s + 3;
    const d = Math.hypot(b.x - Math.min(Math.max(b.x, cx - yw), cx + yw), b.y - Math.min(Math.max(b.y, cy - yh), cy + yh)); // kutunun balona en yakın noktası
    if (d >= r) return;
    const ux = cx - b.x, uy = cy - b.y, n = Math.hypot(ux, uy) || 1;
    l.x += ux / n * (r - d); l.y += uy / n * (r - d);
  }

  // ── Oynatma: bir kez oynar ve durur; ekran dışındayken saat işlemez
  const azMi = matchMedia('(prefers-reduced-motion: reduce)');
  const az = () => azMi.matches || document.documentElement.dataset.hareket === 'az';
  let t = 0, oynuyor = true, gorunur = false, bitti = false, istek = 0, onceki = 0, sonAdim = null;
  function ciz() {
    if (!boyut()) return;
    durum(t); cizici.render(sahne, kam); katmanCiz(t);
    const n = bitti || t === 0 ? -1 : evreBul(t);
    if (n !== sonAdim) { sonAdim = n; adim(n); }
  }
  function kare(ms) {
    istek = 0;
    t = Math.min(T.son, t + (onceki ? Math.min(64, ms - onceki) : 16)); onceki = ms;
    if (t >= T.son) return bitir();
    ciz();
    if (oynuyor && gorunur) istek = requestAnimationFrame(kare);
  }
  function surdur() { if (!istek && oynuyor && gorunur && !bitti && !az()) { onceki = 0; istek = requestAnimationFrame(kare); } }
  function durdur() { cancelAnimationFrame(istek); istek = 0; }
  function bitir() { durdur(); t = T.son; bitti = true; dugmeYaz(); ciz(); }

  const dugme = el('button', 'kurgu-dugme'); dugme.type = 'button';
  function dugmeYaz() {
    const [i, y] = bitti ? ['bas', 'Yeniden oynat'] : oynuyor ? ['dur', 'Duraklat'] : ['oyna', 'Sürdür'];
    dugme.replaceChildren(ikon(i), y); dugme.hidden = az();
  }
  dugme.addEventListener('click', () => {
    if (az()) return;
    if (bitti) { bitti = false; t = 0; oynuyor = true; } else oynuyor = !oynuyor;
    dugmeYaz();
    if (oynuyor) surdur(); else durdur();
    ciz();
  });
  (kap.closest('figure')?.querySelector('figcaption') ?? kap).append(dugme);

  new ResizeObserver(ciz).observe(alan);
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) { gorunur = false; durdur(); }
    else if (e.intersectionRatio >= .35) { gorunur = true; surdur(); }
  }, { threshold: [0, .35] }).observe(alan);
  const ayar = () => { boya(); if (az() && !bitti) bitir(); dugmeYaz(); ciz(); surdur(); }; // tema.js her değişiklikte 'tema' yayar (hareketi azalt dahil)
  addEventListener('tema', ayar); azMi.addEventListener('change', ayar);
  if (az()) bitir(); else { dugmeYaz(); ciz(); }
}
