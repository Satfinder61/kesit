import assert from 'node:assert/strict';
import { cerceve, depremCoz, kolonIstem, spektrum, azaltma } from './deprem.js';
import { zincirHesap } from './zincir.js';
import { yeniDurum, girdiOku } from './calisma.js';

const yakin = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);
const dik = EI => ({ EI, GA: 0, EA: 1e12 });

// Portal, rijit kiriş: her kolon F/2 kesme, uçlarda F·h/4 moment
{
  const c = cerceve({ dugumler: [{ s: 0, dikey: dik(1e4) }, { s: 5, dikey: dik(1e4) }], kirisler: [{ i: 0, j: 1, ai: 0, aj: 0, L: 5, EI: 1e12, wG: 0, wQ: 0 }], H: [3] });
  const u = 10 / c.Kf[0][0], kv = c.dikeyKuvvet(c.yanal([u])); // yanal(u): kat yer değiştirmesi → bütün serbestlikler
  for (const x of kv) { yakin(x.V, 5); yakin(Math.abs(x.alt), 7.5, 1e-4); yakin(Math.abs(x.ust), 7.5, 1e-4); }
  yakin(c.Kf[0][0], 2 * 12 * 1e4 / 27, 1e-4); // 2·12EI/h³
}
// Konsol perde (tek kat, kesme şekil değiştirmeli): u = F·h³/(3EI) + F·h/GA
{
  const EI = 2e6, GA = 5e5, h = 3;
  const c = cerceve({ dugumler: [{ s: 0, dikey: { EI, GA, EA: 1e12 } }], kirisler: [], H: [h] });
  yakin(1 / c.Kf[0][0], h ** 3 / (3 * EI) + h / GA, 1e-9);
}
// Düşey yük: çok rijit kolonlu tek açıklık → kiriş uç momenti ≈ wL²/12, kolona aktarılır (tutulu ötelenme)
{
  const c = cerceve({ dugumler: [{ s: 0, dikey: dik(1e12) }, { s: 6, dikey: dik(1e12) }], kirisler: [{ i: 0, j: 1, ai: 0, aj: 0, L: 6, EI: 1e4, wG: 10, wQ: 0 }], H: [3] });
  const kv = c.dikeyKuvvet(c.tutulu('fG'));
  // ankastre kiriş: düğüm dönmesi ~0 → kolonlar ankastrelik momentini (30 kNm) alt ve üst yarıya böler; toplam |alt| + |üst| ≈ 30·(kolon payı)
  for (const x of kv) assert.ok(Math.abs(x.ust) > 25 && Math.abs(x.ust) < 31, `${x.ust}`);
}
// Spektrum ve azaltma
yakin(spektrum(1, 0.5, 0.3), 1); yakin(spektrum(1, 0.5, 1), 0.5); yakin(azaltma(8, 3, 1, 1, 0.5), 8); yakin(azaltma(8, 3, 1, 0, 0.5), 3);

// Varsayılan bina: taban kesmeleri toplamı V_t, alt sınır, periyot üst sınırı, istemler
{
  const g = girdiOku(yeniDurum()), r = zincirHesap({ ...g, sd1: 0.5 });
  const d = r.deprem;
  assert.ok(d && d.deprem, 'deprem sonucu yok');
  assert.ok(d.x.Vt >= 0.04 * d.Wt * d.I * g.sds - 1e-9 && d.y.Vt > 0);
  assert.ok(d.x.T <= 1.4 * d.TpA + 1e-9);
  yakin(d.katlar[0].Vx, d.x.Vt, 1e-9);
  yakin(d.katlar.reduce((s, k) => s + k.Fx, 0), d.x.Vt, 1e-9);
  const c = r.kolonlar[0], ist = kolonIstem(d.kolon.get(c.ad), c.NG / r.katSayisi, c.NQ / r.katSayisi);
  assert.ok(ist.some(x => x.ad.includes('E')) && ist.every(x => Number.isFinite(x.N) && x.mx >= 0 && x.my >= 0));
  // Kesit'in verdiği donatı bu istemleri karşılar (koşul satırı)
  for (const k of r.kolonlar) { const m = k.maddeler.find(x => x.ad === 'Eğik eğilme'); assert.ok(m, `${k.ad} eğik eğilme maddesi yok`); assert.ok(!k.gecti || m.kullanim <= 1 + 1e-9); }
  // S_D1 = 0: deprem yok, yalnız düşey yük momentleri
  const r0 = zincirHesap({ ...g, sd1: 0 });
  assert.equal(r0.deprem.x.Vt, 0);
}
// Katlı hesap: kat yükseklikleri, kat kesitleri ve kat ağırlıklarıyla aynı yöntem
{
  const g = girdiOku(yeniDurum()), n = g.katSayisi, esit = Array(n).fill(g.H);
  const tek = zincirHesap({ ...g, sd1: 0.5 }), r = zincirHesap({ ...g, sd1: 0.5, katYukseklikleri: [g.H + 400, ...esit.slice(1)] });
  const d = r.deprem;
  assert.ok(d?.deprem && d.katlar.length === n, 'katlı deprem sonucu yok');
  yakin(d.katlar.reduce((s, k) => s + k.Fx, 0), d.x.Vt, 1e-9);
  assert.ok(d.x.Vt >= 0.04 * d.Wt * d.I * g.sds - 1e-9);
  for (const kat of r.katlar) for (const c of kat.kolonlar) {
    const m = c.maddeler.find(x => x.ad === 'Eğik eğilme');
    assert.ok(m, `${c.ad} katlı eğik eğilme maddesi yok`); assert.ok(!c.gecti || m.kullanim <= 1 + 1e-9);
  }
  // Kat başına dizi verilen kesitler, aynı değerdeki tek sayıyla aynı rijitliği verir
  const cf = (EI, kEI) => cerceve({ dugumler: [0, 5].map(s => ({ s, dikey: { EI, GA: 0, EA: 1e12 } })), kirisler: [{ i: 0, j: 1, ai: 0, aj: 0, L: 5, EI: kEI, wG: 0, wQ: 0 }], H: [3, 3] }).Kf;
  assert.deepEqual(cf([1e4, 1e4], [2e4, 2e4]), cf(1e4, 2e4));
  assert.notDeepEqual(cf([2e4, 1e4], 2e4), cf(1e4, 2e4));
  // Eşit katlarda ağırlık tek tip yola yakın
  const re = zincirHesap({ ...g, sd1: 0.5, katYukseklikleri: esit });
  assert.ok(Math.abs(re.deprem.Wt - tek.deprem.Wt) / tek.deprem.Wt < 0.1, `W ${re.deprem.Wt} / ${tek.deprem.Wt}`);
  assert.equal(zincirHesap({ ...g, sd1: 0, katYukseklikleri: esit }).deprem.x.Vt, 0);
}
console.log('deprem testleri geçti');
