const CAP = [10, 12, 14, 16, 18, 20, 22, 24, 25, 26, 28, 30, 32];
const num = s => Number(String(s).replace(',', '.'));
const bicim = n => String(n).replace('.', ',');
export function parseCubuk(s) {
  const m = /^\s*(\d+)\s*[φϕØø]\s*(\d+)\s*$/i.exec(s);
  return m ? { sayi: Number(m[1]), cap: Number(m[2]) } : null;
}
export function parseEtriye(s) {
  const m = /^\s*[φϕØø]\s*(\d+)\s*\/\s*(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?))?\s*$/i.exec(s);
  if (!m) return null;
  return m[4] === undefined ? { cap: +m[1], orta: num(m[2]), sarilma: num(m[3]) } : { cap: +m[1], aciklik: num(m[2]), sarilma: num(m[3]), birlesim: num(m[4]), ortaEk: num(m[5]) };
}
export const yazCubuk = ({ sayi, cap }) => `${sayi}φ${cap}`;
export const yazEtriye = v => `φ${v.cap}/${(v.orta !== undefined ? [v.orta, v.sarilma] : [v.aciklik, v.sarilma, v.birlesim, v.ortaEk]).map(bicim).join('/')}`;
export const adimAralik = (v, yon) => Math.max(5, Math.min(30, Math.round((v + yon * .5) * 2) / 2));
export const adimSayi = (v, yon, kolon = false, min = kolon ? 4 : 0) => Math.max(min, Math.min(kolon ? 60 : 30, kolon ? Math.round(v / 2) * 2 + yon * 2 : Math.round(v) + yon));
export const adimCap = (v, yon, liste) => liste[Math.max(0, Math.min(liste.length - 1, liste.indexOf(v) + yon))];

export function donatiPencereKur(tablo) {
  let pencere;
  function ac(input) {
    if (pencere) pencere.remove();
    const kolon = input.dataset.tip === 'kolon', k = input.dataset.k;
    const kaynak = input.value.trim() && input.value.trim() !== '—' ? input.value : input.dataset.hesap;
    const etriye = k === 'enine' || k === 'etriye' || !!parseEtriye(kaynak || '');
    const veri = (etriye ? parseEtriye(kaynak || '') : parseCubuk(kaynak || '')) || {};
    const liste = etriye ? [8, 10, 12] : kolon ? CAP.filter(x => x >= 14) : CAP;
    const minSayi = kolon ? (k === 'minor' ? 0 : 4) : 0;
    const alanlar = etriye ? (kolon ? [['cap', 'Çap'], ['aciklik', 'Açıklık'], ['sarilma', 'Sarılma'], ['birlesim', 'Birleşim'], ['ortaEk', 'Orta Ek Bölgesi']] : [['cap', 'Çap'], ['orta', 'Orta'], ['sarilma', 'Sarılma']]) : [['sayi', 'Sayı'], ['cap', 'Çap']];
    pencere = document.createElement('div');
    pencere.className = 'donati-pencere'; pencere.setAttribute('role', 'dialog'); pencere.setAttribute('aria-label', input.getAttribute('aria-label'));
    pencere.innerHTML = '<h2>Donatı [cm]</h2><div class="donati-icerik"><div class="donati-alanlar"></div><div class="donati-islemler"><button type="button" data-islem="tamam">Tamam</button><button type="button" data-islem="iptal">İptal</button><button type="button" data-islem="temizle">Temizle</button></div></div>';
    const alanKap = pencere.querySelector('.donati-alanlar'), kontroller = {};
    const gecerli = (key, v) => Number.isFinite(v) && (key === 'cap' ? liste.includes(v) : key === 'sayi' ? Number.isInteger(v) && v >= minSayi && v <= (kolon ? 60 : 30) && (!kolon || v % 2 === 0) : v >= 5 && v <= 30 && Number.isInteger(v * 2));
    for (const [i, [key, ad]] of alanlar.entries()) {
      if (i && etriye) { const ayrac = document.createElement('span'); ayrac.textContent = '/'; ayrac.setAttribute('aria-hidden', 'true'); alanKap.append(ayrac); }
      const alan = document.createElement('div'); alan.className = 'donati-alan';
      const label = document.createElement('label'); label.textContent = ad;
      const arti = document.createElement('button'), eksi = document.createElement('button');
      arti.type = eksi.type = 'button'; arti.textContent = '+'; eksi.textContent = '−'; arti.setAttribute('aria-label', `${ad} artır`); eksi.setAttribute('aria-label', `${ad} azalt`);
      const kontrol = document.createElement(key === 'cap' ? 'select' : 'input');
      if (key === 'cap') { kontrol.add(new Option('—', '')); for (const c of liste) kontrol.add(new Option(c, c)); }
      else { kontrol.type = 'number'; kontrol.min = key === 'sayi' ? minSayi : 5; kontrol.max = key === 'sayi' ? (kolon ? 60 : 30) : 30; kontrol.step = key === 'sayi' ? (kolon ? 2 : 1) : .5; }
      kontrol.setAttribute('aria-label', ad); label.append();
      let son = gecerli(key, veri[key]) ? String(veri[key]) : ''; kontrol.value = son;
      kontrol.addEventListener('change', () => { const v = kontrol.value === '' ? NaN : num(kontrol.value); if (gecerli(key, v)) son = String(v); kontrol.value = son; });
      const degistir = yon => { const v = kontrol.value === '' ? NaN : num(kontrol.value); const n = !gecerli(key, v) ? (key === 'cap' ? liste[0] : key === 'sayi' ? Math.max(minSayi, 2) : 5) : key === 'cap' ? adimCap(v, yon, liste) : key === 'sayi' ? adimSayi(v, yon, kolon, minSayi) : adimAralik(v, yon); kontrol.value = son = String(n); };
      arti.addEventListener('click', () => degistir(1)); eksi.addEventListener('click', () => degistir(-1));
      alan.append(label, arti, kontrol, eksi); alanKap.append(alan); kontroller[key] = kontrol;
    }
    document.body.append(pencere);
    const r = input.getBoundingClientRect(), p = pencere.getBoundingClientRect();
    pencere.style.left = `${Math.max(8, Math.min(r.left, innerWidth - p.width - 8))}px`;
    pencere.style.top = `${Math.max(8, Math.min(r.bottom + 4 + p.height <= innerHeight - 8 ? r.bottom + 4 : r.top - p.height - 4, innerHeight - p.height - 8))}px`;
    const kapat = () => { pencere.remove(); pencere = null; input.focus(); };
    const uygula = temizle => {
      const deger = {};
      if (!temizle) for (const [key] of alanlar) { const el = kontroller[key], v = el.value === '' ? NaN : num(el.value); if (!gecerli(key, v)) { el.focus(); return; } deger[key] = v; }
      input.value = temizle ? '' : etriye ? yazEtriye(deger) : yazCubuk(deger);
      kapat(); input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    pencere.addEventListener('click', e => { const islem = e.target.dataset.islem; if (islem === 'iptal') kapat(); else if (islem === 'temizle') uygula(true); else if (islem === 'tamam') uygula(false); });
    pencere.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); kapat(); }
      else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); uygula(false); }
      else if (e.key === 'Tab') { const odak = [...pencere.querySelectorAll('button, input, select')]; const i = odak.indexOf(document.activeElement); if ((!e.shiftKey && i === odak.length - 1) || (e.shiftKey && i === 0)) { e.preventDefault(); odak[e.shiftKey ? odak.length - 1 : 0].focus(); } }
    });
    kontroller[alanlar[0][0]].focus();
  }
  tablo.addEventListener('dblclick', e => { const x = e.target.closest('input[data-donati]'); if (x) { e.preventDefault(); ac(x); } });
  tablo.addEventListener('click', e => { const b = e.target.closest('.donati-ac'); if (b) ac(b.parentElement.querySelector('input[data-donati]')); });
  tablo.addEventListener('keydown', e => { const x = e.target.closest('input[data-donati]'); if (x && (e.key === 'F2' || (e.altKey && e.key === 'ArrowDown'))) { e.preventDefault(); e.stopImmediatePropagation(); ac(x); } }, true);
}
