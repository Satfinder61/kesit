// Kolon tasarımı: boyut, boyuna donatı, etriye. Birimler: mm, kN, kNm, MPa.
// Boyuna donatı TBDY 7.3.2 (%1 ≤ ρ ≤ %4, φ14/φ16); en küçük dışmerkezlik TS 500 6.3.10 (e ≥ 15 + 0,03h), narinlikte
// β ile büyütülür (TS 500 7.6.2); güçlü kolon TBDY 7.3.5 (ΣMr,kolon ≥ 1,2·ΣMr,kiriş); etriye TBDY 7.3.4 (sarılma Denk. 7.1,
// orta bölge 7.3.4.2) ve kesme güvenliği TBDY 7.3.7.
// ponytail: detay kuralları her zaman süneklik düzeyi yüksek (DTS 1–2) — DTS 3–4 için de güvenli yan.
import { kolonCubuk, kolonYuzMax, kolonYuzSigar, alan, CAP } from './donati.js';
import { EC } from './sehim.js';
import { bicim, aralik } from './bicim.js';

const ES = 2e5, ECU = 0.003, ORTU = 25;
const ETR = Math.max(...CAP.kolonEtriye), DP = ORTU + ETR + 8; // donatı ağırlık merkezi: örtü + en büyük etriye (φ12) + φ16/2
const tr = (x, d = 2) => bicim(x, d); // bicim.js: biçimleyici ve sonuç önbellekte

// N (kN, basınç +) altında moment kapasitesi (kNm). Kesit b (genişlik) × h (eğilme doğrultusu),
// iki yüzde simetrik AsYuz (yan yüz çubukları güvenli yanda ihmal), dp: donatı ağırlık merkezinin yüze uzaklığı.
export function kolonMr(b, h, AsYuz, dp, N, mz) {
  // ikiye bölme satır içi (ara nesne ve kapanış yok); aralık daha bölünemeyince (m = lo ya da hi) kalan adımlar sonucu değiştirmez
  const d = h - dp, k1 = mz.k1, fyd = mz.fyd, fc = 0.85 * mz.fcd * b, Nn = N * 1000;
  const s1 = c => Math.max(-fyd, Math.min(fyd, ES * ECU * (c - dp) / c)); // basınç donatısı (basınç +)
  const s2 = c => Math.max(-fyd, Math.min(fyd, ES * ECU * (d - c) / c));  // çekme donatısı (çekme +)
  const c0 = 50 * h;
  if (fc * Math.min(k1 * c0, h) + AsYuz * s1(c0) - AsYuz * s2(c0) < Nn) return 0; // eksenel kapasite aşıldı
  let lo = 1e-6, hi = c0;
  for (let k = 0; k < 80; k++) {
    const m = (lo + hi) / 2;
    if (m === lo || m === hi) break;
    const t1 = Math.max(-fyd, Math.min(fyd, ES * ECU * (m - dp) / m)), t2 = Math.max(-fyd, Math.min(fyd, ES * ECU * (d - m) / m));
    if (fc * Math.min(k1 * m, h) + AsYuz * t1 - AsYuz * t2 > Nn) hi = m; else lo = m;
  }
  const c = (lo + hi) / 2, a = Math.min(k1 * c, h), Cc = fc * a;
  return Math.max(0, (Cc * (h / 2 - a / 2) + AsYuz * s1(c) * (h / 2 - dp) + AsYuz * s2(c) * (d - h / 2)) / 1e6);
}
// Kiriş kesitinin taşıma gücü momenti (tek donatılı), kNm
export const kirisMr = (As, b, d, mz) => { const a = As * mz.fyd / (0.85 * mz.fcd * b); return As * mz.fyd * (d - a / 2) / 1e6; };
// Yüz başına çubuk (köşeler iki yüzde sayılır), simetrik yerleşim: [nb (b uzunluğundaki yüz), nh (h uzunluğundaki yüz)].
// n ≡ 2 (mod 4) ise artan iki çubuk uzun yüzlere (uzunB: b yüzleri uzun): 6 → 3/2, 8 → 3/3, 10 → 4/3, 12 → 4/4.
// mb, mh: yüze tek sırada sığan en çok çubuk (TS 500 9.5.2); eşit dağılım bir yüze sığmıyorsa fazlası öbür (uzun) yüze kaydırılır
// (yüz uzunluğuna orantılıya yakın); hiçbir dağılım sığmıyorsa null.
export const yuzlar = (n, uzunB, mb = Infinity, mh = Infinity) => {
  const t = 2 + Math.floor((n - 4) / 4), f = (n - 4) % 4 === 2 ? 1 : 0, S = n / 2 + 2; // S = nb + nh
  let [nb, nh] = uzunB ? [t + f, t] : [t, t + f];
  if (nb > mb) [nb, nh] = [mb, S - mb]; else if (nh > mh) [nb, nh] = [S - mh, mh];
  return nb >= 2 && nh >= 2 && nb <= mb && nh <= mh ? [nb, nh] : null;
};

// Boyuna donatı: %1'den başla; e_min ve güçlü kolon sağlanana dek çubuk ekle; %4'ü aşarsa yetmez.
// Çubuklar yüze tek sırada sığmalı (TS 500 9.5.2); sığmıyorsa { sigmaz, enAz } döner: daha çok çelik de sığmaz, kesit büyümeli
// (enAz: %1 bile sığmıyor — büyütmek de çözmez, çünkü çubuk sayısı D² ile, yer D ile artar).
// gucluX/gucluY: { Mr: ΣMr,kiriş (kNm), dugum: [[N_alt, N_üst], …] (kN, her düğüm) } ya da null (kiriş yok / muaf).
// Döner: { cubuk, rho, MrX, MrY, gX, gXi (belirleyen düğüm), ... } ya da null.
// bX, bY: narinlik moment büyütme çarpanı (TS 500 7.6.2.5; Denk. 7.26: M_d = β·M2, M2 ≥ N_d·e_min).
// istem (isteğe bağlı): çerçeve çözümünden [{ N, mx, my, … }] (kN, kNm; deprem.js kolonIstem): her biri eğik eğilmede
// β·M_x/M_rx + β·M_y/M_ry ≤ 1 (N altında; e_min bir doğrultuda) sağlanmalı. Döner ayrıca istemOran, istemEn (belirleyen istem).
// ponytail: doğrusal etkileşim (Bresler yük çizgisi α = 1) güvenli yan; kesin eğik eğilme yüzeyi daha az donatı verebilir.
// elle (Kolon sayfası, bütün katlarda; elleBoyuna): { n, phi } konan çubuklar; seçim yapılmaz, aynı koşullar bu çubuklarla denetlenir (elleDen;
// sığmasa da eşit dağılımla hesaplanır). Karede iki yerleşimden daha az koşul bozan alınır. major (Majör/Minör yazıldıysa): majör yüzlerdeki
// çubuk sayısı; yüz dağılımı (nb, nh) kolonYazim'deki gibi sabit, aynı koşullar o dağılımla. phim: minör yüzlerin köşesiz ara çubuklarının çapı
// (köşeler ve majör yüzler phi): A_s, ρ ve yüz alanları (AfX, AfY; M_r, güçlü kolon, eğik eğilme) çubuk başına, sığma yüzün en büyük çapıyla.
export function boyunaDonati(b, h, Nd, mz, gucluX, gucluY, bX = 1, bY = 1, istem = null, elle = null) {
  const Ac = b * h, dp = DP;
  const eX = 15 + 0.03 * b, eY = 15 + 0.03 * h;         // TS 500 6.3.10 (b: X doğrultusundaki boyut)
  let ilk = 0; // son aşılan istem önce denenir (çoğu aday aynı istemde kalır)
  const istemOran = (AfX, AfY, tam = false) => {
    if (!istem?.length) return { oran: 0, en: null };
    if (!Number.isFinite(bX) || !Number.isFinite(bY)) return { oran: Infinity, en: istem[0] };
    let en = { oran: 0, en: null };
    for (let t = 0; t < istem.length; t++) {
      const q = istem[(t + ilk) % istem.length], MrX = kolonMr(h, b, AfX, dp, q.N, mz), MrY = kolonMr(b, h, AfY, dp, q.N, mz);
      const emx = q.N > 0 ? q.N * eX / 1000 : 0, emy = q.N > 0 ? q.N * eY / 1000 : 0, mx = bX * q.mx, my = bY * q.my;
      const oran = Math.max((Math.max(mx, bX * emx)) / MrX + my / MrY, mx / MrX + Math.max(my, bY * emy) / MrY);
      if (!(oran <= en.oran)) en = { oran: Number.isNaN(oran) ? Infinity : oran, en: { ...q, MrX, MrY } };
      if (!tam && !(oran <= 1)) { ilk = (t + ilk) % istem.length; return en; }
    }
    return en;
  };
  // Güçlü kolon her düğümde: M_ra (alttaki kolon, N_alt) + M_rü (üstteki, N_üst); en küçüğü belirler (TBDY 7.3.5.1–2)
  const gEn = (gl, MrN) => (gl?.dugum ?? []).reduce((m, [Na, Nu], i) => { const a = MrN(Na), v = a + (Nu === Na ? a : MrN(Nu)); return v < m.v ? { v, i } : m; }, { v: Infinity, i: -1 }); // N_alt = N_üst: bir kez
  if (elle) {
    const { n, phi, major, phim = phi } = elle, A = alan(phi), dA = alan(phim) - A, kotu = r => r.elleDen.filter(x => !x.ok).length; // dA = 0: tek çap
    const As = n * A + (major ? (n - major) * dA : 0), rho = As / Ac, cubuk = { n, phi, As, ...(phim !== phi && { phim, major }) }, P = Math.max(phi, phim);
    const D = major && (b <= h ? [major / 2, (n - major) / 2 + 2] : [(n - major) / 2 + 2, major / 2]); // Majör/Minör: [nb, nh] verilen (b ≤ h: b yüzleri majör)
    const [pb, ph] = b <= h ? [phi, P] : [P, phi]; // toplam yazıldıysa tek çap; Majör/Minör: majör yüz phi, minör yüz 2 köşe phi + ara phim
    return (D ? [null] : b === h ? [true, false] : [b > h]).map(uzunB => {
      const yer = D ? ((b <= h ? D[0] <= kolonYuzMax(b, phi) && kolonYuzSigar(h, D[1], phi, phim) : kolonYuzSigar(b, D[0], phi, phim) && D[1] <= kolonYuzMax(h, phi)) ? D : null) : yuzlar(n, uzunB, kolonYuzMax(b, pb), kolonYuzMax(h, ph));
      const [nb, nh] = yer ?? D ?? yuzlar(n, uzunB), AfX = nh * A + (b <= h ? (nh - 2) * dA : 0), AfY = nb * A + (b > h ? (nb - 2) * dA : 0); // minör yüz: 2 köşe phi + ara phim
      const MrX = kolonMr(h, b, AfX, dp, Nd, mz), MrY = kolonMr(b, h, AfY, dp, Nd, mz), MdX = bX * Nd * eX / 1000, MdY = bY * Nd * eY / 1000;
      const gx = gEn(gucluX, N => kolonMr(h, b, AfX, dp, N, mz)), gy = gEn(gucluY, N => kolonMr(b, h, AfY, dp, N, mz)), io = istemOran(AfX, AfY, true);
      const gk = [[gucluX, gx.v, 'X'], [gucluY, gy.v, 'Y']].filter(([gl]) => gl?.dugum?.length);
      const elleDen = [ // madde: bozulunca sağlanmaz sayılan madde (ilk bulunan; katli.js'te Güçlü kolon ve e_min ayrı madde değil)
        { ad: 'ρ', yazi: `ρ = %${tr(rho * 100)} (%1 ≤ ρ ≤ %4)`, ok: rho >= 0.01 - 1e-9 && rho <= 0.04 + 1e-9, madde: ['Boyuna donatı'] },
        { ad: 'sığma', yazi: `${cubukYaz(cubuk)} yüzlere tek sırada ${yer ? `sığıyor (${nb}/${nh})` : 'sığmıyor'} (net aralık ≥ max(1,5φ; 4 cm))`, ok: !!yer, madde: ['Boyuna donatı'] },
        { ad: 'e_min', yazi: `M_r X ${tr(MrX, 0)} / Y ${tr(MrY, 0)} ${MrX >= MdX && MrY >= MdY ? '≥' : '<'} β·N_d·e_min ${tr(MdX, 0)} / ${tr(MdY, 0)} kNm`, ok: MrX >= MdX && MrY >= MdY, madde: ['En küçük dışmerkezlik', 'Boyuna donatı'] },
        ...gk.map(([gl, v, y]) => ({ ad: `güçlü kolon ${y}`, yazi: `güçlü kolon ${y}: M_ra + M_rü ${tr(v, 0)} ${v >= 1.2 * gl.Mr ? '≥' : '<'} 1,2·ΣM_r ${tr(1.2 * gl.Mr, 0)} kNm`, ok: v >= 1.2 * gl.Mr, madde: ['Güçlü kolon', 'Boyuna donatı'] })),
        ...(istem?.length ? [{ ad: 'eğik eğilme', yazi: `eğik eğilme β·M_x/M_rx + β·M_y/M_ry = ${tr(io.oran)} ${io.oran <= 1 + 1e-9 ? '≤' : '>'} 1`, ok: io.oran <= 1 + 1e-9, madde: ['Eğik eğilme', 'Boyuna donatı'] }] : []),
      ];
      return { cubuk, rho, MrX, MrY, MdX, MdY, gX: gx.v, gY: gy.v, gXi: gx.i, gYi: gy.i, AfX, AfY, nb, nh,
        istemOran: io.oran, istemEn: io.en?.MrX != null ? io.en : null, elleDen }; // burkulmada (β sonsuz) istem M_r'siz döner
    }).reduce((a, r) => kotu(r) < kotu(a) ? r : a);
  }
  let enIyi = null; // istem yetmezse: öbür koşulları sağlayan, istem oranı en küçük aday (istemYetmez; kesit dışarıda büyür)
  for (let As = 0.01 * Ac; As <= 0.04 * Ac + 1e-6; As += 0.0025 * Ac) {
    const adaylar = CAP.kolon.map(phi => kolonCubuk(As, { caplar: [phi] })).sort((x, y) => x.As - y.As); // en az çelik önce
    if (adaylar[0].As > 0.04 * Ac) return enIyi;
    const yer = (c, uzunB) => yuzlar(c.n, uzunB, kolonYuzMax(b, c.phi), kolonYuzMax(h, c.phi));
    const sigan = adaylar.filter(c => c.As <= 0.04 * Ac + 1e-6 && yer(c, b >= h));
    if (!sigan.length) return enIyi ?? { sigmaz: true, enAz: As <= 0.01 * Ac + 1e-6 };
    for (const cubuk of sigan.slice(0, 1)) for (const uzunB of b === h ? [true, false] : [b > h]) { // karede iki yerleşim de denenir
      // X doğrultusunda eğilme: kolonMr(h, b, …) genişlik h, derinlik b → çekme/basınç yüzleri h uzunluğunda (nh çubuk)
      const [nb, nh] = yer(cubuk, uzunB), AfX = nh * alan(cubuk.phi), AfY = nb * alan(cubuk.phi);
      const MrX = kolonMr(h, b, AfX, dp, Nd, mz), MrY = kolonMr(b, h, AfY, dp, Nd, mz);
      const MdX = bX * Nd * eX / 1000, MdY = bY * Nd * eY / 1000;
      const gx = gEn(gucluX, N => kolonMr(h, b, AfX, dp, N, mz)), gy = gEn(gucluY, N => kolonMr(b, h, AfY, dp, N, mz)), gX = gx.v, gY = gy.v;
      const ok = MrX >= MdX && MrY >= MdY && (!gucluX || gX >= 1.2 * gucluX.Mr) && (!gucluY || gY >= 1.2 * gucluY.Mr);
      const io = ok ? istemOran(AfX, AfY) : null, sonuc = () => ({ cubuk, rho: cubuk.As / Ac, MrX, MrY, MdX, MdY, gX, gY, gXi: gx.i, gYi: gy.i, AfX, AfY, nb, nh, istemOran: io.oran, istemEn: io.en });
      if (ok && io.oran <= 1) return sonuc();
      if (ok && !(io.oran >= (enIyi?.istemOran ?? Infinity))) { // erken çıkışın oranı alt sınır: tam tarama en büyüğü verir
        const t = istemOran(AfX, AfY, true); if (t.oran < (enIyi?.istemOran ?? Infinity)) { io.oran = t.oran; io.en = t.en; enIyi = { ...sonuc(), istemYetmez: true }; } }
    }
  }
  return enIyi;
}

// ideCAD yazımı. Majör: majör eksen eğilmesini karşılayan iki yüzdeki bütün çubuklar (kısa yüzler, karede b yüzleri; köşeler dahil),
// Minör: öbür iki yüzün köşesiz ara çubukları; Majör + Minör = toplam. Enine: φ / orta / sarılma / birleşim / ek bölgesi aralığı (cm).
// Ek bölgesi: boyuna bindirmesi kolon serbest boyunun orta üçte birinde, s ≤ b_min/3 ve 150 mm (TBDY 7.3.3.1), orta bölgeden seyrek değil.
// sB: birleşim aralığı (mm; elle verilen, yoksa birleşim hesabı, o da yoksa sarılma aralığı); et.sEk: elle ek bölgesi aralığı.
export const KOLON_YAZIM = 'Yazım (ideCAD gibi): Majör, majör eksen eğilmesini karşılayan iki yüzdeki bütün çubuklar (kısa yüzler, karede b yüzleri), köşeler dahil; ' +
  'Minör, öbür iki yüzün köşesiz ara çubukları; Majör + Minör = toplam. Etriye φ/orta/sarılma/birleşim/ek (cm): ek bölgesi, boyuna bindirmesinin yapıldığı ' +
  'kolon orta üçte biri, s ≤ b_min/3 ve 15 cm (TBDY 7.3.3.1).';
export function kolonYazim(b, h, bd, et, sB = et.sBir ?? et.sSar) {
  const [nM, nm] = b <= h ? [bd.nb, bd.nh] : [bd.nh, bd.nb], f = bd.cubuk.phi; // Minör ara çubukları kendi çapıyla (phim)
  const sEk = et.sEk ?? Math.floor(Math.min(Math.min(b, h) / 3, 150, et.sOrta) / 10) * 10;
  return { boyunaMajor: `${2 * nM}φ${f}`, boyunaMinor: nm > 2 ? `${2 * (nm - 2)}φ${bd.cubuk.phim ?? f}` : '—', etrEk: aralik(et.phi, sEk),
    enine: `φ${et.phi}/${[et.sOrta, et.sSar, sB, sEk].map(s => bicim(s / 10, 1)).join('/')}` };
}

// Etriye (TBDY 7.3.4). bmin, bmax: kesit kenarları; phiL: boyuna çap; Nd; ln: kolon serbest boyu (mm); nb, nh: yüz başına çubuk.
// Kollar boyuna çubuğu sarar (7.3.4 → 7.2.8): b boyunca kx kol ≤ nb, h boyunca ky kol ≤ nh. Hiçbir çapta sağlanmazsa en az çubuk
// isteyen çap döner, nGerek: kolları bağlamak için gereken toplam çubuk (ara çubuk eklenir).
// kes (isteğe bağlı) = { VeX, VeY, Nmin }: kapasite kesmesi (TBDY 7.3.7) için aralık sıklaştırılır (≥ 50 mm, 7.3.4.1(a)); X kesmesini
// h boyunca dizili ky kol, Y kesmesini kx kol taşır. V_c TS 500 Denk. 8.1, 8.4 (N = en üst katın N_d'si, güvenli yan); sarılma bölgesinde
// N_d ≤ 0,05·A_c·fck ise V_c = 0 (TBDY 7.3.7.6; deprem kesmesinin toplamın yarısını aştığı kapasite tasarımında kabul edildi).
// Seçim sırası: kollar çubuğa yeter ve kesme yeter > ara çubukla kesme yeter > kesme yetmez (kesme = false: kesit büyümeli).
// elle (Kolon sayfası): { boyuna | major, minor, etriye: { phi, sOrta, sSar, sBir?, sEk? } (mm) }. Elle etriyede çap ve aralıklar konan (kollar yine
// A_sh ve 25φw ile), kesme: konan aralıkla V_r ≥ V_e (aralık sınırları elleMadde'de); sBir, sEk dönüşe geçer (kolonYazim, birleşim);
// elle boyunada ara çubuk eklenemez: kollar çubuktan çoksa nGerek yerine kolEksik. Farklı çaplı Majör/Minör (phiL Majör çapı, phim elle'den):
// φw ≥ φl/3 büyük çapla, 6φl ve 12φl aralık sınırları küçük çapla (güvenli yan).
export function etriye(b, h, phiL, Nd, ln, mz, nb, nh, kes = null, elle = null) {
  const bmin = Math.min(b, h), bmax = Math.max(b, h), Ac = b * h, Ack = (b - 2 * ORTU) * (h - 2 * ORTU), E = elle?.etriye;
  const pm = elleBoyuna(elle)?.phim ?? phiL, lMax = Math.max(phiL, pm), lMin = Math.min(phiL, pm);
  const sarBoy = Math.max(ln / 6, 1.5 * bmax, 500);                                   // TBDY 7.3.4.1
  const katsayi = Nd * 1000 > 0.2 * Ac * mz.fck ? 1 : 2 / 3;                         // Denk. 7.1; Nd ≤ 0,2·Ac·fck ise 2/3
  const fywk = mz.fyk, fywd = mz.fyk / 1.15, dX = b - DP, dY = h - DP;
  const vc = (bw, d) => kes ? 0.8 * 0.65 * mz.fctd * bw * d * (1 + 0.07 * kes.Nmin * 1000 / Ac) / 1000 : 0; // TS 500 Denk. 8.1, 8.4
  const VcX = vc(h, dX), VcY = vc(b, dY), sifir = !!kes && kes.Nmin * 1000 <= 0.05 * Ac * mz.fck;   // TBDY 7.3.7.6
  let ek = null, kesmesiz = null;
  for (const phi of E ? [E.phi] : CAP.kolonEtriye) {
    if (phi < lMax / 3 && !E) continue;                                              // TS 500 7.4.1: φw ≥ φl/3
    const sSar0 = Math.max(50, Math.floor(Math.min(bmin / 3, 150, 6 * lMin) / 10) * 10), sA = E?.sSar ?? sSar0; // TBDY 7.3.4.1(a)
    const kol = dim => {
      const bk = dim - 2 * ORTU - phi;
      const Ash = katsayi * Math.max(0.30 * sA * bk * (Ac / Ack - 1) * mz.fck / fywk, 0.075 * sA * bk * mz.fck / fywk);
      return Math.max(2, Math.ceil(Ash / alan(phi) - 1e-9), Math.ceil(bk / (25 * phi)) + 1); // kol aralığı ≤ 25φw
    };
    const kx = kol(b), ky = kol(h);                                                  // b doğrultusundaki boyut için kol sayısı
    const sOrta0 = Math.floor(Math.min(bmin / 2, 200, 12 * lMin) / 10) * 10;         // TBDY 7.3.4.2; TS 500 7.4.1
    // V_w = (A_sw/s)·f_ywd·d (TS 500 Denk. 8.5) ≥ V_e − V_c → s ≤ A_sw·f_ywd·d/(V_e − V_c)
    const sK = (n, d, Ve, Vc) => Ve > Vc ? n * alan(phi) * fywd * d / ((Ve - Vc) * 1000) : Infinity;
    const Vr = (n, d, Vc, s) => Vc + n * alan(phi) * fywd * d / s / 1000;
    const sSar = E ? E.sSar : kes ? Math.floor(Math.min(sSar0, sK(ky, dX, kes.VeX, sifir ? 0 : VcX), sK(kx, dY, kes.VeY, sifir ? 0 : VcY)) / 10) * 10 : sSar0;
    const sOrta = E ? E.sOrta : kes ? Math.floor(Math.min(sOrta0, sK(ky, dX, kes.VeX, VcX), sK(kx, dY, kes.VeY, VcY)) / 10) * 10 : sOrta0;
    const r = { phi, sSar, sOrta, kx, ky, sarBoy, katsayi, nb: Math.max(nb, kx), nh: Math.max(nh, ky), kesme: sSar >= 50 && sOrta >= 50, ...(E?.sBir && { sBir: E.sBir }), ...(E?.sEk && { sEk: E.sEk }) };
    if (kes) {
      const [sS, sO] = [Math.max(sSar, 50), Math.max(sOrta, 50)];                   // yetmezse 50 mm ile verilen dayanım (dürüst kullanım)
      Object.assign(r, { VcX, VcY, sifir, VrSarX: Vr(ky, dX, sifir ? 0 : VcX, sS), VrSarY: Vr(kx, dY, sifir ? 0 : VcY, sS), VrOrtaX: Vr(ky, dX, VcX, sO), VrOrtaY: Vr(kx, dY, VcY, sO) });
    }
    if (E && kes) r.kesme = [[r.VrSarX, kes.VeX], [r.VrSarY, kes.VeY], [r.VrOrtaX, kes.VeX], [r.VrOrtaY, kes.VeY]].every(([v, ve]) => v >= ve - 1e-9); // konan aralıkla V_r ≥ V_e
    if (kx <= nb && ky <= nh) { if (r.kesme) return r; kesmesiz ??= r; continue; }   // her kol bir çubuğu sarar
    r.nGerek = 2 * (r.nb + r.nh) - 4;                                                // çiroz bağlanacak çubuk yok: büyük çap dene
    if (!ek || (r.kesme && !ek.kesme) || (r.kesme === ek.kesme && r.nGerek < ek.nGerek)) ek = r;
  }
  const son = ek?.kesme ? ek : kesmesiz ?? ek;
  if (elleBoyuna(elle) && son?.nGerek) { son.kolEksik = son.nGerek; delete son.nGerek; } // elle çubuklara ara çubuk eklenmez (Elle donatı maddesi)
  return son;
}

// Elle boyuna (Kolon sayfası): toplam { n, phi } ya da Majör/Minör dağılımı → { n, phi, major, phim } (boyunaDonati; phi Majör çapı, köşeler
// dahil; phim Minör çapı). Yazılmayan taraf en az: Majör yoksa yalnız 4 köşe (Minör çapında), Minör yoksa ara çubuk yok.
export const elleBoyuna = o => o?.boyuna ?? (o?.major || o?.minor ? { n: (o.major?.n ?? 4) + (o.minor?.n ?? 0), phi: (o.major ?? o.minor).phi, major: o.major?.n ?? 4, phim: (o.minor ?? o.major).phi } : null);
// Boyuna yazımı (toplam hücresi, madde): 12φ14; farklı çaplı Majör/Minör 8φ16 + 4φ14
export const cubukYaz = c => c.phim ? `${c.major}φ${c.phi} + ${c.n - c.major}φ${c.phim}` : `${c.n}φ${c.phi}`;
// Elle donatı maddesi (zincir.js, katli.js; sonla'dan önce): konan boyuna (bd.elleDen) ve etriyenin denetimleri tek maddede. Sağlanmasa da
// kesit bu yüzden büyütülmez (elle: true; büyütme kararları saymaz). Konan donatıyla hesaplanan maddeler de işaretlenir; bozulan denetim
// kendi maddesini de sağlanmaz yapar (ör. ρ < %1 → Boyuna donatı).
const BOYUNA_MADDE = ['Boyuna donatı', 'En küçük dışmerkezlik', 'Güçlü kolon', 'Eğik eğilme', 'Etriye'];
const ELLE_MADDE = { boyuna: BOYUNA_MADDE, major: BOYUNA_MADDE, minor: BOYUNA_MADDE, etriye: ['Etriye', 'Kolon kesmesi', 'Kolon kapasite kesmesi', 'Birleşim etriyesi'] };
// Kolon sayfası yazımı: hücre başına (boyuna, major, minor: 8φ16; etriye φ/orta/sarılma[/birleşim/ek] cm) ve bütün kayıt (madde, Excel)
export const kolonDonatiYaz = (k, o) => k === 'etriye' ? `φ${o.phi}/${[o.sOrta, o.sSar, o.sBir, o.sEk].filter(s => s != null).map(s => bicim(s / 10, 1)).join('/')}` : `${o.n}φ${o.phi}`;
export const kolonDonatiMetin = o => ['boyuna', 'major', 'minor', 'etriye'].filter(k => o[k]).map(k => ({ major: 'Majör ', minor: 'Minör ' }[k] ?? '') + kolonDonatiYaz(k, o[k])).join(' · ');
// Elle birleşim aralığı: birleşim hesabı varsa et.birlesim (zincir.js, katli.js: TBDY 7.5.2.3, sarılma etriyesinin %40/%60'ı aynı kollarla ve
// s ≤ 15/10 cm) sınırıyla, yoksa (kirişsiz) sarılma bölgesi kadar sık; ek bölgesi s ≤ min(b_min/3; 15 cm) (TBDY 7.3.3.1) ve orta bölgeden seyrek değil.
export function elleMadde(e, elle, bd, et) {
  const E = elle.etriye, p = bd?.cubuk.phi, pm = bd?.cubuk.phim ?? p, lMax = Math.max(p, pm), lMin = Math.min(p, pm), [fx, fn] = pm !== p ? ['φl,max', 'φl,min'] : ['φl', 'φl']; // farklı çap: güvenli yan
  const bmin = Math.min(e.b, e.h), sS = Math.min(bmin / 3, 150, 6 * lMin), sO = Math.min(bmin / 2, 200, 12 * lMin);
  const okF = E?.phi >= lMax / 3 - 1e-9, okS = E?.sSar <= sS + 1e-9, okO = E?.sOrta <= sO + 1e-9, le = ok => ok ? '≤' : '>';
  const sE = Math.min(bmin / 3, 150, E?.sOrta), okE = E?.sEk <= sE + 1e-9, B = et?.birlesim, sB = B?.s ?? E?.sSar, okB = E?.sBir <= sB + 1e-9;
  const den = [...(elleBoyuna(elle) ? bd?.elleDen ?? [] : []), ...(E && bd ? [ // konan etriye: aralıklar kesilmemiş sınırlarla (TBDY 7.3.4.1–2), kesme konan aralıkla (etriye)
    { ad: 'φw', yazi: `etriye φ${E.phi} ${okF ? '≥' : '<'} ${fx}/3 = ${tr(lMax / 3, 1)} mm`, ok: okF, madde: ['Etriye'] },
    { ad: 'sarılma aralığı', yazi: `sarılma s = ${tr(E.sSar / 10, 1)} ${le(okS)} min(b/3; 15 cm; 6${fn}) = ${tr(sS / 10, 1)} cm`, ok: okS, madde: ['Etriye'] },
    { ad: 'orta aralık', yazi: `orta s = ${tr(E.sOrta / 10, 1)} ${le(okO)} min(b/2; 20 cm; 12${fn}) = ${tr(sO / 10, 1)} cm`, ok: okO, madde: ['Etriye'] },
    ...(E.sBir ? [{ ad: 'birleşim aralığı', yazi: `birleşim s = ${tr(E.sBir / 10, 1)} ${le(okB)} ${B ? `min(${tr(B.sLim / 10, 1)} cm; sarılma s/${tr(B.oran, 1)})` : 'sarılma s (birleşim hesabı yok)'} = ${tr(sB / 10, 1)} cm`, ok: okB, madde: ['Birleşim etriyesi', 'Etriye'] }] : []),
    ...(E.sEk ? [{ ad: 'ek bölgesi aralığı', yazi: `ek bölgesi s = ${tr(E.sEk / 10, 1)} ${le(okE)} min(b/3; 15 cm; orta s) = ${tr(sE / 10, 1)} cm`, ok: okE, madde: ['Etriye'] }] : []),
    ...(et?.VrSarX != null ? [{ ad: 'kesme', yazi: `V_e ${le(et.kesme)} V_r (sarılma ve orta bölge, X ve Y)`, ok: et.kesme, madde: ['Kolon kesmesi', 'Kolon kapasite kesmesi'] }] : [])] : []),
    ...(bd && (et ? et.kolEksik || et.nGerek : E) ? [{ ad: 'kollar', ok: false, madde: ['Etriye'], yazi: et ? `etriye kolları ${et.kx}×${et.ky}, yüz çubukları ${bd.nb}/${bd.nh}: her kol bir çubuğu sarmalı`
      : 'etriye kolları çubuklara bağlanamıyor (ara çubukla %4 ya da yüze sığma aşılıyor)' }] : [])];
  for (const m of e.maddeler) if (Object.entries(ELLE_MADDE).some(([k, l]) => elle[k] && l.includes(m.ad))) m.elle = true;
  for (const x of den.filter(x => !x.ok)) { const m = x.madde.map(a => e.maddeler.find(m => m.ad === a)).find(Boolean); if (m) m.gecti = false; }
  const kotu = den.filter(x => !x.ok), yaz = kolonDonatiMetin(elle);
  e.maddeler.push({ ad: 'Elle donatı', deger: yaz, sinir: kotu.length ? kotu.map(x => x.yazi).join('; ') : `konan donatı koşulları sağlıyor: ${den.map(x => x.ad).join(', ')}`,
    gecti: !kotu.length, kaynak: 'TBDY 7.3.2–7.3.5, 7.3.7, 7.5.2.3; TS 500 7.4.1, 9.5.2', kullanim: kotu.length ? 1.01 : null, uyari: false, elle: true });
  e.elleDonati = elle;
  e.iz.push(`Elle donatı (Kolon sayfası, bütün katlarda): ${yaz}; otomatik seçimin yerine konan donatı denetlendi${kotu.length ? ', sağlanmıyor' : ''}. Yetmezse kesit bu yüzden büyütülmez; boşaltılınca otomatik.`);
}

// TBDY 7.3.7: kolon kapasite kesmesi V_e = (M_a + M_ü)/ℓn (Denk. 7.5), bir doğrultuda. bw: eğilmeye dik kenar, hd: eğilme
// doğrultusundaki kenar, Af: bir yüzdeki çubuk alanı, ln: serbest boy (mm), SMp: düğüme bu doğrultuda bağlanan kirişlerin
// ΣM_p = 1,4·ΣM_r (kNm; 7.3.7.2, Denk. 7.6), 0: kiriş yok. Kolon ucu M_p ≈ 1,4·M_r (7.3.7.3), N momenti en büyük yapan kat N_d'si
// (k/n·N_d, k = 1…n); zemin kat alt ucu temelde kolon kapasitesi (7.3.7.4). Düğümdeki uç kirişlerin verebileceği ΣM_p'yi aşamaz
// (denge); ΣM_p'nin alt/üst kolona dağıtımı (7.3.7.2) çözümleme ister → güvenli yanda tamamı bu kolona.
export function kolonVe(bw, hd, Af, Nd, n, ln, SMp, mz) {
  const Mp = N => 1.4 * kolonMr(bw, hd, Af, DP, N, mz), ust = SMp > 0 ? SMp : Infinity, MpZ = Mp(Nd);
  let M = MpZ + Math.min(MpZ, ust), kat = 1;
  if (MpZ < ust) for (let k = 1; k < n; k++) { const m = 2 * Math.min(Mp(Nd * k / n), ust); if (m > M) { M = m; kat = n - k + 1; } }
  return { Ve: M / (ln / 1000), M, MpZ, kat };
}

// TS 500 7.6 narinlik, yaklaşık yöntem (7.6.2), bir eğilme doğrultusu. bw: eğilmeye dik kenar, hd: eğilme doğrultusundaki kenar,
// ln: serbest boy, H: kat yüksekliği (mm); kirisR: düğümdeki kirişlerin Σ(I/ℓ), çatlamış I = 0,5·I_g (7.6.2.2; tabla ihmal: α büyür,
// güvenli yan; kirişsizde kolon şeridi), mm³. Ngd = 1,4G. tutulu: yanal ötelenme önlenmiş (perde, 7.6.2.1).
// Katlar: zemin (temel ucu ankastre, α = 0), ara kat (iki uç ara düğüm), n = 2'de üst kat, n = 1'de çatı düğümünde tek kolon (α/2).
// Uç momentleri e_min'den eşit (tek eğrilik): M1/M2 = 1 → Denk. 7.17 sınırı 22, C_m = 1 (7.25).
// Bireysel β (Denk. 7.24): k önlenmiş (7.14, ≤ 1), R_m = N_gd/N_d (7.22). Önlenmemişte ayrıca β_s (Denk. 7.27): k Denk. 7.15,
// R_m = ΣV_gd/ΣV_d ≈ 0 (7.23: ötelenme kesmesi deprem kaynaklı, kalıcı payı yok); kat: [ΣN_d/ΣN_k] (kat başına, bütün kolonlar)
// verilmezse β_s kolonun N_d/N_k'sıyla kestirilir ve Denk. 7.28 aranmaz (ilk tur). M_d = max(β; β_s)·M2, Denk. 7.29 aşılırsa β·β_s.
// Dönüş: belirleyici kat + λ, duraylılık en büyükleri; katlar: her katın N ve N_k'sı (kat toplamı için).
export function narinlik({ bw, hd, ln, H, n, kirisR, Nd, Ngd, fck, tutulu, kat = null }) {
  const Ic = bw * hd ** 3 / 12, i = 0.3 * hd, a = kirisR > 0 ? Math.min(2 * Ic / H / kirisR, 1e6) : 1e6; // Denk. 7.16
  const Rm = Nd > 0 ? Ngd / Nd : 0, EIb = 0.4 * EC[fck] * Ic / (1 + Rm), EIs = 0.4 * EC[fck] * Ic; // Denk. 7.21
  const kB = (a1, a2) => Math.min(0.7 + 0.05 * (a1 + a2), 0.85 + 0.05 * Math.min(a1, a2), 1);    // Denk. 7.14
  const kS = am => am < 2 ? (20 - am) / 20 * Math.sqrt(1 + am) : 0.9 * Math.sqrt(1 + am);        // Denk. 7.15
  const Nk = (EI, lk) => Math.PI ** 2 * EI / lk ** 2 / 1000, buy = o => o < 1 ? 1 / (1 - o) : null; // Denk. 7.19, kN; null: 1,3·N ≥ N_k (burkulma)
  const katlar = n === 1 ? [[0, a / 2, Nd, 'zemin']] : [[0, a, Nd, 'zemin'], n >= 3 ? [a, a, Nd * (n - 1) / n, '2. kat'] : [a, a / 2, Nd / 2, 'üst kat']];
  const r = katlar.map(([a1, a2, N, ad], j) => {
    const k = tutulu ? kB(a1, a2) : kS((a1 + a2) / 2), lk = k * ln, lam = lk / i, ihmal = lam <= 22 + 1e-9;  // Denk. 7.17 / 7.18
    const NkB = Nk(EIb, kB(a1, a2) * ln), NkS = tutulu ? null : Nk(EIs, lk), oranS = tutulu ? 0 : kat ? kat[j] : N / NkS;
    const b1 = ihmal ? 1 : buy(1.3 * N / NkB), bs = tutulu || ihmal ? 1 : buy(1.3 * oranS);
    const carpim = !tutulu && !ihmal && ln / i > 35 / Math.sqrt(N * 1000 / (fck * bw * hd));        // Denk. 7.29
    return { kat: ad, a1, a2, k, lk, lam, N, NkB, NkS, oranS, katToplam: !!kat, ihmal, b1, bs, carpim, beta: b1 == null || bs == null ? null : carpim ? b1 * bs : Math.max(b1, bs),
      dur: tutulu || ihmal || !kat ? 0 : oranS / 0.45, bur: ihmal ? 0 : Math.max(1.3 * N / NkB, tutulu ? 0 : 1.3 * oranS) }; // bur ≥ 1: β sonsuz (burkulma)
  });
  const B = x => x.beta ?? Infinity, en = r.reduce((x, y) => B(y) > B(x) || (B(y) === B(x) && y.lam > x.lam) ? y : x);
  return { ...en, i, a, Rm, tutulu, katlar: r.map(x => [x.N, x.NkS]), lamMax: Math.max(...r.map(x => x.lam)), durMax: Math.max(...r.map(x => x.dur)), burMax: Math.max(...r.map(x => x.bur)) };
}

// Tek kat: düğümlerdeki kolon/kiriş rijitlik oranları ve kat ΣN_d/ΣN_k dışarıda, gerçek komşulardan hesaplanır.
export function katNarinlik({ bw, hd, ln, H, Nd, Ngd, fck, tutulu, alphaAlt, alphaUst, katOran = null }) {
  if (![bw, hd, ln, H].every(x => Number.isFinite(x) && x > 0) || ![Nd, Ngd, alphaAlt, alphaUst].every(x => Number.isFinite(x) && x >= 0)
    || !Number.isFinite(EC[fck]) || (katOran != null && !(Number.isFinite(katOran) && katOran >= 0))) throw new RangeError('Kat narinliği girdileri geçersiz');
  const Ic = bw * hd ** 3 / 12, i = 0.3 * hd, Rm = Nd > 0 ? Ngd / Nd : 0;
  const EIb = 0.4 * EC[fck] * Ic / (1 + Rm), EIs = 0.4 * EC[fck] * Ic;
  const kB = Math.min(0.7 + 0.05 * (alphaAlt + alphaUst), 0.85 + 0.05 * Math.min(alphaAlt, alphaUst), 1);
  const am = (alphaAlt + alphaUst) / 2, kS = am < 2 ? (20 - am) / 20 * Math.sqrt(1 + am) : 0.9 * Math.sqrt(1 + am);
  const k = tutulu ? kB : kS, lk = k * ln, lam = lk / i, ihmal = lam <= 22 + 1e-9;
  const Nk = (EI, boy) => Math.PI ** 2 * EI / boy ** 2 / 1000;
  const NkB = Nk(EIb, kB * ln), NkS = tutulu ? null : Nk(EIs, lk), oranS = tutulu ? 0 : katOran ?? Nd / NkS;
  const buy = x => x < 1 ? 1 / (1 - x) : null;
  const b1 = ihmal ? 1 : buy(1.3 * Nd / NkB), bs = tutulu || ihmal ? 1 : buy(1.3 * oranS);
  const carpim = !tutulu && !ihmal && ln / i > 35 / Math.sqrt(Nd * 1000 / (fck * bw * hd));
  const beta = b1 == null || bs == null ? null : carpim ? b1 * bs : Math.max(b1, bs);
  const dur = tutulu || ihmal || katOran == null ? 0 : oranS / 0.45;
  const bur = ihmal ? 0 : Math.max(1.3 * Nd / NkB, tutulu ? 0 : 1.3 * oranS);
  return { a1: alphaAlt, a2: alphaUst, k, lk, lam, N: Nd, NkB, NkS, oranS, katToplam: katOran != null, ihmal, b1, bs, carpim, beta,
    dur, bur, i, Rm, tutulu, katlar: [[Nd, NkS]], lamMax: lam, durMax: dur, burMax: bur };
}
