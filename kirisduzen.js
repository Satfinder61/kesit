// Kiriş düzeni: aks kirişini kaldırma, göz içine ara kiriş, döşeme boşluğu ve merdiven. Girdi g.kirisDuzen metni (Girdiler sayfası, cm):
// "B / 2–3 kaldırıldı; 2+150 / A–B; B+120 / 2–3".
//  · B / 2–3 kaldırıldı: B aksının 2–3 açıklığında kiriş yok; iki yanındaki döşemeler tek döşeme olur.
//  · 2+150 / A–B: 2 aksının 150 cm sağında, A–B gözünde Y doğrultusunda ara kiriş; B+120 / 2–3: B aksının 120 cm üstünde, 2–3 gözünde
//    X doğrultusunda. Ara kirişin iki ucu gözün kirişlerine oturur (kolonsuz kesişim, ızgara çözümü), döşemeyi ikiye böler.
//  · 1–2 / A–B boşluk: o döşeme yok (asansör, şaft boşluğu); yazı Döşeme sayfasındaki aks yazısı (bölünen döşemede 3–3+150 / A–B).
//  · 1–2 / A–B merdiven: döşeme yerine merdiven; döşeme tasarlanmaz, merdiven yükü kirişlere gelir (kiris.js dosemedenKenar).
//  · Kat öneki (katlı hesap): "2. kat: B / 2–3 kaldırıldı", "1–3. kat: 1–2 / A–B merdiven" yalnız o katlarda; öneksiz öğe bütün katlarda.
//    Katın düzeni = öneksiz öğeler + o katı kapsayan önekli öğeler; aynı açıklık ya da döşemede önekli öğe öneksizi ezer. Yalnız önekle:
//    "2. kat: B / 2–3 var" (kiriş o katta kalır), "2. kat: 2+150 / A–B kaldırıldı" (ara kiriş o katta yok), "2. kat: 1–2 / A–B döşeme".
//    Nesnede duzen.kat = { 2: { sil, ara, bos } } (kat başına, aralık açılmış; false: o katta yok). Yazımda ardışık katlar birleşir.
// ponytail: birleşen döşeme tek sıra ya da tek sütun göz (iç düğümde kirişsiz kolon kalmaz); ara kiriş tek gözde, bir gözde tek
// doğrultuda; dış aks kirişi kaldırılmaz (döşeme kenarı boşta kalır). Kolon düzeni bütün katlarda aynı (kolonduzen.js).
import { mcm } from './bicim.js';

const TOL = 1e-9, harf = j => String.fromCharCode(65 + j);
const KALDIR = 'kald[ıi]r[ıi]ld[ıi]|kald[ıi]r|sil|silindi|yok';
const AKS = '([A-Z]|\\d{1,2})', SIL = new RegExp(`^${AKS}\\s*/\\s*${AKS}\\s*–\\s*${AKS}\\s+(${KALDIR}|var)$`, 'i'),
  ARA = new RegExp(`^${AKS}\\s*\\+\\s*(\\d+(?:[.,]\\d)?)\\s*(?:cm)?\\s*/\\s*${AKS}\\s*–\\s*${AKS}(?:\\s+(${KALDIR}))?$`, 'i'),
  UC = `${AKS}(?:\\s*\\+\\s*(\\d+(?:[.,]\\d)?))?`, BOS = new RegExp(`^${UC}\\s*–\\s*${UC}\\s*/\\s*${UC}\\s*–\\s*${UC}\\s+(bo[şs]luk|merdiven|d[öo][şs]eme)$`, 'i'),
  KAT = /^(\d{1,2})(?:\s*–\s*(\d{1,2}))?\s*\.\s*kat\s*:\s*(.+)$/i;
const sayiMi = s => /^\d+$/.test(s), no = s => sayiMi(s) ? +s - 1 : s.toLocaleUpperCase('en').charCodeAt(0) - 65; // aks adı → sıra
const ad = (s, yon) => yon === 'sayi' ? String(s + 1) : harf(s);

// Açıklık yazısı → { yon (kirişin doğrultusu), no (hattın aks sırası), k (açıklık sırası) }; geçersizse null
export function aciklikOku(a) {
  const m = new RegExp(`^${AKS} / ${AKS}–${AKS}$`).exec(a); if (!m) return null;
  const [h, p, q] = [m[1], m[2], m[3]], x = !sayiMi(h);           // harfli hat X doğrultusunda (açıklıkları sayı)
  if (x === !sayiMi(p) || sayiMi(p) !== sayiMi(q) || no(q) !== no(p) + 1) return null;
  return { yon: x ? 'x' : 'y', no: no(h), k: no(p) };
}

// ── Metin ↔ nesne. Dönen duzen: { sil: { 'B / 2–3': true }, ara: { '2+150 / A–B': { yon, no, t (m), k } }, bos: { '1–2 / A–B': true | 'merdiven' },
// kat?: { 2: { sil, ara, bos } } } (kat yalnız önekli öğe varsa; değer false: o katta yok)
// Tek öğe → [tür, kanonik yazı, değer] ya da hata metni
function oge(s) {
  let m = SIL.exec(s);
  if (m) {
    const a = `${m[1].toLocaleUpperCase('en')} / ${m[2].toLocaleUpperCase('en')}–${m[3].toLocaleUpperCase('en')}`;
    return aciklikOku(a) ? ['sil', a, !/^var$/i.test(m[4])] : 'açıklığı aks adıyla ve ardışık yaz (B / 2–3 ya da 2 / A–B)';
  }
  m = BOS.exec(s);
  if (m) { // döşeme boşluğu: aks yazısı kanonik ("3+150"), varlığı denetimde (kirisDuzenHatalari)
    const u = (a, t) => `${a.toLocaleUpperCase('en')}${t ? `+${mcm(Number(t.replace(',', '.')) / 100)}` : ''}`;
    const [x0, x1, y0, y1] = [u(m[1], m[2]), u(m[3], m[4]), u(m[5], m[6]), u(m[7], m[8])];
    if (![m[1], m[3]].every(sayiMi) || [m[5], m[7]].some(sayiMi)) return 'döşemeyi Döşeme sayfasındaki gibi yaz (1–2 / A–B boşluk)';
    return ['bos', `${x0}–${x1} / ${y0}–${y1}`, /^m/i.test(m[9]) ? 'merdiven' : /^d/i.test(m[9]) ? false : true]; // bos değeri: true boşluk, 'merdiven'
  }
  m = ARA.exec(s);
  if (m) {
    const [b, p, q] = [m[1], m[3], m[4]].map(x => x.toLocaleUpperCase('en')), t = Number(m[2].replace(',', '.')) / 100;
    const yon = sayiMi(b) ? 'y' : 'x';                            // sayılı aksa paralel kiriş Y doğrultusunda
    if (sayiMi(p) !== (yon === 'x') || sayiMi(q) !== sayiMi(p) || no(q) !== no(p) + 1) return `gözü ${yon === 'y' ? 'harflerle (A–B)' : 'sayılarla (2–3)'} ve ardışık yaz`;
    if (!(t > 0)) return 'aksa uzaklık 0\'dan büyük olmalı';
    return ['ara', `${b}+${mcm(t)} / ${p}–${q}`, m[5] ? false : { yon, no: no(b), t, k: no(p) }];
  }
  return 'kirişi kaldırmak için "B / 2–3 kaldırıldı", ara kiriş için "2+150 / A–B" (2 aksının 150 cm sağında, A–B gözünde), döşeme boşluğu için "1–2 / A–B boşluk", merdiven için "1–2 / A–B merdiven" yaz; yalnız bazı katlarda: başa "2. kat:" ya da "1–3. kat:"';
}
const YOK_YAZ = { sil: 'B / 2–3 var', ara: '2+150 / A–B kaldırıldı', bos: '1–2 / A–B döşeme' };
export function kirisDuzenOku(metin) {
  if (metin && typeof metin === 'object') return { duzen: metin, hata: [] };
  const duzen = { sil: {}, ara: {}, bos: {} }, hata = [];
  for (const ham of String(metin ?? '').split(/[;\n]+/)) {
    let s = ham.trim().replace(/[‐-―−-]/g, '–').replace(/\s+/g, ' ');
    const yaz = `"${ham.trim().replace(/[<>&"]/g, '')}"`;
    if (!s) continue;
    const ko = KAT.exec(s), k0 = ko ? +ko[1] : 0, k1 = ko ? +(ko[2] ?? ko[1]) : 0;
    if (ko && !(k0 >= 1 && k1 >= k0)) { hata.push(`${yaz}: katı 1'den, aralığı küçükten büyüğe yaz (2. kat: ya da 1–3. kat:)`); continue; }
    if (ko) s = ko[3];
    const o = oge(s);
    if (typeof o === 'string') { hata.push(`${yaz}: ${o}`); continue; }
    const [t, a, v] = o;
    if (v === false && !ko) { hata.push(`${yaz}: bu yazım yalnız kat önekiyle olur (2. kat: ${YOK_YAZ[t]}), öneksiz öğeyi o katta ezer`); continue; }
    const hedef = ko ? Array.from({ length: k1 - k0 + 1 }, (_, i) => [k0 + i, (duzen.kat ??= {})[k0 + i] ??= { sil: {}, ara: {}, bos: {} }]) : [[0, duzen]];
    const cift = hedef.find(([, d]) => a in d[t]);
    if (cift) { hata.push(`${yaz}: ${a} ${ko ? `${cift[0]}. katta ` : ''}iki kez yazıldı`); continue; }
    for (const [, d] of hedef) d[t][a] = v;
  }
  return { duzen, hata };
}
// Ara kirişin kanonik yazısı ({ yon, no, t (m), k } → "2+150 / A–B")
export const araAd = o => o.yon === 'y' ? `${o.no + 1}+${mcm(o.t)} / ${harf(o.k)}–${harf(o.k + 1)}` : `${harf(o.no)}+${mcm(o.t)} / ${o.k + 1}–${o.k + 2}`;
const sirala = (a, b) => a.localeCompare(b, 'tr', { numeric: true });
const ogeler = d => [...Object.keys(d.sil ?? {}).sort(sirala).map(a => `${a} ${d.sil[a] === false ? 'var' : 'kaldırıldı'}`),
  ...Object.keys(d.ara ?? {}).sort(sirala).map(a => d.ara[a] === false ? `${a} kaldırıldı` : a),
  ...Object.keys(d.bos ?? {}).sort(sirala).map(a => `${a} ${d.bos[a] === 'merdiven' ? 'merdiven' : d.bos[a] === false ? 'döşeme' : 'boşluk'}`)];
// Kat listesi → "1–3, 5"
export const katlarYaz = ks => ks.reduce((l, k) => { const s = l.at(-1); if (s && s[1] === k - 1) s[1] = k; else l.push([k, k]); return l; }, [])
  .map(([a, b]) => a === b ? `${a}` : `${a}–${b}`).join(', ');
// Kanonik yazım: öneksiz öğeler, sonra önekli öğeler başladığı kat sırasıyla (ardışık katlarda aynı öğe tek önekle: "1–3. kat: …")
export const kirisDuzenYaz = d => {
  const l = ogeler(d), kat = d.kat ?? {}, yazildi = new Set();
  for (const k of Object.keys(kat).map(Number).sort((a, b) => a - b)) for (const t of ogeler(kat[k])) {
    if (yazildi.has(`${k}|${t}`)) continue;
    let m = k; while (kat[m + 1] && ogeler(kat[m + 1]).includes(t)) yazildi.add(`${++m}|${t}`);
    l.push(`${k === m ? k : `${k}–${m}`}. kat: ${t}`);
  }
  return l.join('; ');
};
const bosMu = d => !Object.keys(d?.sil ?? {}).length && !Object.keys(d?.ara ?? {}).length && !Object.keys(d?.bos ?? {}).length;
export const kirisDuzenBos = d => bosMu(d) && Object.values(d?.kat ?? {}).every(bosMu);
// Bir katın düzeni: öneksiz öğeler + o katın önekli öğeleri (önekli öneksizi ezer; false o katta yok). Kat öneki yoksa öneksiz nesneler.
export function katDuzen(d, k) {
  const o = d.kat?.[k]; if (!o) return { sil: d.sil ?? {}, ara: d.ara ?? {}, bos: d.bos ?? {} };
  const b = t => Object.fromEntries(Object.entries({ ...d[t], ...o[t] }).filter(([, v]) => v !== false));
  return { sil: b('sil'), ara: b('ara'), bos: b('bos') };
}
// Plandan düzenleme: katın gördüğü düzen once → sonra (once'nin kopyasında değişiklik). kat verilirse fark o kata önekli yazılır (öneksizle
// aynıysa önek düşer); verilmezse değişen öğeler öneksiz yazılır ve bütün katlardaki önekleri düşer (bütün katlarda aynı olur).
export function kirisDuzenFark(d, once, sonra, kat = null) {
  const kop = o => ({ sil: { ...o.sil }, ara: { ...o.ara }, bos: { ...o.bos } });
  const y = { ...kop(d), ...(d.kat || kat ? { kat: Object.fromEntries(Object.entries(d.kat ?? {}).map(([k, o]) => [k, kop(o)])) } : {}) };
  const ayni = (u, v) => (u && typeof u === 'object' ? true : u ?? false) === (v && typeof v === 'object' ? true : v ?? false);
  for (const t of ['sil', 'ara', 'bos']) for (const a of new Set([...Object.keys(once[t]), ...Object.keys(sonra[t])])) {
    if (once[t][a] === sonra[t][a]) continue;
    if (kat) { const o = y.kat[kat] ??= { sil: {}, ara: {}, bos: {} }; if (ayni(d[t][a], sonra[t][a])) delete o[t][a]; else o[t][a] = sonra[t][a] ?? false; }
    else { if (sonra[t][a] == null) delete y[t][a]; else y[t][a] = sonra[t][a]; for (const o of Object.values(y.kat ?? {})) delete o[t][a]; }
  }
  return y;
}

// Ara kirişin gözü: yon 'y' (2+150 / A–B) → göz (i = no, j = k); yon 'x' (B+120 / 2–3) → göz (i = k, j = no)
const goz = o => o.yon === 'y' ? [o.no, o.k] : [o.k, o.no];
// Aks sayısı değişince planda kalmayan girdiler düşer (ara kirişte göz genişliği denetimde); kat önekli öğeler de
const araO = (a, o) => o || Object.values(kirisDuzenOku(a).duzen.ara)[0]; // o katta yok (false) yazılan ara kirişin geometrisi yazısından
export function kirisDuzenKirp(d, nx, ny) {
  const tek = d => ({ sil: Object.fromEntries(Object.keys(d.sil ?? {}).filter(a => { const o = aciklikOku(a);
    return o && o.no <= (o.yon === 'x' ? ny : nx) && o.k < (o.yon === 'x' ? nx : ny); }).map(a => [a, d.sil[a]])),
  ara: Object.fromEntries(Object.entries(d.ara ?? {}).filter(([a, o]) => { const [i, j] = goz(araO(a, o)); return i < nx && j < ny; })),
  bos: { ...d.bos } }); // boşluk: bosKirp
  return { ...tek(d), ...(d.kat ? { kat: Object.fromEntries(Object.entries(d.kat).map(([k, o]) => [k, tek(o)])) } : {}) };
}
// Aks aralıkları ve kiriş düzeninden döşemeler (boşluk denetimi ve kırpması için)
function plDuzen(ax, ay, d) {
  const xs = [0], ys = [0]; ax.forEach(v => xs.push(xs.at(-1) + v)); ay.forEach(v => ys.push(ys.at(-1) + v));
  return panolar({ nx: ax.length, ny: ay.length, xs, ys }, Object.keys(d.sil ?? {}).map(aciklikOku).filter(Boolean), Object.values(d.ara ?? {}));
}
// Kiriş kaldırılınca ya da ara kiriş değişince artık olmayan döşemenin boşluğu düşer. Önekli katta: o katta olmayan döşemenin önekli
// boşluğu düşer, öneksiz boşluğu o katta "döşeme" (false) yazılır (birleşen döşemede yok)
export function bosKirp(d, ax, ay) {
  if (!Object.keys(d.bos ?? {}).length && !d.kat) return d;
  const var_ = sd => new Set(plDuzen(ax, ay, sd).map(p => p.aks)), v0 = Object.keys(d.bos ?? {}).length ? var_(d) : null;
  const bos = v0 ? Object.fromEntries(Object.keys(d.bos).filter(a => v0.has(a)).map(a => [a, d.bos[a]])) : d.bos;
  if (!d.kat) return { ...d, bos };
  return { ...d, bos, kat: Object.fromEntries(Object.entries(d.kat).map(([k, o]) => {
    const v = var_(katDuzen(d, k)), b = {};
    for (const [a, x] of Object.entries(o.bos ?? {})) if (x === false ? a in bos : v.has(a)) b[a] = x;
    for (const a of Object.keys(bos)) if (!v.has(a)) b[a] = false;
    return [k, { ...o, bos: b }];
  })) };
}

// Kaldırılan açıklıkların ayırdığı gözleri birleştir: göz sırası (j·nx + i) → kök
function birlesim(nx, ny, sil) {
  const ust = Array.from({ length: nx * ny }, (_, p) => p), kok = p => ust[p] === p ? p : (ust[p] = kok(ust[p])), id = (i, j) => j * nx + i;
  for (const { yon, no, k } of sil) { const [a, b] = yon === 'x' ? [id(k, no - 1), id(k, no)] : [id(no - 1, k), id(no, k)]; ust[kok(a)] = kok(b); }
  const grup = new Map();
  for (let p = 0; p < nx * ny; p++) { const r = kok(p); if (!grup.has(r)) grup.set(r, []); grup.get(r).push(p); }
  return [...grup.values()];
}

// ── Denetim (girdiDenetle). perdeBay: Set(`${yön}:${no}:${açıklık}`). Kat önekinde her katın düzeni ayrı denetlenir; hata
// bütün katlarda değilse başına katları yazılır.
export function kirisDuzenHatalari(g, d, o = {}) {
  if (Object.values(d.kat ?? {}).every(bosMu)) return tekHatalari(g, d, o);
  if (g.katYukseklikleri == null) return ['Kat kat farklı kiriş düzeni için kat yüksekliklerini gir (katlı hesap)'];
  const n = g.katSayisi, dis = Object.keys(d.kat).map(Number).filter(k => k > n);
  if (dis.length) return [`${katlarYaz(dis)}. kat: bina ${n} katlı (kat öneki 1–${n})`];
  const onb = new Map(), hk = new Map();
  for (let k = 1; k <= n; k++) {
    const kd = katDuzen(d, k), s = kirisDuzenYaz(kd);
    if (!onb.has(s)) onb.set(s, tekHatalari(g, kd, o));
    for (const e of onb.get(s)) hk.set(e, [...hk.get(e) ?? [], k]);
  }
  return [...hk].map(([e, ks]) => ks.length === n ? e : `${katlarYaz(ks)}. kat: ${e}`);
}
function tekHatalari(g, d, { perdeBay = new Set() } = {}) {
  const nx = g.ax.length, ny = g.ay.length, h = [];
  if (bosMu(d)) return h;
  if (g.dosemeTuru === 'kirissiz') return ['Kirişsiz döşemede kiriş düzeni yok: kiriş kaldırma, ara kiriş ve döşeme boşluğu kirişli döşemelerde'];
  const sil = [];
  for (const a of Object.keys(d.sil ?? {})) {
    const o = aciklikOku(a), n = o?.yon === 'x' ? ny : nx, m = o?.yon === 'x' ? nx : ny;
    if (!o || o.no > n || o.k >= m) { h.push(`${a}: planda böyle kiriş yok (X aksları 1–${nx + 1}, Y aksları A–${harf(ny)})`); continue; }
    if (o.no === 0 || o.no === n) { h.push(`${a}: dış aks kirişi kaldırılamaz, döşeme kenarı boşta kalır`); continue; }
    if (perdeBay.has(`${o.yon}:${o.no}:${o.k}`)) { h.push(`${a}: perdeli açıklık; önce perdeyi kaldır`); continue; }
    sil.push({ ...o, a });
  }
  const gozGrup = new Map();
  for (const l of birlesim(nx, ny, sil)) {
    if (l.length < 2) continue;
    const is = new Set(l.map(p => p % nx)), js = new Set(l.map(p => Math.floor(p / nx)));
    for (const p of l) gozGrup.set(p, true);
    if (is.size > 1 && js.size > 1) {
      const ait = sil.filter(o => l.includes(o.yon === 'x' ? o.no * nx + o.k : o.k * nx + o.no)).map(o => o.a);
      h.push(`${ait.join(', ')} birlikte kaldırılamaz: birleşen döşeme tek sıra ya da tek sütun göz olmalı (iç kolonda kiriş kalmaz)`);
    }
  }
  const gozYon = new Map();
  for (const [a, o] of Object.entries(d.ara ?? {})) {
    const [i, j] = goz(o);
    if (o.no > (o.yon === 'y' ? nx : ny) || i >= nx || j >= ny) { h.push(`${a}: planda böyle göz yok (X aksları 1–${nx + 1}, Y aksları A–${harf(ny)})`); continue; }
    const L = o.yon === 'y' ? g.ax[i] : g.ay[j];
    if (o.t >= L - TOL) { h.push(`${a}: aksa uzaklık göz genişliğinden (${mcm(L)} cm) küçük olmalı`); continue; }
    if (gozGrup.has(j * nx + i)) { h.push(`${a}: bu gözün kirişi kaldırıldı (döşemeler birleşti); ara kiriş birleşmemiş gözde olur`); continue; }
    const y = gozYon.get(j * nx + i);
    if (y && y !== o.yon) { h.push(`${a}: bu gözde öbür doğrultuda ara kiriş var; bir gözde ara kirişler tek doğrultuda olur`); continue; }
    gozYon.set(j * nx + i, o.yon);
  }
  if (Object.keys(d.bos ?? {}).length && !h.length) { // döşeme boşluğu: kaldırma ve ara kirişten sonra oluşan döşemelerden biri olmalı
    const pl = plDuzen(g.ax, g.ay, d), var_ = new Set(pl.map(p => p.aks));
    for (const a of Object.keys(d.bos)) if (!var_.has(a)) h.push(`${a}: planda böyle döşeme yok (Döşeme sayfasındaki aks yazısını kullan: ${pl.slice(0, 3).map(p => p.aks).join(', ')}…)`);
    if (!h.length && pl.every(p => d.bos[p.aks])) h.push('Bütün döşemeler boşluk ya da merdiven olamaz: en az bir döşeme kalmalı');
  }
  return h;
}

// ── Ağa uygula (kolonDuzenUygula'dan sonra): kaldırılan açıklıkta kr.sil; ara kirişler ag.hatlar sonuna hat olarak (hat.ara: { c0 sabit
// koordinat, s0–s1 boyunca, tasiyan: uçların oturduğu iki aks hattının sırası }); döşemeler birleşen/bölünen dikdörtgenler (x0, y0, lx, ly).
// ag.kirisDuzen: değişiklik varsa { sil, ara } (yazılar).
export function kirisDuzenUygula(ag, d = {}) {
  if (bosMu(d)) return ag; // kat önekli öğeler katDuzen ile (katli.js)
  const hatNo = (yon, n) => ag.hatlar.findIndex(t => t.yon === yon && t.no === n), sil = [];
  for (const a of Object.keys(d.sil ?? {})) { const o = aciklikOku(a); ag.hatlar[hatNo(o.yon, o.no)].kirisler[o.k].sil = true; sil.push(o); }
  let kn = ag.hatlar.reduce((t, h) => t + h.kirisler.length, 0);
  const ara = Object.entries(d.ara ?? {}).sort(([a], [b]) => sirala(a, b));
  for (const [a, o] of ara) {
    const y = o.yon === 'y', c0 = (y ? ag.xs : ag.ys)[o.no] + o.t, P = y ? ag.ys : ag.xs, s0 = P[o.k], s1 = P[o.k + 1], dik = y ? 'x' : 'y';
    ag.hatlar.push({ yon: o.yon, no: null, aks: a.split(' / ')[0], L: [s1 - s0], dis: false,
      ara: { ...o, c0, s0, s1, tasiyan: [hatNo(dik, o.k), hatNo(dik, o.k + 1)] }, kirisler: [{ ad: `K${++kn}`, L: s1 - s0, aks: a }] });
  }
  const pl = panolar(ag, sil, ara.map(([, o]) => o)), bos = d.bos ?? {};
  ag.bosluklar = pl.filter(p => bos[p.aks] === true);
  ag.merdivenler = kenarlar(pl.filter(p => bos[p.aks] === 'merdiven')).map((p, n) => ({ ...p, ad: `Mer${n + 1}`, merdiven: true }));
  ag.dosemeler = kenarlar(pl.filter(p => !bos[p.aks])).map((p, n) => ({ ...p, ad: `D${n + 1}` }));
  ag.kirisDuzen = { sil: Object.keys(d.sil ?? {}), ara: ara.map(([a]) => a), bos: ag.bosluklar.map(p => p.aks), mer: ag.merdivenler.map(p => p.aks) };
  return ag;
}
// Kenar sürekliliği: karşısında döşeme olan kenar sürekli (boşluğa ya da plan dışına bakan kenar süreksiz; kısmi komşuluk da sürekli sayılır)
function kenarlar(l) {
  const ort = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 1e-6, es = (a, b) => Math.abs(a - b) < 1e-6;
  return l.map(p => ({ ...p, kenar: {
    alt: l.some(q => es(q.y0 + q.ly, p.y0) && ort(p.x0, p.x0 + p.lx, q.x0, q.x0 + q.lx)), ust: l.some(q => es(q.y0, p.y0 + p.ly) && ort(p.x0, p.x0 + p.lx, q.x0, q.x0 + q.lx)),
    sol: l.some(q => es(q.x0 + q.lx, p.x0) && ort(p.y0, p.y0 + p.ly, q.y0, q.y0 + q.ly)), sag: l.some(q => es(q.x0, p.x0 + p.lx) && ort(p.y0, p.y0 + p.ly, q.y0, q.y0 + q.ly)) } }));
}

// Döşemeler: birleşen gözler bir dikdörtgen, ara kirişli göz şeritlere bölünür. Sıra (y0, x0); ad D1…; i, j: başladığı göz (kenar: kenarlar()).
function panolar(ag, sil, ara) {
  const { nx, ny, xs, ys } = ag, l = [];
  const yaz = (v, P, s) => { const u = P.findIndex(p => Math.abs(p - v) < 1e-6); if (u >= 0) return ad(u, s);
    const b = P.findLastIndex(p => p < v); return `${ad(b, s)}+${mcm(v - P[b])}`; };
  for (const g of birlesim(nx, ny, sil)) {
    const is = g.map(p => p % nx), js = g.map(p => Math.floor(p / nx)), i = Math.min(...is), j = Math.min(...js);
    const x0 = xs[i], y0 = ys[j], x1 = xs[Math.max(...is) + 1], y1 = ys[Math.max(...js) + 1];
    const kes = g.length > 1 ? [] : ara.filter(o => goz(o)[0] === i && goz(o)[1] === j), yy = kes[0]?.yon === 'y';
    const k = [...new Set(kes.map(o => (yy ? xs : ys)[o.no] + o.t))].sort((a, b) => a - b), sin = yy ? [x0, ...k, x1] : [y0, ...k, y1];
    for (let t = 0; t + 1 < sin.length; t++) {
      const [a0, a1, b0, b1] = kes.length && yy ? [sin[t], sin[t + 1], y0, y1] : kes.length ? [x0, x1, sin[t], sin[t + 1]] : [x0, x1, y0, y1];
      l.push({ i, j, x0: a0, y0: b0, lx: a1 - a0, ly: b1 - b0, aks: `${yaz(a0, xs, 'sayi')}–${yaz(a1, xs, 'sayi')} / ${yaz(b0, ys, 'harf')}–${yaz(b1, ys, 'harf')}` });
    }
  }
  return l.sort((p, q) => p.y0 - q.y0 || p.x0 - q.x0).map((d, n) => ({ ad: `D${n + 1}`, ...d }));
}
