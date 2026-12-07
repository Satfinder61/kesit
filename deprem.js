// Deprem: eşdeğer deprem yükü yöntemi (TBDY 4.7) ve yarı 3B çözüm. Her aks hattı bir düzlem çerçeve (kolon, perde, kiriş);
// kat döşemeleri rijit diyafram (kat başına u_x, u_y, θ_z, kütle merkezi plan ortasında). Çerçeveler kat yer değiştirmelerine
// indirgenir (esneklik matrisi), diyaframla birleştirilir. Etkin rijitlik TBDY Tablo 4.2: kolon 0,7, kiriş 0,35, perde 0,5.
// Düşey yük (G, Q) kiriş ankastrelik momentleriyle aynı çerçevelerde, katlar ötelenmeden (yan yer değiştirme tutulu) çözülür.
// Birimler: m, kN, kNm; kesit ölçüleri mm.
// ponytail: kütle her katta plan ortasında ve düzgün; ek dışmerkezlik ±%5 (TBDY 4.5.10) burulma momentiyle; burulma düzensizliği
// büyütmesi (Denk. 4.27–4.28), ikinci mertebe (4.9.2) ve hareketli yük dama yüklemesi yok; kirişlerde kolon yüzü rijit bölgesi yok.
import { EC } from './sehim.js';
import { bantCholesky, bantCoz } from './mekanik.js';

// TBDY Tablo 3.1 bina önem katsayısı I ve Tablo 4.3 hareketli yük katılım katsayısı n, kullanım türüne göre (kurallar.js KULLANIM)
const KULLANIM_DEPREM = { konut: [1, 0.3], buro: [1, 0.3], catiArasi: [1, 0.3], dukkan: [1, 0.6], hastane: [1.5, 0.3], sinif: [1.5, 0.6],
  magaza: [1, 0.6], atolye: [1, 0.6], toplanma: [1.2, 0.6], kutuphane: [1, 0.8], koridor: [1, 0.6], tribun: [1.2, 0.6], garaj: [1, 0.6], depo: [1, 0.8] };
export const depremKullanim = k => { const [I, n] = KULLANIM_DEPREM[k] ?? [1, 0.3]; return { I, n }; };

// TBDY 2.3.4: yatay elastik tasarım spektrumu (T_L = 6 s)
export function spektrum(SDS, SD1, T) {
  const TA = 0.2 * SD1 / SDS, TB = SD1 / SDS;
  return T < TA ? (0.4 + 0.6 * T / TA) * SDS : T <= TB ? SDS : T <= 6 ? SD1 / T : SD1 * 6 / T ** 2;
}
// TBDY Denk. 4.1: deprem yükü azaltma katsayısı
export const azaltma = (R, D, I, T, TB) => T > TB ? R / I : D + (R / I - D) * T / TB;

// Timoshenko çubuk eğilme rijitliği (w, φ, w, φ); φ = dw/ds, saat tersi pozitif
const egilmeK = (EI, GA, L) => {
  const P = GA > 0 ? 12 * EI / (GA * L * L) : 0, a = EI / (L ** 3 * (1 + P)), b = 6 * L * a, c = (4 + P) * L * L * a, d = (2 - P) * L * L * a;
  return [[12 * a, b, -12 * a, b], [b, c, -b, d], [-12 * a, -b, 12 * a, -b], [b, d, -b, c]];
};
const carp = (K, x) => K.map(r => r.reduce((s, v, j) => s + v * x[j], 0));

// Yoğun Gauss eleme (kısmi pivot); A ve b bozulur
function coz(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; if (!f) continue; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; }
  return x;
}
const ters = A => A.map((_, j) => coz(A.map(r => r.slice()), A.map((_, i) => +(i === j))))
  .reduce((T, col, j) => { col.forEach((v, i) => { T[i][j] = v; }); return T; }, A.map(r => r.map(() => 0)));

// Düzlem çerçeve. dugumler: [{ s (m), dikey: { EI, GA, EA } | null, ad? }], kirisler: [{ i, j, ai, aj (rijit kol: esnek uç = s + a),
// EI, L, wG, wQ (kN/m) }], H: kat yükseklikleri (m). Serbest düğümün (dikey eleman yok) düşey yer değiştirmesi tutulu (dik kirişe oturur).
// EI, GA, EA, wG, wQ sayı ya da kat başına dizi olabilir (katlı hesap: kesitler katta değişir).
// Serbestlikler kat kat: [u_k, (v, φ) düğüm başına]; taban ankastre.
export function cerceve({ dugumler, kirisler, H }) {
  const N = H.length, idx = [], kat = [], at = (v, k) => Array.isArray(v) ? v[k] : v;
  let n = 0;
  for (let k = 0; k < N; k++) {
    const u = n++, d = dugumler.map(x => ({ v: x.dikey ? n++ : -1, f: n++ }));
    kat.push(u); idx.push(d);
  }
  const dof = (k, i, t) => k < 0 ? -1 : t === 'u' ? kat[k] : idx[k][i][t];
  const elemanlar = [];
  for (let k = 0; k < N; k++) {
    dugumler.forEach((x, i) => { if (!x.dikey) return;
      // kolon k: alt kat k − 1 (taban −1), üst kat k; eğilmede w = −u (dikey çubuğun sol normali)
      elemanlar.push({ tip: 'd', k, i, d: [dof(k - 1, i, 'u'), dof(k - 1, i, 'f'), dof(k, i, 'u'), dof(k, i, 'f')], sg: [-1, 1, -1, 1],
        K: egilmeK(at(x.dikey.EI, k), at(x.dikey.GA, k), H[k]), ea: at(x.dikey.EA, k) / H[k], v: [dof(k - 1, i, 'v'), dof(k, i, 'v')] });
    });
    for (const e of kirisler) {
      const T = [[1, e.ai, 0, 0], [0, 1, 0, 0], [0, 0, 1, e.aj], [0, 0, 0, 1]], K = egilmeK(at(e.EI, k), 0, e.L);
      const Kg = T[0].map((_, a) => T[0].map((_, b) => T.reduce((s, r, p) => s + r[a] * T.reduce((t, q, m) => t + K[p][m] * q[b], 0), 0)));
      const L = e.L, fef = w => [w * L / 2, w * L * L / 12, w * L / 2, -w * L * L / 12]; // aşağı yayılı yükün ankastrelik uç kuvvetleri
      elemanlar.push({ tip: 'k', k, e, T, K, Kg, d: [dof(k, e.i, 'v'), dof(k, e.i, 'f'), dof(k, e.j, 'v'), dof(k, e.j, 'f')], fG: fef(at(e.wG, k)), fQ: fef(at(e.wQ, k)) });
    }
  }
  let B = 0;
  for (const el of elemanlar) { const d = [...el.d, ...(el.v ?? [])].filter(x => x >= 0); B = Math.max(B, Math.max(...d) - Math.min(...d)); }
  const w = B + 1, A = new Float64Array(n * w);
  const ekle = (d, K) => d.forEach((p, a) => { if (p < 0) return; d.forEach((q, b) => { if (q >= 0 && q <= p) A[p * w + p - q] += K[a][b]; }); });
  for (const el of elemanlar) {
    if (el.tip === 'd') { ekle(el.d, el.K.map((r, a) => r.map((v, b) => el.sg[a] * el.sg[b] * v))); ekle(el.v, [[el.ea, -el.ea], [-el.ea, el.ea]]); }
    else ekle(el.d, el.Kg);
  }
  if (bantCholesky(A, n, B) >= 0) throw new Error('Çerçeve dayanaksız (deprem çözümü)');
  const cz = b => bantCoz(A, n, B, b);
  // Esneklik: kat u'suna birim kuvvet → bütün serbestlikler (Z), kat u'ları (F)
  const Z = kat.map(u => { const b = new Float64Array(n); b[u] = 1; return cz(b); });
  const F = Z.map(z => kat.map(u => z[u])), Kf = ters(F);
  // Düşey yük: eşdeğer düğüm yükü = −Tᵀ·fef; önce serbest çöz, sonra kat ötelenmesini geri al (x − Z·Kf·u)
  const tutulu = anahtar => {
    const b = new Float64Array(n);
    for (const el of elemanlar) if (el.tip === 'k') el.d.forEach((p, a) => { if (p >= 0) b[p] -= el.T.reduce((s, r, q) => s + r[a] * el[anahtar][q], 0); });
    const x = cz(b), u = kat.map(p => x[p]), f = Kf.map(r => r.reduce((s, v, j) => s + v * u[j], 0));
    Z.forEach((z, k) => { for (let p = 0; p < n; p++) x[p] -= z[p] * f[k]; });
    return x;
  };
  const yanal = u => { const f = Kf.map(r => r.reduce((s, v, j) => s + v * u[j], 0)), x = new Float64Array(n);
    Z.forEach((z, k) => { for (let p = 0; p < n; p++) x[p] += z[p] * f[k]; }); return x; };
  // Dikey eleman uç kuvvetleri: iç moment alt/üst (sarkma işareti: alt −M1, üst +M2), kesme (u yönünde), eksenel (basınç +)
  const dikeyKuvvet = (x, fefAnahtar = null) => elemanlar.filter(el => el.tip === 'd').map(el => {
    const g = p => p >= 0 ? x[p] : 0, d = el.d.map((p, a) => el.sg[a] * g(p)), f = carp(el.K, d);
    return { k: el.k, i: el.i, alt: -f[1], ust: f[3], V: f[0], N: el.ea * (g(el.v[0]) - g(el.v[1])) };
  });
  return { N, Kf, tutulu, yanal, dikeyKuvvet, kat };
}

// Bina modeli ve çözüm.
// p: { ag, kirisler (kiris.js: hat, x0, x1, b, h, gOrt, qOrt), kolonlar: [{ ad, i, j, x, y, b, h }] (tasarlanan ve perde düğümü),
//   perdeler (tam açıklık: yon, no, k0, k1, bw, lw, dugumler), H: kat yükseklikleri (mm), WG, WQ: kat başına ağırlık (kN, dizi),
//   fck, SDS, SD1, kullanim; katlı hesapta kolon b, h kat başına dizi, katKirisler kat başına kiriş listesi (geometri aynı, kesit/yük katta);
//   katDuzen: kiriş düzeni katta değişir (kat önekli kiriş düzeni): çerçeve kirişleri bütün katların kirişleri, o katta olmayan kiriş o katta
//   rijitliksiz ve yüksüz (EI ihmal edilir küçüklükte: kolonsuz uç düğümü tekil kalmasın) }
// Döner: { T, Vt, Ra, R, D, I, n, katlar: [...], kolon: Map(ad → [kat: { G, Q, E: [E1, E2] }]) } ya da SD1 = 0 iken E'siz.
export function depremCoz(p) {
  const { ag, fck } = p, E = EC[fck] * 1000, Gm = E / 2.4, N = p.H.length, H = p.H.map(h => h / 1000), mm = v => v / 1000, katta = (v, k) => Array.isArray(v) ? v[k] : v;
  const xc = ag.xs.at(-1) / 2, yc = ag.ys.at(-1) / 2, Lx = ag.xs.at(-1), Ly = ag.ys.at(-1);
  const yut = (ad, yon) => p.perdeler.some(w => w.yon === yon && w.dugumler.includes(ad));
  const cerceveler = ag.hatlar.map((hat, hi) => {
    if (hat.ara) return null; // ara kiriş kolona birleşmez: çerçeve değil
    const x = hat.yon === 'x', konum = x ? ag.ys[hat.no] : ag.xs[hat.no], P = x ? ag.xs : ag.ys, dugumler = [], bul = s => dugumler.findIndex(d => Math.abs(d.s - s) < 1e-6);
    for (const c of p.kolonlar) if ((x ? c.j : c.i) === hat.no && !yut(c.ad, hat.yon)) {
      const ol = k => { const b = katta(c.b, k), h = katta(c.h, k), [d, w] = x ? [b, h] : [h, b]; return { d: mm(d), w: mm(w) }; }; // d: çerçeve doğrultusundaki boyut
      const o = H.map((_, k) => ol(k));
      dugumler.push({ s: x ? c.x : c.y, ad: c.ad, dikey: { EI: o.map(({ d, w }) => 0.7 * E * w * d ** 3 / 12), GA: o.map(({ d, w }) => Gm * d * w * 5 / 6), EA: o.map(({ d, w }) => E * d * w) } });
    }
    const perdeler = p.perdeler.filter(w => w.yon === hat.yon && w.no === hat.no).map(w => {
      const s0 = P[w.k0], s1 = P[w.k1 + 1], A = mm(w.bw) * mm(w.lw);
      dugumler.push({ s: (s0 + s1) / 2, ad: w.ad, perde: true, dikey: { EI: 0.5 * E * mm(w.bw) * mm(w.lw) ** 3 / 12, GA: 0.5 * Gm * A * 5 / 6, EA: E * A } });
      return { s0, s1, i: dugumler.length - 1 };
    });
    const uc = s => { // kiriş ucu → düğüm ve rijit kol
      const w = perdeler.find(q => s >= q.s0 - 1e-6 && s <= q.s1 + 1e-6); if (w) return [w.i, s - dugumler[w.i].s];
      let i = bul(s); if (i < 0) { dugumler.push({ s, dikey: null }); i = dugumler.length - 1; } return [i, 0];
    };
    const ayni = (q, e) => q.hat === hi && Math.abs(q.x0 - e.x0) < 1e-6 && Math.abs(q.x1 - e.x1) < 1e-6, EIk = q => 0.35 * E * mm(q.b) * mm(q.h) ** 3 / 12;
    const kl = p.katDuzen ? p.katKirisler.flat().filter((e, n, l) => e.hat === hi && l.findIndex(q => ayni(q, e)) === n) : p.kirisler.filter(e => e.hat === hi);
    const kirisler = kl.map(e => { const [i, ai] = uc(e.x0), [j, aj] = uc(e.x1);
      const kt = H.map((_, k) => p.katKirisler?.[k]?.find(q => ayni(q, e)) ?? (p.katDuzen ? null : e));
      return { i, j, ai, aj, L: e.x1 - e.x0, EI: kt.map(q => q ? EIk(q) : 1e-9 * EIk(e)), wG: kt.map(q => q?.gOrt ?? 0), wQ: kt.map(q => q?.qOrt ?? 0), ad: e.ad }; }).filter(e => e.L > 1e-6);
    const c = cerceve({ dugumler, kirisler, H });
    return { yon: hat.yon, r: x ? -(konum - yc) : konum - xc, dugumler, c };
  }).filter(f => f?.dugumler.some(d => d.dikey));
  // Diyafram rijitliği (kat başına u_x, u_y, θ_z)
  const K = Array.from({ length: 3 * N }, () => new Array(3 * N).fill(0));
  for (const f of cerceveler) { const t = f.yon === 'x' ? 0 : 1;
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const k = f.c.Kf[a][b];
      K[3 * a + t][3 * b + t] += k; K[3 * a + t][3 * b + 2] += k * f.r; K[3 * a + 2][3 * b + t] += f.r * k; K[3 * a + 2][3 * b + 2] += f.r * f.r * k; } }
  const W = p.WG.map((g, k) => g + depremKullanim(p.kullanim).n * p.WQ[k]), Wt = W.reduce((a, b) => a + b, 0);
  const z = H.map((_, k) => H.slice(0, k + 1).reduce((a, b) => a + b, 0)), HN = z.at(-1), sWz = W.reduce((s, w, k) => s + w * z[k], 0);
  const dFN = 0.0075 * N; // ΔF_N / V_t (Denk. 4.19)
  const bicim = z.map((zk, k) => (1 - dFN) * W[k] * zk / sWz + (k === N - 1 ? dFN : 0)); // V_t = 1 için kat kuvvetleri (Denk. 4.18)
  const yuk = (t, e) => { const b = new Array(3 * N).fill(0); bicim.forEach((f, k) => { b[3 * k + t] = f; b[3 * k + 2] = f * e; }); return coz(K.map(r => r.slice()), b); };
  const durum = { x0: yuk(0, 0), y0: yuk(1, 0), 'x+': yuk(0, 0.05 * Ly), 'x-': yuk(0, -0.05 * Ly), 'y+': yuk(1, 0.05 * Lx), 'y-': yuk(1, -0.05 * Lx) };
  const { I, n } = depremKullanim(p.kullanim), perdeli = p.perdeler.length > 0, Ct = perdeli ? 0.07 : 0.1, TpA = Ct * HN ** 0.75;
  // Rayleigh (Denk. 4.26), ≤ 1,4·T_pA (4.7.3.4)
  const per = t => { const U = durum[t + '0'], d = bicim.map((_, k) => U[3 * k + (t === 'x' ? 0 : 1)]);
    const TR = 2 * Math.PI * Math.sqrt(W.reduce((s, w, k) => s + w / 9.81 * d[k] ** 2, 0) / bicim.reduce((s, f, k) => s + f * d[k], 0)); return { TR, T: Math.min(TR, 1.4 * TpA) }; };
  const T = { x: per('x'), y: per('y') };
  // Taban kesmesi: perdeli çerçevede çerçeve payı ≥ %40 ise R = 7, değilse 6 (TBDY Tablo 4.1, payın tabandaki kesmeyle yaklaşık); perdesiz R = 8
  const tabanPay = t => { let top = 0, kol = 0;
    for (const f of cerceveler) if (f.yon === t) { const u = durum[t + '0'], uf = bicim.map((_, k) => u[3 * k + (t === 'x' ? 0 : 1)] + f.r * u[3 * k + 2]);
      for (const k of f.c.dikeyKuvvet(f.c.yanal(uf))) if (k.k === 0) { top += k.V; if (!f.dugumler[k.i].perde) kol += k.V; } }
    return top ? kol / top : 1; };
  const pay = { x: tabanPay('x'), y: tabanPay('y') };
  const sistem = t => !perdeli ? { R: 8, D: 3 } : pay[t] >= 0.4 ? { R: 7, D: 2.5 } : { R: 6, D: 2.5 };
  const TB = p.SD1 / p.SDS, deprem = p.SD1 > 0 && p.SDS > 0;
  const yon = t => { const { R, D } = sistem(t), Tp = T[t].T, Sae = deprem ? spektrum(p.SDS, p.SD1, Tp) : 0, Ra = deprem ? azaltma(R, D, I, Tp, TB) : R / I;
    const Vt = deprem ? Math.max(Wt * Sae / Ra, 0.04 * Wt * I * p.SDS) : 0;
    return { R, D, Ra, Sae, Vt, TR: T[t].TR, T: Tp, pay: pay[t], enAz: deprem && Wt * Sae / Ra < 0.04 * Wt * I * p.SDS }; };
  const X = yon('x'), Y = yon('y');
  // Kat sonuçları: kuvvet, kesme, en büyük göreli öteleme (bütün çerçeveler, R/I ile; Denk. 4.33)
  const otele = (t, V, R) => bicim.map((_, k) => Math.max(...['+', '-'].flatMap(s => cerceveler.map(f => { const u = durum[t + s], i = f.yon === 'x' ? 0 : 1;
    const uf = j => j < 0 ? 0 : u[3 * j + i] + f.r * u[3 * j + 2]; return Math.abs(uf(k) - uf(k - 1)) * V * R / I / H[k]; }))));
  const katlar = bicim.map((b, k) => ({ kat: k + 1, ad: String(k + 1), W: W[k], z: z[k], Fx: b * X.Vt, Fy: b * Y.Vt,
    Vx: bicim.slice(k).reduce((a, c) => a + c, 0) * X.Vt, Vy: bicim.slice(k).reduce((a, c) => a + c, 0) * Y.Vt, gecti: true }));
  const ox = otele('x', X.Vt, X.R), oy = otele('y', Y.Vt, Y.R);
  katlar.forEach((k, i) => Object.assign(k, { dx: ox[i], dy: oy[i] }));
  // Kolon kuvvetleri: X çerçevesi x eğilmesi (derinlik b), Y çerçevesi y eğilmesi
  const kolon = new Map(p.kolonlar.map(c => [c.ad, Array.from({ length: N }, () => ({ G: { x: [0, 0], y: [0, 0] }, Q: { x: [0, 0], y: [0, 0] },
    e: { x: {}, y: {} } }))]));
  for (const f of cerceveler) {
    const ek = f.yon, at = (kv, fn) => { for (const k of kv) { const d = f.dugumler[k.i]; if (d.ad && kolon.has(d.ad)) fn(kolon.get(d.ad)[k.k], k); } };
    at(f.c.dikeyKuvvet(f.c.tutulu('fG')), (o, k) => { o.G[ek] = [k.alt, k.ust]; });
    at(f.c.dikeyKuvvet(f.c.tutulu('fQ')), (o, k) => { o.Q[ek] = [k.alt, k.ust]; });
    for (const t of ['x+', 'x-', 'y+', 'y-']) {
      const u = durum[t], i = f.yon === 'x' ? 0 : 1, V = t[0] === 'x' ? X.Vt : Y.Vt;
      const uf = bicim.map((_, k) => (u[3 * k + i] + f.r * u[3 * k + 2]) * V);
      at(f.c.dikeyKuvvet(f.c.yanal(uf)), (o, k) => { o.e[ek][t] = { M: Math.max(Math.abs(k.alt), Math.abs(k.ust)), N: k.N }; });
    }
  }
  // Doğrultu birleşimi (TBDY 4.4.2): E1 = X ± 0,3Y, E2 = 0,3X ± Y; ek dışmerkezlik ± zarfı; moment ve eksenel mutlak (güvenli yan)
  for (const katlarK of kolon.values()) for (const o of katlarK) {
    const zarf = (ek, t) => ['+', '-'].reduce((a, s) => { const v = o.e[ek][t + s]; return v ? { M: Math.max(a.M, v.M), N: Math.max(a.N, Math.abs(v.N)) } : a; }, { M: 0, N: 0 });
    const ex = { x: zarf('x', 'x'), y: zarf('y', 'x') }, ey = { x: zarf('x', 'y'), y: zarf('y', 'y') }; // ex.y: X depreminde y eğilmesi
    const NX = Math.max(...['+', '-'].map(s => Math.abs((o.e.x['x' + s]?.N ?? 0) + (o.e.y['x' + s]?.N ?? 0)))), NY = Math.max(...['+', '-'].map(s => Math.abs((o.e.x['y' + s]?.N ?? 0) + (o.e.y['y' + s]?.N ?? 0))));
    o.E = [{ ad: 'X', mx: ex.x.M + 0.3 * ey.x.M, my: ex.y.M + 0.3 * ey.y.M, N: NX + 0.3 * NY }, { ad: 'Y', mx: 0.3 * ex.x.M + ey.x.M, my: 0.3 * ex.y.M + ey.y.M, N: 0.3 * NX + NY }];
    delete o.e;
  }
  return { deprem, Wt, I, n, TpA, Ct, x: X, y: Y, katlar, kolon, perdeli };
}

// Kolonun tasarım istemleri (kat başına; her katta alt ve üst ucun büyüğü): 1,4G + 1,6Q; G + Q ± E; 0,9G ± E (TBDY 4.4.4; TS 500 6.3).
// kat: depremCoz kolon dizisi; G1, Q1: kat başına düşey yük (Q1 β ile azaltılmış), n kat. Döner [{ kat, ad, N, mx, my }].
export const kolonIstem = (kat, G1, Q1) => kat.flatMap((o, s) => katIstem(o, G1 * (kat.length - s), Q1 * (kat.length - s), s + 1));
// Tek katın istemleri; NG, NQ o kattaki birikmiş eksenel yükler (katlı hesap gerçek birikmiş yükü verir)
export function katIstem(o, NG, NQ, kat) {
  const m = (a, b, k) => Math.max(Math.abs(a * o.G[k][0] + b * o.Q[k][0]), Math.abs(a * o.G[k][1] + b * o.Q[k][1]));
  const l = [{ kat, ad: '1,4G + 1,6Q', N: 1.4 * NG + 1.6 * NQ, mx: m(1.4, 1.6, 'x'), my: m(1.4, 1.6, 'y') }];
  for (const E of o.E ?? []) for (const sg of [1, -1]) {
    if (!(E.mx || E.my || E.N)) continue;
    l.push({ kat, ad: `G + Q ${sg > 0 ? '+' : '−'} E${E.ad}`, N: NG + NQ + sg * E.N, mx: m(1, 1, 'x') + E.mx, my: m(1, 1, 'y') + E.my });
    l.push({ kat, ad: `0,9G ${sg > 0 ? '+' : '−'} E${E.ad}`, N: 0.9 * NG + sg * E.N, mx: m(0.9, 0, 'x') + E.mx, my: m(0.9, 0, 'y') + E.my });
  }
  return l;
}
