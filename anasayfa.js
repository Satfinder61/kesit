export function anasayfa(r, kiris, kolon) {
  const hero = document.querySelector('.hero');
  const imlec = hero.querySelector('.imlec');
  hero.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const b = hero.getBoundingClientRect(), x = e.clientX-b.left, y = e.clientY-b.top; imlec.style.setProperty('--x', `${x}px`); imlec.style.setProperty('--y', `${y}px`); imlec.querySelector('span').textContent = `x ${(x/50).toFixed(2).replace('.', ',')} m · y ${(y/50).toFixed(2).replace('.', ',')} m`; });

  const cm = v => (v/10).toLocaleString('tr-TR', { maximumFractionDigits: 1 });
  const cerceve = (b,h) => { const s = Math.min(150/b, 118/h), w = b*s, y = h*s; return { x: 160-w/2, y: 92-y/2, w, h:y }; };
  const dik = (x,y,w,h) => `M${x} ${y}h${w}v${h}h${-w}z`;
  const daire = (x,y) => `<circle cx="${x}" cy="${y}" r="3" fill="currentColor"/>`;
  const k = cerceve(kiris.b,kiris.h), c = cerceve(kolon.b,kolon.h);
  const adet = s => Number.parseInt(s,10) || 0;
  const sira = (x,y,w,n) => Array.from({length:n},(_,i) => daire(x + (n===1 ? .5 : i/(n-1))*w,y)).join('');
  const kDon = sira(k.x+12,k.y+12,k.w-24,adet(kiris.ust)) + sira(k.x+12,k.y+k.h-12,k.w-24,adet(kiris.alt || kiris.duz));
  const cDon = sira(c.x+12,c.y+12,c.w-24,kolon.nb) + sira(c.x+12,c.y+c.h-12,c.w-24,kolon.nb) + Array.from({length:Math.max(0,kolon.nh-2)},(_,i) => daire(c.x+12,c.y+12+(c.h-24)*(i+1)/(kolon.nh-1))+daire(c.x+c.w-12,c.y+12+(c.h-24)*(i+1)/(kolon.nh-1))).join('');
  const desen = `<defs><filter id="kalem"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.2"/></filter><pattern id="tarama" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M-2 8L8 -2M2 10L10 2" stroke="currentColor" stroke-width=".6"/></pattern></defs>`;
  const oklar = [60,110,160,210,260].map(x => `M${x} 35v25m-4-5 4 5 4-5`).join('');
  const veri = [
    [`M35 70h250v${r.h/10}H35z ${oklar}`, '', `h = ${cm(r.h)} cm`],
    [dik(k.x,k.y,k.w,k.h)+dik(k.x+8,k.y+8,k.w-16,k.h-16)+` M${k.x-12} ${k.y}v${k.h} M${k.x} ${k.y+k.h+12}h${k.w}`, kDon, `${cm(kiris.b)} × ${cm(kiris.h)} cm · üst ${kiris.ust} · alt ${kiris.alt || kiris.duz}`],
    [dik(c.x,c.y,c.w,c.h)+dik(c.x+8,c.y+8,c.w-16,c.h-16)+` M160 4v20m-4-5 4 5 4-5`, cDon, `${cm(kolon.b)} × ${cm(kolon.h)} cm · ${kolon.boyuna}${Number.isFinite(kolon.Nd) ? ` · Nd ${kolon.Nd.toLocaleString('tr-TR',{maximumFractionDigits:1})} kN` : ''}`],
    [`M30 85h260v${r.radye.h/10}H30z M65 55v30 M255 55v30 M30 145h260`, `<rect x="30" y="${85+r.radye.h/10}" width="260" height="35" fill="url(#tarama)" opacity=".4"/>`, `h = ${cm(r.radye.h)} cm · a = ${(r.radye.a*100).toLocaleString('tr-TR')} cm`]
  ];
  const svg = (i, id) => { const [yol, dolgu, metin] = veri[i]; return `<svg viewBox="0 0 320 190" aria-hidden="true">${desen.replaceAll('id="kalem"',`id="kalem${id}"`).replaceAll('id="tarama"',`id="tarama${id}"`)}<g fill="none" stroke="currentColor" stroke-width="1.4" filter="url(#kalem${id})"><path class="cizim" pathLength="1" d="${yol}"/><path opacity=".25" transform="translate(1 1)" d="${yol}"/></g><g>${dolgu.replaceAll('#tarama',`#tarama${id}`)}</g><text x="160" y="184" text-anchor="middle">${metin}</text></svg>`; };
  const panel = document.getElementById('kesit-panel');
  panel.innerHTML = veri.map((_,i) => `<div class="kesit" data-kesit="${i}">${svg(i,`p${i}`)}</div>`).join('');
  document.querySelectorAll('.durak').forEach((el,i) => el.insertAdjacentHTML('beforeend', `<div class="mobil-kesit kesit">${svg(i,`m${i}`)}</div>`));
  return n => { panel.querySelectorAll('.kesit').forEach((el,i) => el.classList.toggle('etkin', i === n)); document.querySelectorAll('.durak').forEach((el,i) => el.classList.toggle('etkin', i === n)); };
}
