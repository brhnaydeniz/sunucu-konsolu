'use strict';
/* Sunucu Konsolu – arayüz. C# köprüsü: chrome.webview (KabukForm.cs). Sunucu metinleri yalnız textContent ile basılır. */

// ------------------------------------------------------------------ köprü
const kopru = window.chrome && window.chrome.webview;
let sayac = 0;
const bekleyen = new Map();
const dinleyici = {};
function on(tur, f) { (dinleyici[tur] ||= []).push(f); }
function yay(tur, veri) { (dinleyici[tur] || []).forEach(f => { try { f(veri); } catch (e) { console.error(e); } }); }
function cagir(komut, veri = {}) {
  if (!kopru) return ornek(komut, veri);
  return new Promise((ok, hata) => {
    const id = String(++sayac);
    bekleyen.set(id, { ok, hata });
    kopru.postMessage({ id, komut, veri });
  });
}
if (kopru) kopru.addEventListener('message', e => {
  const m = e.data;
  if (m.tur === 'yanit') {
    const b = bekleyen.get(m.veri.id); if (!b) return;
    bekleyen.delete(m.veri.id);
    m.veri.ok ? b.ok(m.veri.veri) : b.hata(new Error(m.veri.hata || 'hata'));
  } else yay(m.tur, m.veri);
});

// ------------------------------------------------------------------ yardımcılar
const $ = (s, k = document) => k.querySelector(s);
function h(etiket, oz = {}, ...cocuklar) {
  const el = document.createElement(etiket);
  for (const [k, v] of Object.entries(oz || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of cocuklar.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
const IKON = {
  genel: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  fis: '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a6 6 0 0 1-12 0V8z"/>',
  kalkan: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  roket: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
  panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>',
  nabiz: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  anahtar: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
  yenile: '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
  kopya: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  goz: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  gozKapali: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><path d="m2 2 20 20"/>',
  kilit: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  tamam: '<path d="M20 6 9 17l-5-5"/>',
  kapat: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  uyari: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  bulut: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9z"/>',
  veritabani: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/>',
  disk: '<path d="M22 12H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><path d="M6 16h.01"/><path d="M10 16h.01"/>',
  saat: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  dunya: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  oynat: '<path d="m6 3 14 9-14 9V3z"/>',
  deney: '<path d="M10 2v7.31"/><path d="M14 9.3V1.99"/><path d="M8.5 2h7"/><path d="M14 9.3a6.5 6.5 0 1 1-4 0"/><path d="M5.52 16h12.96"/>',
  ileri: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  geri: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  dosya: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><path d="M14 2v6h6"/><path d="m9 15 2 2 4-4"/>',
  klasor: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2z"/>',
  parilti: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3z"/>',
  terminal: '<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>',
  kucult: '<path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="m14 10 7-7"/><path d="m3 21 7-7"/>',
  dis: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  guc: '<path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><path d="M12 2v10"/>',
  sunucu: '<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01"/><path d="M6 18h.01"/>',
  esitle: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  yukleniyor: '<path d="M21 12a9 9 0 1 1-6.22-8.56"/>',
  arti: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  ayar: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  cop: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  imza: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
};
function ikon(ad) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  s.innerHTML = IKON[ad] || '';
  return s;
}
function yas(dk) {
  if (dk == null) return '—';
  if (dk < 1) return 'az önce';
  if (dk < 60) return `${dk} dk önce`;
  if (dk < 2880) return `${Math.floor(dk / 60)} sa ${dk % 60 ? (dk % 60) + ' dk ' : ''}önce`;
  return `${Math.floor(dk / 1440)} gün önce`;
}
function sayiyaSay(el, hedef, sure = 900, ek = '') {
  const bas = parseFloat(el.dataset.deger || '0') || 0; el.dataset.deger = hedef;
  const t0 = performance.now();
  const adim = t => {
    const p = Math.min(1, (t - t0) / sure), e = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(bas + (hedef - bas) * e).toLocaleString('tr-TR') + ek;
    if (p < 1) requestAnimationFrame(adim);
  };
  requestAnimationFrame(adim);
}
function bildir(tur, baslik, metin = '', sure = 4500) {
  const ad = { iyi: 'tamam', hata: 'uyari', uyari: 'uyari', bilgi: 'parilti' }[tur] || 'parilti';
  const el = h('div', { class: `bildirim ${tur}`, style: `--sure:${sure}ms` }, ikon(ad), h('div', {}, h('b', { text: baslik }), metin ? h('span', { text: metin }) : null));
  const git = () => { el.classList.add('gidiyor'); setTimeout(() => el.remove(), 350); };
  el.addEventListener('click', git);
  $('#bildirimler').append(el);
  setTimeout(git, sure);
}
document.addEventListener('pointerdown', e => {
  const d = e.target.closest('.dugme'); if (!d || d.disabled) return;
  const r = d.getBoundingClientRect(), b = Math.max(r.width, r.height);
  const dalga = h('span', { class: 'dalga', style: `width:${b}px;height:${b}px;left:${e.clientX - r.left - b / 2}px;top:${e.clientY - r.top - b / 2}px` });
  d.append(dalga); setTimeout(() => dalga.remove(), 650);
});
function dugme(metin, ad, sinif, tik) {
  return h('button', { class: `dugme ${sinif || ''}`, onclick: tik }, ad ? ikon(ad) : null, metin);
}
async function bekle(dugmeEl, is) {
  dugmeEl.classList.add('yukleniyor'); dugmeEl.disabled = true;
  try { return await is(); } finally { dugmeEl.classList.remove('yukleniyor'); dugmeEl.disabled = false; }
}
function parolaGirdisi(yer) {
  const g = h('input', { class: 'girdi', type: 'password', placeholder: yer || '', autocomplete: 'off', spellcheck: 'false' });
  const b = h('button', { type: 'button', title: 'Göster / gizle' }, ikon('goz'));
  b.onclick = () => { const acik = g.type === 'password'; g.type = acik ? 'text' : 'password'; b.replaceChildren(ikon(acik ? 'gozKapali' : 'goz')); };
  return { kutu: h('div', { class: 'parola-kutu' }, g, b), girdi: g };
}
function segment(secenekler, secili, degisti) {
  const kayan = h('span', { class: 'kayan' });
  const el = h('div', { class: 'segment' }, kayan);
  const dugmeler = secenekler.map(([d, m]) => {
    const b = h('button', { type: 'button', text: m, onclick: () => sec(d) }); b.dataset.d = d; el.append(b); return b;
  });
  function sec(d, sessiz) {
    dugmeler.forEach(b => b.classList.toggle('secili', b.dataset.d === d));
    const i = Math.max(0, dugmeler.findIndex(x => x.dataset.d === d));
    kayan.style.width = `calc((100% - 8px) / ${dugmeler.length})`;   // oranla: pencere boyutu değişse de taşmaz
    kayan.style.transform = `translateX(${i * 100}%)`;
    el.dataset.deger = d;
    if (!sessiz) degisti?.(d);
  }
  el.sec = sec;
  setTimeout(() => sec(secili, true), 0);
  return el;
}
function alan(etiket, icerik, ipucu) {
  return h('div', { class: 'alan' }, etiket ? h('label', { text: etiket }) : null, icerik, ipucu ? h('div', { class: 'ipucu', text: ipucu }) : null);
}

// ------------------------------------------------------------------ durum
const D = { ayar: {}, anahtarlar: [], baglanti: 'kapali', parolaVar: false, durum: null, durumHata: null, durumYukleniyor: false, siteler: null, is: null, aktif: 'genel' };

// ------------------------------------------------------------------ modal
let modalAcik = false;
function modal({ baslik, metin, ikonAd = 'parilti', tehlike, govde, onayMetni = 'Devam', onaySinif = 'birincil', onayKelime }) {
  return new Promise(coz => {
    const zemin = $('#modalZemin');
    const kelime = onayKelime ? h('input', { class: 'girdi', placeholder: onayKelime, autocomplete: 'off', spellcheck: 'false' }) : null;
    const tamam = dugme(onayMetni, null, onaySinif);
    const iptal = dugme('Vazgeç', null, 'hayalet');
    const m = h('div', { class: `modal ${tehlike ? 'tehlike' : ''}` },
      h('div', { class: 'm-ikon' }, ikon(ikonAd)), h('h2', { text: baslik }), metin ? h('p', { text: metin }) : null, govde || null,
      kelime ? alan(null, kelime) : null,
      kelime ? h('p', { class: 'ince' }, 'Onaylamak için ', h('span', { class: 'onay-kelime', text: onayKelime }), ' yazın.') : null,
      h('div', { class: 'alt' }, iptal, tamam));
    if (kelime) { tamam.disabled = true; kelime.oninput = () => { tamam.disabled = kelime.value.trim().toLocaleUpperCase('tr-TR') !== onayKelime; }; }
    const kapa = sonuc => { zemin.classList.remove('acik'); modalAcik = false; gomuluGuncelle(); document.removeEventListener('keydown', tus); setTimeout(() => zemin.replaceChildren(), 400); coz(sonuc); };
    const tus = e => { if (e.key === 'Escape') kapa(false); if (e.key === 'Enter' && !tamam.disabled && e.target.tagName !== 'TEXTAREA') kapa(true); };
    tamam.onclick = () => kapa(true); iptal.onclick = () => kapa(false);
    zemin.onclick = e => { if (e.target === zemin) kapa(false); };
    document.addEventListener('keydown', tus);
    zemin.replaceChildren(m); modalAcik = true; gomuluGuncelle();
    requestAnimationFrame(() => { zemin.classList.add('acik'); (kelime || m.querySelector('input') || tamam).focus(); });
  });
}

// ------------------------------------------------------------------ giriş penceresi (açılışta)
const Giris = { durum: null };
function girisAc() {
  if (D.baglanti === 'bagli' || $('#modalZemin .giris-modal')) return;
  const zemin = $('#modalZemin');
  const logo = $('.logo-isaret').cloneNode(true); logo.classList.add('buyuk-logo');
  const anahtarlar = D.anahtarlar || [];
  if (!D.ayar.SshAnahtari && anahtarlar.length) D.ayar.SshAnahtari = anahtarlar[0];
  const secim = h('select', { class: 'girdi' }, ...anahtarlar.map(y => h('option', { value: y, text: y.split('\\').pop(), selected: y === D.ayar.SshAnahtari })));
  const p = parolaGirdisi('anahtar parolası');
  const mesaj = h('div', { class: 'giris-mesaj' });
  const dugmeEl = dugme('Bağlan', 'fis', 'birincil buyuk tam');
  const atla = h('button', { class: 'giris-atla', type: 'button', text: 'Bağlanmadan devam et' });
  const radar = h('div', { class: 'giris-durum' }, h('i', { class: 'donen' }), h('span', { text: 'Güvenli tünel kuruluyor…' }));
  const hedef = h('small', { text: `${D.ayar.Kullanici || 'root'}@${D.ayar.Sunucu || ''}` });
  const icerik = anahtarlar.length
    ? h('div', { class: 'yigin', style: 'gap:14px' }, anahtarlar.length > 1 ? alan('SSH anahtarı', secim) : h('div', { class: 'giris-anahtar' }, ikon('anahtar'), h('span', { text: anahtarlar[0].split('\\').pop() })), alan(null, p.kutu), mesaj, dugmeEl, radar)
    : h('div', { class: 'yigin', style: 'gap:14px' }, h('p', { class: 'ince', text: 'Bu bilgisayarda SSH anahtarı yok. Bağlantı sayfasında "Yeni anahtar" ile oluşturun ve açık anahtarı sunucu yöneticisine iletin.' }), dugme('Bağlantı sayfasına git', 'ileri', 'birincil buyuk tam', () => { kapa(); git('baglanti'); }));
  const m = h('div', { class: 'modal giris-modal' }, logo, h('h2', { text: 'Sunucuya bağlan' }), hedef, icerik, atla);
  let bekliyor = false;
  const kapa = () => { zemin.classList.remove('acik'); modalAcik = false; Giris.durum = null; document.removeEventListener('keydown', tus); gomuluGuncelle(); setTimeout(() => { if (!zemin.classList.contains('acik')) zemin.replaceChildren(); }, 400); };
  const tus = e => { if (e.key === 'Escape' && !bekliyor) kapa(); };
  const hata = metin => {
    bekliyor = false; m.classList.remove('baglaniyor'); dugmeEl.disabled = false;
    mesaj.textContent = metin; m.classList.remove('sallan'); void m.offsetWidth; m.classList.add('sallan');
    p.girdi.select(); p.girdi.focus();
  };
  const baglan = async () => {
    if (bekliyor) return;
    D.ayar.SshAnahtari = anahtarlar.length > 1 ? secim.value : anahtarlar[0];
    bekliyor = true; mesaj.textContent = ''; dugmeEl.disabled = true; m.classList.add('baglaniyor');
    try { await cagir('baglan', { anahtar: D.ayar.SshAnahtari, sunucu: D.ayar.Sunucu, kullanici: D.ayar.Kullanici, parola: p.girdi.value }); }
    catch (e) { hata(e.message); }
    finally { p.girdi.value = ''; }
  };
  Giris.durum = d => {
    if (d === 'bagli') { bekliyor = false; m.classList.remove('baglaniyor'); m.classList.add('tamam'); radar.replaceChildren(ikon('tamam'), h('span', { text: 'Bağlandı' })); setTimeout(kapa, 900); }
    else if (d === 'kapali' && bekliyor) hata('Bağlanılamadı: parola yanlış olabilir ya da bu anahtar sunucuda kayıtlı değil.');
  };
  dugmeEl.onclick = baglan;
  p.girdi.addEventListener('keydown', e => { if (e.key === 'Enter') baglan(); });
  atla.onclick = () => { if (!bekliyor) kapa(); };
  zemin.onclick = null;
  document.addEventListener('keydown', tus);
  zemin.replaceChildren(m); modalAcik = true; gomuluGuncelle();
  requestAnimationFrame(() => { zemin.classList.add('acik'); setTimeout(() => (anahtarlar.length ? p.girdi : dugmeEl).focus(), 250); });
}

// ------------------------------------------------------------------ iş çekmecesi (uzak komut / imza çıktısı)
const Is = {
  el: null, kur() {
    this.el = $('#isCekmece');
    this.ikon = h('div', { class: 'durum-ikon suruyor' }, ikon('yukleniyor'));
    this.baslik = h('b'); this.alt = h('small');
    this.kucult = h('button', { class: 'dugme hayalet ikonlu', title: 'Küçült' }, ikon('kucult'));
    this.kapat = h('button', { class: 'dugme hayalet ikonlu', title: 'Kapat' }, ikon('kapat'));
    this.serit = h('div', { class: 'ilerleme-serit' }, h('i'));
    this.adimlar = h('div', { class: 'adimlar' });
    this.term = h('div', { class: 'terminal' });
    this.el.append(h('div', { class: 'is-baslik' }, this.ikon, h('div', {}, this.baslik, this.alt), h('div', { class: 'sag' }, this.kucult, this.kapat)), this.serit, this.adimlar, this.term);
    this.kucult.onclick = () => this.gizle(true);
    this.kapat.onclick = () => this.gizle(false);
    $('#isCip').onclick = () => this.goster();
    on('isSatir', v => { if (D.is && v.isId === D.is.isId) this.satir(v.metin); });
    on('isBitti', v => { if (D.is && v.isId === D.is.isId) this.bitti(v.kod); });
  },
  baslat(bilgi, sonra) {
    D.is = { ...bilgi, suruyor: true, sonra, adimlar: [] };
    this.baslik.textContent = bilgi.baslik;
    this.alt.textContent = `${bilgi.hedef} · ${bilgi.sunucu} · ${new Date().toLocaleTimeString('tr-TR')}`;
    this.ikon.className = 'durum-ikon suruyor'; this.ikon.replaceChildren(ikon('yukleniyor'));
    this.serit.className = 'ilerleme-serit';
    this.adimlar.replaceChildren(); this.term.replaceChildren(h('span', { class: 'imlec' }));
    this.kapat.disabled = false;
    this.goster();
  },
  satir(metin) {
    const m = /==\s*(\d+)\.\s*(.+)$/.exec(metin);
    let sinif = 'satir';
    if (m) { sinif += ' adim'; this.adim(+m[1], m[2]); }
    else if (/^==/.test(metin.trim())) sinif += ' adim';
    if (/HATA|BAŞARISIZ|hata:|✗|reddedildi|başarısız|ulaşılamıyor/i.test(metin)) sinif += ' hata';
    else if (/✓|TAMAM|başarılı/.test(metin)) sinif += ' iyi';
    const alt = this.term.scrollHeight - this.term.scrollTop - this.term.clientHeight < 40;
    const satirEl = h('div', { class: sinif, text: metin }), imlec = this.term.querySelector('.imlec');
    imlec ? imlec.before(satirEl) : this.term.append(satirEl);
    if (alt) this.term.scrollTop = this.term.scrollHeight;
  },
  adim(no, ad) {
    for (const a of D.is.adimlar) if (a.no < no) { a.el.classList.remove('aktif'); a.el.classList.add('bitti'); a.top.replaceChildren(ikon('tamam')); a.top.querySelector('svg').style.cssText = 'width:13px;height:13px'; }
    if (D.is.adimlar.some(a => a.no === no)) return;
    const top = h('span', { class: 'top', text: no });
    const el = h('div', { class: 'adim-oge aktif' }, top, h('span', { text: ad }));
    D.is.adimlar.push({ no, el, top }); this.adimlar.append(el);
  },
  bitti(kod) {
    D.is.suruyor = false; D.is.kod = kod;
    this.term.querySelector('.imlec')?.remove();
    const ok = kod === 0;
    this.ikon.className = `durum-ikon ${ok ? 'basarili' : 'basarisiz'}`; this.ikon.replaceChildren(ikon(ok ? 'tamam' : 'uyari'));
    this.serit.className = `ilerleme-serit ${ok ? 'bitti' : 'hatali'}`;
    const son = D.is.adimlar.at(-1);
    if (son) { son.el.classList.remove('aktif'); son.el.classList.add(ok ? 'bitti' : 'hatali'); son.top.replaceChildren(ikon(ok ? 'tamam' : 'kapat')); son.top.querySelector('svg').style.cssText = 'width:13px;height:13px'; }
    const aciklama = { '-1': 'SSH başlatılamadı', '-2': 'zaman aşımı', '255': 'sunucuya bağlanılamadı (ağ, anahtar ya da parola)' }[kod];
    this.satir(ok ? '— bitti (başarılı)' : `— bitti, çıkış kodu ${kod}${aciklama ? ' – ' + aciklama : ''}`);
    bildir(ok ? 'iyi' : 'hata', D.is.baslik, ok ? 'İşlem başarıyla tamamlandı.' : 'İşlem başarısız. Ayrıntı çıktıda.', 6000);
    $('#isCip').hidden = true;
    D.is.sonra?.(ok);
  },
  goster() { this.el.classList.add('acik'); $('#isCip').hidden = true; gomuluGuncelle(); setTimeout(() => this.term.scrollTop = this.term.scrollHeight, 50); },
  gizle(kucuk) {
    this.el.classList.remove('acik'); gomuluGuncelle();
    const cip = $('#isCip');
    if (D.is?.suruyor) { cip.replaceChildren(h('span', { class: 'donen' }), h('span', { text: D.is.baslik + ' sürüyor…' })); cip.hidden = false; }
  },
  get acik() { return this.el?.classList.contains('acik'); },
};
async function isCalistir(ad, onay, sonra) {
  try {
    const bilgi = await cagir('is', { ad, onay });
    Is.baslat(bilgi, ok => { sonra?.(ok); setTimeout(() => durumOku(true), 1500); });
  } catch (e) { bildir('hata', 'Başlatılamadı', e.message); }
}

// ------------------------------------------------------------------ menü ve sayfalar
const SAYFALAR = [
  { grup: 'İzleme' },
  { id: 'genel', ad: 'Genel Bakış', ikon: 'genel', alt: () => selam() },
  { id: 'yedek', ad: 'Yedek & Geçiş', ikon: 'kalkan', alt: () => 'Ana sunucu ⇄ yedek sunucu: eşitleme, devralma, geri dönüş' },
  { id: 'sistem', ad: 'Sistem İzleme', ikon: 'nabiz', alt: () => 'Netdata – canlı sunucu metrikleri', gomulu: 'sistem' },
  { grup: 'Yönetim' },
  { id: 'baglanti', ad: 'Bağlantı', ikon: 'fis', alt: () => 'Güvenli SSH tüneli ve anahtarlar' },
  { id: 'yayin', ad: 'Sürüm Yayınla', ikon: 'roket', alt: () => 'Kurulum paketini imzala ve sunucuya gönder' },
  { id: 'ayarlar', ad: 'Ayarlar', ikon: 'ayar', alt: () => 'Sunucular, siteler, uzak komutlar ve ürünler' },
  { id: 'panel', ad: () => D.ayar.PanelAdi || 'Yönetim Paneli', ikon: 'panel', alt: () => 'Sunucudaki web paneli, SSH tüneli üzerinden', gomulu: 'panel' },
];
function selam() {
  const s = new Date().getHours();
  const k = s < 6 ? 'İyi geceler' : s < 12 ? 'Günaydın' : s < 18 ? 'İyi günler' : 'İyi akşamlar';
  return `${k}${D.kullanici ? ', ' + D.kullanici : ''} — tüm sistemler tek ekranda`;
}
const AYAR = {
  ana: () => (D.ayar.AnaEtiket || 'Ana sunucu') + (D.ayar.AnaAltEtiket ? ' · ' + D.ayar.AnaAltEtiket : ''),
  yedek: () => (D.ayar.YedekEtiket || 'Yedek sunucu') + (D.ayar.YedekAltEtiket ? ' · ' + D.ayar.YedekAltEtiket : ''),
  komut: k => !!D.ayar.Komutlar?.[k],
};
const sayfaEl = {};
function menuKur() {
  const nav = $('#menu');
  for (const s of SAYFALAR) {
    if (s.grup) { nav.append(h('div', { class: 'menu-baslik', text: s.grup })); continue; }
    const el = h('div', { class: 'menu-oge', onclick: () => git(s.id) }, ikon(s.ikon), h('span', { text: typeof s.ad === 'function' ? s.ad() : s.ad }), h('i', { class: 'rozet' }));
    el.dataset.id = s.id; nav.append(el);
    const sy = h('div', { class: 'sayfa' + (s.gomulu ? ' tam' : '') }); sy.dataset.id = s.id;
    $('#sayfalar').append(sy); sayfaEl[s.id] = sy;
  }
}
function seciciTasi() {
  const a = $(`.menu-oge[data-id="${D.aktif}"]`), sc = $('#secici');
  if (!a) return;
  sc.style.transform = `translateY(${a.offsetTop}px)`; sc.style.height = a.offsetHeight + 'px'; sc.style.opacity = 1;
}
const kurulan = new Set();
function git(id) {
  const s = SAYFALAR.find(x => x.id === id); if (!s) return;
  D.aktif = id;
  document.querySelectorAll('.menu-oge').forEach(m => m.classList.toggle('aktif', m.dataset.id === id));
  seciciTasi();
  for (const [k, el] of Object.entries(sayfaEl)) el.classList.toggle('aktif', k === id);
  $('#baslik').textContent = typeof s.ad === 'function' ? s.ad() : s.ad; $('#altBaslik').textContent = s.alt();
  if (!kurulan.has(id)) { kurulan.add(id); KURUCU[id](sayfaEl[id]); }
  GOSTER[id]?.();
  gomuluGizle(); setTimeout(gomuluGuncelle, 430);
}

// ------------------------------------------------------------------ gömülü sayfalar (yönetim paneli / Netdata – yerel pencere üstte durur)
let sonGomulu = '';
function gomuluGizle() { if (sonGomulu !== 'yok') { sonGomulu = 'yok'; cagir('gomulu', { hedef: null }).catch(() => { }); } }
function gomuluGuncelle() {
  const s = SAYFALAR.find(x => x.id === D.aktif);
  if (!s?.gomulu || D.baglanti !== 'bagli' || modalAcik || Is.acik) return gomuluGizle();
  const a = sayfaEl[s.id].querySelector('.gomulu-alan'); if (!a) return;
  const r = a.getBoundingClientRect(), o = window.devicePixelRatio || 1;
  const alanR = { x: (r.left + 1) * o, y: (r.top + 1) * o, w: (r.width - 2) * o, h: (r.height - 2) * o };
  const anahtar = s.gomulu + JSON.stringify(alanR);
  if (anahtar === sonGomulu) return;
  sonGomulu = anahtar;
  cagir('gomulu', { hedef: s.gomulu, alan: alanR }).catch(() => { });
}
window.addEventListener('resize', () => { seciciTasi(); clearTimeout(window._rz); window._rz = setTimeout(gomuluGuncelle, 120); });

function gomuluSayfa(el, hedef, adres, aciklama) {
  const bos = h('div', { class: 'bos-durum' },
    h('div', { class: 'buyuk' }, ikon(hedef === 'panel' ? 'panel' : 'nabiz')),
    h('b', { text: 'Önce sunucuya bağlanın' }),
    h('span', { text: aciklama }),
    dugme('Bağlantıya git', 'fis', 'birincil', () => git('baglanti')));
  const adresEl = h('div', { class: 'adres' }, ikon('kilit'), h('span', { text: adres() }));
  el.append(
    h('div', { class: 'gomulu-cubuk' }, adresEl,
      dugme('Yenile', 'yenile', '', () => cagir('gomuluYenile')),
      dugme('Tarayıcıda aç', 'dis', '', () => cagir('gomuluTarayici', { hedef }))),
    h('div', { class: 'gomulu-alan' }, bos));
  el.bosDurum = () => { bos.style.display = D.baglanti === 'bagli' ? 'none' : ''; adresEl.lastChild.textContent = adres(); };
  el.bosDurum();
}

// ------------------------------------------------------------------ GENEL BAKIŞ
const G = {};
function genelKur(el) {
  G.serit = h('div', { class: 'serit mb' });
  G.kpi = {
    gece: kpiKart('Gece yedeği', 'veritabani', 'mavi'),
    esitleme: kpiKart('Son eşitleme', 'esitle', ''),
    disk: kpiKart('Ana sunucu disk', 'disk', ''),
    kip: kpiKart('Yedek sunucu', 'sunucu', ''),
  };
  G.topoloji = h('div', { class: 'topoloji' });
  G.siteler = h('div');
  G.ana = h('dl', { class: 'ayrinti' });
  G.yedek = h('dl', { class: 'ayrinti' });
  G.cipler = h('div', { class: 'cipler' });
  G.zaman = h('span', { class: 'sag' });
  G.sitesZaman = h('span', { class: 'sag' });
  el.append(h('div', { class: 'giris' },
    G.serit,
    h('div', { class: 'izgara-4 mb' }, ...Object.values(G.kpi).map(k => k.el)),
    h('div', { class: 'izgara-2 mb', style: 'grid-template-columns:1.45fr 1fr' },
      h('div', { class: 'kart isik' }, h('h3', {}, ikon('bulut'), 'Trafik akışı', G.zaman), G.topoloji),
      h('div', { class: 'kart kalkar' }, h('h3', {}, ikon('dunya'), 'Canlı siteler', G.sitesZaman), G.siteler)),
    h('div', { class: 'izgara-2' },
      h('div', { class: 'kart kalkar' }, h('h3', {}, ikon('sunucu'), AYAR.ana()), G.ana),
      h('div', { class: 'kart kalkar' }, h('h3', {}, ikon('kalkan'), AYAR.yedek()), G.yedek, h('div', { class: 'ayrac' }), G.cipler))));
  G.topoloji.innerHTML = TOPOLOJI_SVG;
  genelCiz();
}
function kpiKart(baslik, ikonAd, renk) {
  const deger = h('div', { class: 'deger iskelet', text: '00' });
  const alt = h('div', { class: 'alt iskelet', text: 'yükleniyor' });
  const cubuk = h('div', { class: 'cubuk' }, h('i'));
  const el = h('div', { class: `kart kpi kalkar ${renk}` }, h('h3', { text: baslik }), h('div', { class: 'ikon-kutu' }, ikon(ikonAd)), deger, alt, cubuk);
  return { el, deger, alt, cubuk, renk(r) { el.className = `kart kpi kalkar ${r}`; } };
}
const TOPOLOJI_SVG = `
<svg viewBox="0 0 640 250">
  <defs><linearGradient id="egimHat" x1="0" x2="1"><stop offset="0" stop-color="#818cf8"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs>
  <path id="hKull" class="hat" d="M120 125 H250"/>
  <path id="hHet" class="hat" d="M370 115 C430 115 440 55 500 55"/>
  <path id="hYed" class="hat" d="M370 135 C430 135 440 195 500 195"/>
  <path id="hEs" class="hat" d="M560 80 V170"/>
  <path class="akis trafik acik" d="M120 125 H250"/>
  <path id="aHet" class="akis trafik" d="M370 115 C430 115 440 55 500 55"/>
  <path id="aYed" class="akis trafik" d="M370 135 C430 135 440 195 500 195"/>
  <path id="aEs" class="akis esitleme" d="M560 80 V170"/>
  <circle class="paket" r="3.5"><animateMotion dur="1.6s" repeatCount="indefinite"><mpath href="#hKull"/></animateMotion></circle>
  <circle id="pHet" class="paket" r="3.5" opacity="0"><animateMotion dur="1.6s" begin=".8s" repeatCount="indefinite"><mpath href="#hHet"/></animateMotion></circle>
  <circle id="pYed" class="paket" r="3.5" opacity="0"><animateMotion dur="1.6s" begin=".8s" repeatCount="indefinite"><mpath href="#hYed"/></animateMotion></circle>
  <g class="dugum" id="nKull"><rect x="10" y="97" width="110" height="56" rx="14"/><text x="65" y="122" text-anchor="middle">Müşteriler</text><text class="k" x="65" y="140" text-anchor="middle" id="tKull">siteler</text></g>
  <g class="dugum canli" id="nCf"><rect x="250" y="92" width="120" height="66" rx="16"/><text x="310" y="120" text-anchor="middle">DNS / CDN</text><text class="k" x="310" y="139" text-anchor="middle" id="tCf">yönlendirme</text></g>
  <g class="dugum" id="nHet"><rect x="500" y="22" width="130" height="62" rx="15"/><text x="565" y="49" text-anchor="middle" id="aHetAd">Ana sunucu</text><text class="k" x="565" y="67" text-anchor="middle" id="tHet"></text></g>
  <g class="dugum" id="nYed"><rect x="500" y="166" width="130" height="62" rx="15"/><text x="565" y="193" text-anchor="middle"id="aYedAd">Yedek sunucu</text><text class="k" x="565" y="211" text-anchor="middle" id="tYed"></text></g>
  <text class="etiket" x="572" y="129" id="tEs">eşitleme</text>
</svg>`;
function genelDurum() {
  const d = D.durum;
  if (!d && D.durumHata === 'PAROLA') return { s: 'uyari', b: 'Önce bağlanın', a: 'Sunucu durumunu okumak için anahtar parolanızla bağlanın.', i: 'kilit', parola: true };
  if (!d) return D.durumHata ? { s: 'uyari', b: 'Durum okunamadı', a: D.durumHata, i: 'uyari' } : { s: '', b: 'Durum okunuyor…', a: 'İki sunucuya da SSH ile soruluyor', i: 'yukleniyor' };
  const y = d.yedek?.yedek_sunucu, kip = y?.kip, dns = y?.dns ? Object.values(y.dns) : [];
  if (y?.bakim) return { s: 'uyari', b: 'Geçiş sürüyor — yedek sunucu bakımda', a: 'Veri aktarılırken siteler kısa süre bakım sayfası gösterebilir.', i: 'yukleniyor' };
  if (kip === 'etkin') return { s: 'uyari', b: 'Canlı hizmet YEDEK sunucuda', a: 'Devralındı. Ana sunucu düzelince "Ana sunucuya geri dön" ile dönün.', i: 'kalkan' };
  if (dns.length && dns.some(x => x !== 'ana')) return { s: 'kotu', b: 'Dikkat: DNS karışık', a: Object.entries(y.dns).map(([k, v]) => `${k} → ${v}`).join(' · '), i: 'uyari' };
  if (!d.ana) return { s: 'kotu', b: 'Ana sunucuya ulaşılamıyor', a: (d.anaHata || '') + ' — gerekirse Yedek & Geçiş\'ten yedeğe geçin.', i: 'uyari' };
  if (kip === 'edilgin') {
    const son = y?.son_basari?.yas_dk;
    if (son > 45) return { s: 'uyari', b: `Yedek ${son} dakikadır eşitlenmedi`, a: 'Canlı hizmet ana sunucuda; eşitlemeyi denetleyin.', i: 'uyari' };
    return { s: 'iyi', b: 'Her şey yolunda', a: 'Canlı hizmet ana sunucuda · yedek sunucu hazır ve güncel', i: 'kalkan' };
  }
  return { s: 'uyari', b: 'Canlı: ana sunucu · yedek sunucu okunamadı', a: d.yedekHata || 'Yedek sunucuya ulaşılamadı.', i: 'uyari' };
}
function seritCiz(el, sagda) {
  const g = genelDurum();
  el.className = `serit ${g.s} ${el.classList.contains('mb') ? 'mb' : ''}`;
  const ik = h('div', { class: 'serit-ikon' }, ikon(g.i));
  if (g.i === 'yukleniyor') ik.querySelector('svg').style.animation = 'don 1s linear infinite';
  const ekler = g.parola ? [dugme('Bağlan', 'fis', 'birincil', () => girisAc())] : (sagda || []);
  el.replaceChildren(ik, h('div', {}, h('b', { text: g.b }), h('span', { text: g.a })), h('div', { class: 'sag' }, ...ekler));
}
function dl(el, satirlar) {
  el.replaceChildren(...satirlar.flatMap(([k, v, renk]) => [h('dt', { text: k }), h('dd', { text: v ?? '—', style: renk ? `color:var(--${renk})` : null })]));
}
function genelCiz() {
  if (!G.serit) return;
  const yenile = dugme('Yenile', 'yenile', '', e => bekle(e.currentTarget, () => Promise.all([durumOku(true), sitelerOku()])));
  seritCiz(G.serit, [yenile]);
  const d = D.durum, het = d?.ana, ys = d?.yedek?.yedek_sunucu;
  const yuk = D.durumYukleniyor && !d;
  for (const k of Object.values(G.kpi)) { k.deger.classList.toggle('iskelet', yuk); k.alt.classList.toggle('iskelet', yuk); }
  G.zaman.textContent = d?.zaman ? `güncellendi ${d.zaman}` : '';
  if (!d) { if (!yuk) for (const k of Object.values(G.kpi)) { k.deger.textContent = '—'; k.alt.textContent = 'veri yok'; } return; }

  // KPI: gece yedeği
  const g = het?.gece_yedegi, gy = g?.son_bilgi?.yas_dk;
  if (g) {
    if (gy != null && gy < 60) sayiyaSay(G.kpi.gece.deger, gy, 900, ' dk'); else G.kpi.gece.deger.textContent = gy == null ? '—' : `${Math.floor(gy / 60)} sa`;
    G.kpi.gece.alt.textContent = `${g.son_boyut_mb ?? '?'} MB · ${g.adet ?? '?'} kopya · ${/success|tamam/i.test(g.sonuc || '') ? 'başarılı' : (g.sonuc ?? '?')}`;
    G.kpi.gece.renk(gy != null && gy < 1560 && /tamam|ok|success|basar|başar/i.test(g.sonuc || 'tamam') ? 'yesil' : 'sari');
    G.kpi.gece.cubuk.firstChild.style.width = Math.max(4, 100 - Math.min(100, (gy || 0) / 14.4)) + '%';
  } else { G.kpi.gece.deger.textContent = '—'; G.kpi.gece.alt.textContent = d.anaHata || 'veri yok'; G.kpi.gece.renk('kirmizi'); }
  // KPI: eşitleme
  const es = ys?.son_basari?.yas_dk;
  if (ys) {
    sayiyaSay(G.kpi.esitleme.deger, es ?? 0, 900, ' dk');
    G.kpi.esitleme.alt.textContent = ys.esitleme_calisiyor ? 'şu an eşitleniyor…' : `önce${ys.sonraki_tur ? ' · sonraki ' + ys.sonraki_tur : ''}`;
    G.kpi.esitleme.renk(es == null ? 'sari' : es <= 20 ? 'yesil' : es <= 45 ? 'sari' : 'kirmizi');
    G.kpi.esitleme.cubuk.className = 'cubuk' + (es > 45 ? ' kirmizi' : es > 20 ? ' sari' : '');
    G.kpi.esitleme.cubuk.firstChild.style.width = Math.min(100, ((es ?? 0) / 15) * 100) + '%';
  } else { G.kpi.esitleme.deger.textContent = '—'; G.kpi.esitleme.alt.textContent = d.yedekHata || 'ulaşılamıyor'; G.kpi.esitleme.renk('sari'); }
  // KPI: disk
  const disk = het?.disk;
  if (disk) {
    sayiyaSay(G.kpi.disk.deger, disk.dolu_yuzde ?? 0, 900, '%');
    G.kpi.disk.alt.textContent = `${disk.bos_gb ?? '?'} GB boş`;
    const p = disk.dolu_yuzde ?? 0;
    G.kpi.disk.renk(p < 70 ? 'yesil' : p < 85 ? 'sari' : 'kirmizi');
    G.kpi.disk.cubuk.className = 'cubuk' + (p >= 85 ? ' kirmizi' : p >= 70 ? ' sari' : '');
    G.kpi.disk.cubuk.firstChild.style.width = p + '%';
  } else { G.kpi.disk.deger.textContent = '—'; G.kpi.disk.alt.textContent = 'okunamadı'; G.kpi.disk.renk('kirmizi'); }
  // KPI: yedek kip
  if (ys) {
    G.kpi.kip.deger.textContent = ys.bakim ? 'BAKIM' : (ys.kip || '?').toLocaleUpperCase('tr-TR');
    G.kpi.kip.alt.textContent = `${ys.db_sayisi ?? '?'} veritabanı · tünel ${ys.tunel_baglayici ?? 0} bağlayıcı`;
    G.kpi.kip.renk(ys.kip === 'edilgin' ? 'yesil' : 'sari');
    G.kpi.kip.cubuk.firstChild.style.width = (ys.tunel_baglayici > 0 ? 100 : 15) + '%';
  } else { G.kpi.kip.deger.textContent = '—'; G.kpi.kip.alt.textContent = 'ulaşılamıyor'; G.kpi.kip.renk('sari'); }

  // topoloji
  const svg = G.topoloji;
  const dnsTunel = ys?.dns && Object.values(ys.dns).some(v => v !== 'ana');
  const tumTunel = ys?.dns && Object.values(ys.dns).every(v => v !== 'ana');
  const hetCanli = !!het && !tumTunel;
  $('#aHet', svg).classList.toggle('acik', hetCanli); $('#pHet', svg).setAttribute('opacity', hetCanli ? 1 : 0);
  $('#aYed', svg).classList.toggle('acik', !!dnsTunel); $('#pYed', svg).setAttribute('opacity', dnsTunel ? 1 : 0);
  $('#aEs', svg).classList.toggle('acik', ys?.kip === 'edilgin' && !!ys?.ana_baglanti);
  $('#nHet', svg).setAttribute('class', 'dugum ' + (het ? (hetCanli ? 'canli' : '') : 'kapali'));
  $('#nYed', svg).setAttribute('class', 'dugum ' + (ys ? (dnsTunel ? 'canli' : ys.tunel_baglayici > 0 ? '' : 'uyari') : 'kapali'));
  $('#tHet', svg).textContent = het ? (hetCanli ? 'CANLI' + (D.ayar.AnaAltEtiket ? ' · ' + D.ayar.AnaAltEtiket : '') : 'beklemede') : 'ULAŞILAMIYOR';
  $('#aHetAd', svg).textContent = D.ayar.AnaEtiket || 'Ana sunucu'; $('#aYedAd', svg).textContent = D.ayar.YedekEtiket || 'Yedek sunucu';
  $('#tKull', svg).textContent = `${(D.ayar.Siteler || []).length} site`;
  $('#tYed', svg).textContent = ys ? (dnsTunel ? 'CANLI · yedek' : `hazır · ${ys.tunel_baglayici ?? 0} tünel`) : 'ulaşılamıyor';
  $('#tEs', svg).textContent = ys ? `eşitleme · ${yas(es)}` : 'eşitleme · ?';

  dl(G.ana, het ? [
    ['Durum', 'çalışıyor', 'yesil'],
    ['Son gece yedeği', g ? `${g.son ?? '—'} · ${yas(gy)}` : '—'],
    ['Boyut / kopya', g ? `${g.son_boyut_mb ?? '?'} MB · ${g.adet ?? '?'} adet` : '—'],
    ['Bütünlük', g?.butunluk === true ? 'doğrulandı (SHA256SUMS)' : g?.butunluk === false ? 'HATALI' : (g?.butunluk ?? '—'), g?.butunluk === false ? 'kirmizi' : g?.butunluk === true ? 'yesil' : null],
    ['Zamanlayıcı', g ? `${g.zamanlayici ?? '?'}${g.sonraki ? ' · sonraki ' + g.sonraki : ''}` : '—'],
    ['Disk', disk ? `%${disk.dolu_yuzde} dolu · ${disk.bos_gb} GB boş` : '—'],
  ] : [['Durum', 'ULAŞILAMIYOR', 'kirmizi'], ['Ayrıntı', d.anaHata || '—']]);
  dl(G.yedek, ys ? [
    ['Kip', (ys.bakim ? 'BAKIM · ' : '') + (ys.kip || '?').toLocaleUpperCase('tr-TR'), ys.kip === 'edilgin' ? 'yesil' : 'sari'],
    ['Son eşitleme', yas(es) + (ys.son_hata && (!ys.son_basari || ys.son_hata.yas_dk < es) ? ' · son turda HATA' : '')],
    ['Sonraki tur', ys.sonraki_tur || '—'],
    ['Veritabanı', ys.db_sayisi ?? '—'],
    ['Disk', d.yedek?.disk ? `%${d.yedek.disk.dolu_yuzde} dolu` : '—'],
  ] : [['Durum', 'ULAŞILAMIYOR', 'sari'], ['Ayrıntı', d.yedekHata || 'Yedek sunucuya ulaşılamadı']]);
  const cipler = [];
  if (ys) {
    cipler.push(cip(`Tünel ${ys.tunel_servis || '?'}`, ys.tunel_servis === 'active' && ys.tunel_baglayici > 0 ? 'iyi' : 'kotu'));
    cipler.push(cip(`Ana sunucu bağlantısı ${ys.ana_baglanti ? 'açık' : 'yanıtsız'}`, ys.ana_baglanti ? 'iyi' : 'uyari'));
    cipler.push(cip(`Eşitleme ${ys.zamanlayici || '?'}`, ys.zamanlayici === 'enabled' || ys.zamanlayici === 'active' ? 'iyi' : 'uyari'));
    for (const [k, v] of Object.entries(ys.uygulamalar || {})) cipler.push(cip(`${k} ${v}`, v === 'active' ? 'iyi' : ys.kip === 'edilgin' ? '' : 'kotu'));
    for (const [k, v] of Object.entries(ys.dns || {})) cipler.push(cip(`${k} → ${v}`, v === 'ana' ? '' : 'uyari'));
  }
  G.cipler.replaceChildren(...cipler);
}
function cip(metin, sinif) {
  const n = h('span', { class: 'nokta ' + (sinif === 'iyi' ? 'yesil-nokta' : sinif === 'kotu' ? 'kirmizi-nokta' : sinif === 'uyari' ? 'sari-nokta' : '') });
  return h('span', { class: 'cip ' + (sinif || '') }, n, metin);
}
function sitelerCiz() {
  if (!G.siteler) return;
  if (!D.siteler) { G.siteler.replaceChildren(...[1, 2, 3, 4].map(() => h('div', { class: 'site-satir' }, h('span', { class: 'nokta' }), h('span', { class: 'ad iskelet', text: 'yükleniyor' }), h('div', { class: 'gecikme' }), h('span', { class: 'ms iskelet', text: '00' })))); return; }
  G.siteler.replaceChildren(...D.siteler.map(s => {
    const ok = s.kod >= 200 && s.kod < 400;
    const bar = h('i', { style: `background:var(--${ok ? (s.ms < 600 ? 'yesil' : 'sari') : 'kirmizi'})` });
    setTimeout(() => bar.style.width = (ok ? Math.max(6, Math.min(100, s.ms / 12)) : 100) + '%', 60);
    return h('div', { class: 'site-satir' }, h('span', { class: 'nokta ' + (ok ? 'yesil-nokta' : 'kirmizi-nokta') }),
      h('span', { class: 'ad', text: s.ad, title: ok ? `HTTP ${s.kod}` : 'ulaşılamıyor' }), h('div', { class: 'gecikme' }, bar),
      h('span', { class: 'ms', text: ok ? `${s.ms} ms` : (s.kod ? `HTTP ${s.kod}` : 'yanıt yok') }));
  }));
  G.sitesZaman.textContent = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  const kotu = D.siteler.some(s => !(s.kod >= 200 && s.kod < 400));
  $('.menu-oge[data-id="genel"] .rozet').classList.toggle('var', kotu);
}

// ------------------------------------------------------------------ durum okuma
let durumSozu = null;
async function durumOku(sessiz, parola) {
  if (durumSozu) return durumSozu;
  if (!D.ayar.SshAnahtari) { D.durumHata = 'Önce Bağlantı sayfasında bir SSH anahtarı seçin.'; tumunuCiz(); return; }
  D.durumYukleniyor = true; tumunuCiz();
  durumSozu = (async () => {
    // iki sunucu ayrı ayrı sorulur; hangisi önce yanıt verirse ekrana hemen düşer
    const yeni = { ana: D.durum?.ana ?? null, yedek: D.durum?.yedek ?? null, anaHata: null, yedekHata: null, zaman: D.durum?.zaman ?? null };
    if (!yeni.ana) yeni.anaHata = 'okunuyor…';
    if (!yeni.yedek) yeni.yedekHata = 'okunuyor…';
    const tek = async hedef => {
      try { const r = await cagir('durumTek', { hedef, parola: parola || '' }); yeni[hedef] = r.veri; yeni[hedef + 'Hata'] = r.hata; }
      catch (e) { yeni[hedef] = null; yeni[hedef + 'Hata'] = e.message; }
      yeni.zaman = new Date().toLocaleTimeString('tr-TR');
      if (yeni.ana || yeni.yedek) { D.durum = { ...yeni }; D.durumHata = null; }
      tumunuCiz();
    };
    try {
      await Promise.all([tek('ana'), tek('yedek')]);
      const yetki = !yeni.ana && !yeni.yedek && /kabul edilmedi/.test((yeni.anaHata || '') + (yeni.yedekHata || ''));
      if (yetki) { D.durum = null; D.durumHata = 'PAROLA'; if (!sessiz) girisAc(); }
      else if (!yeni.ana && !yeni.yedek) { D.durum = { ...yeni }; D.durumHata = null; }
      else if (!sessiz && yeni.ana) bildir('bilgi', 'Durum güncellendi', yeni.zaman, 2500);
    } finally { D.durumYukleniyor = false; durumSozu = null; tumunuCiz(); }
  })();
  return durumSozu;
}
async function parolaIste() {
  const p = parolaGirdisi('anahtar parolası');
  const ok = await modal({ baslik: 'SSH anahtar parolası', ikonAd: 'kilit', metin: `Sunucuların durumunu okumak için ${(D.ayar.SshAnahtari || '').split('\\').pop()} anahtarının parolası. Bağlantı sayfasında "Bağlan" derken girdiğiniz parola ile aynıdır; yalnız bellekte tutulur.`, govde: alan('Parola', p.kutu), onayMetni: 'Oku' });
  if (ok) durumOku(false, p.girdi.value);
}
async function sitelerOku() { try { D.siteler = await cagir('siteler'); } catch { } sitelerCiz(); }
function tumunuCiz() { genelCiz(); yedekCiz(); }

// ------------------------------------------------------------------ YEDEK & GEÇİŞ
const Y = {};
function yedekKur(el) {
  Y.serit = h('div', { class: 'serit mb' });
  Y.esitlemeBilgi = h('dl', { class: 'ayrinti' });
  const adimlar = list => h('ol', {}, ...list.map(x => h('li', { text: x })));
  const devral = dugme('YEDEĞE GEÇ', 'kalkan', 'tehlike', async () => {
    const ok = await modal({
      baslik: 'Canlı hizmeti yedek sunucuya al', ikonAd: 'uyari', tehlike: true, onaySinif: 'tehlike', onayMetni: 'Yedeğe geç', onayKelime: 'DEVRAL',
      metin: 'Yalnız ana sunucu gerçekten çöktüyse ya da uzun süre ulaşılamıyorsa kullanın.',
      govde: h('ul', {}, ...['Eşitleme durur, son eşitlenen veri canlıya alınır', 'Yedek sunucuda uygulamalar ve zamanlayıcılar açılır', 'Yerel sağlık denetimi geçerse trafik yedeğe çevrilir', 'Bu arada ana sunucuda yazılan veri geri dönüşte kullanılmaz'].map(x => h('li', { text: x })))
    });
    if (ok) isCalistir('devral', 'DEVRAL');
  });
  const geri = dugme('ANA SUNUCUYA GERİ DÖN', 'geri', 'birincil', async () => {
    const ok = await modal({
      baslik: 'Canlı hizmeti ana sunucuya geri al', ikonAd: 'geri', onayMetni: 'Geri dön', onayKelime: 'GERI AL',
      metin: 'Ana sunucu düzeldikten sonra, yedekte birikmiş veriyi ana sunucuya taşıyıp trafiği geri çevirir. Birkaç dakika sürer; o sırada siteler bakım sayfası gösterir.',
      govde: h('ul', {}, ...['Ana sunucudaki mevcut veri güvenlik için dökülür', 'Yedek bakıma alınır, veri ana sunucuya çekilir', 'Ana sunucuda uygulamalar açılır ve sağlık denetlenir', 'Trafik ana sunucuya döner, yedek yeniden edilgin kipe geçer'].map(x => h('li', { text: x })))
    });
    if (ok) isCalistir('geri', 'GERI AL');
  });
  const esitleD = dugme('Şimdi eşitle', 'oynat', 'birincil', () => isCalistir('esitle'));
  const dKuru = dugme('Devral – kuru', 'deney', '', () => isCalistir('devralKuru')), gKuru = dugme('Geri dön – kuru', 'deney', '', () => isCalistir('geriKuru'));
  for (const [d, k] of [[esitleD, 'Esitle'], [dKuru, 'DevralKuru'], [gKuru, 'GeriKuru'], [devral, 'Devral'], [geri, 'Geri']])
    if (!AYAR.komut(k)) { d.disabled = true; d.title = `Ayarlar → Uzak komutlar: "${k}" tanımlı değil`; }
  el.append(h('div', { class: 'giris' },
    Y.serit,
    h('div', { class: 'izgara-2 mb' },
      h('div', { class: 'kart eylem kalkar' },
        h('div', { class: 'ust-satir' }, h('div', { class: 'buyuk-ikon' }, ikon('esitle')), h('div', {}, h('b', { text: 'Eşitleme' }), h('p', { text: 'Yedek sunucu ana sunucudan düzenli aralıklarla salt okunur çeker.' }))),
        Y.esitlemeBilgi,
        h('div', { class: 'dugmeler' }, esitleD, dugme('Durumu yenile', 'yenile', '', e => bekle(e.currentTarget, () => durumOku(false))))),
      h('div', { class: 'kart eylem kalkar' },
        h('div', { class: 'ust-satir' }, h('div', { class: 'buyuk-ikon' }, ikon('deney')), h('div', {}, h('b', { text: 'Kuru deneme' }), h('p', { text: 'Hiçbir şeyi değiştirmeden geçişin bugün yapılabilir olup olmadığını denetler.' }))),
        h('p', { class: 'ince', text: 'Örnek denetimler: eşitleme yaşı, tünel bağlantısı, çekirdek servisler, DNS yönü, ana sunucunun yanıtı.' }),
        h('div', { class: 'dugmeler' }, dKuru, gKuru))),
    h('div', { class: 'bolum-baslik' }, h('h2', { text: 'Geçiş' }), h('span', { class: 'ince', text: 'Her iki işlem de onay kelimesi ister ve adım adım izlenir' })),
    h('div', { class: 'izgara-2' },
      h('div', { class: 'kart eylem tehlikeli' },
        h('div', { class: 'ust-satir' }, h('div', { class: 'buyuk-ikon' }, ikon('kalkan')), h('div', {}, h('b', { text: 'Yedeğe geç (devral)' }), h('p', { text: 'Ana sunucu çöktüğünde canlı hizmeti yedek sunucuya taşır.' }))),
        adimlar(['Denetim', 'Eşitleme durdurulur', 'Uygulamalar açılır', 'Yerel sağlık', 'Trafik yedeğe çevrilir', 'Dış sağlık denetimi']),
        h('div', { class: 'dugmeler' }, devral)),
      h('div', { class: 'kart eylem donus' },
        h('div', { class: 'ust-satir' }, h('div', { class: 'buyuk-ikon' }, ikon('geri')), h('div', {}, h('b', { text: 'Ana sunucuya geri dön' }), h('p', { text: 'Ana sunucu düzelince veriyi geri taşır ve trafiği çevirir.' }))),
        adimlar(['Denetim', 'Güvenlik dökümü', 'Yazım durdurulur (bakım)', 'Veri yedekten ana sunucuya', 'Uygulamalar açılır', 'Trafik geri, yedek edilgin', 'Tam sağlık denetimi']),
        h('div', { class: 'dugmeler' }, geri)))));
  yedekCiz();
}
function yedekCiz() {
  if (!Y.serit) return;
  seritCiz(Y.serit);
  const ys = D.durum?.yedek?.yedek_sunucu;
  dl(Y.esitlemeBilgi, ys ? [
    ['Son başarılı tur', yas(ys.son_basari?.yas_dk), (ys.son_basari?.yas_dk ?? 99) <= 20 ? 'yesil' : 'sari'],
    ['Son hata', ys.son_hata ? yas(ys.son_hata.yas_dk) : 'yok'],
    ['Şu an', ys.esitleme_calisiyor ? 'eşitleniyor…' : 'beklemede'],
    ['Sonraki tur', ys.sonraki_tur || '—'],
  ] : [['Durum', D.durumYukleniyor ? 'okunuyor…' : (D.durum?.yedekHata || (D.durumHata === 'PAROLA' ? 'anahtar parolası gerekiyor' : D.durumHata) || 'bilinmiyor')]]);
}

// ------------------------------------------------------------------ BAĞLANTI
const B = {};
function baglantiKur(el) {
  B.radar = h('div', { class: 'radar' }, h('i', { class: 'cember' }), h('i', { class: 'cember' }), h('i', { class: 'cember' }), h('i', { class: 'tarama' }), h('span', { class: 'dalgalar' }, h('i'), h('i'), h('i')), h('div', { class: 'merkez' }, ikon('guc')));
  B.yazi = h('div', { class: 'durum-yazi' });
  B.sunucu = h('input', { class: 'girdi', value: D.ayar.Sunucu || '', spellcheck: 'false' });
  B.kullanici = h('input', { class: 'girdi', value: D.ayar.Kullanici || 'root', spellcheck: 'false' });
  B.parola = parolaGirdisi('boşsa Enter');
  B.parola.girdi.addEventListener('keydown', e => { if (e.key === 'Enter') B.dugme.click(); });
  B.dugme = dugme('Bağlan', 'fis', 'birincil buyuk tam', baglanTikla);
  B.liste = h('div', { class: 'anahtar-liste' });
  B.term = h('div', { class: 'terminal', style: 'height:230px' });
  el.append(h('div', { class: 'giris izgara-2', style: 'grid-template-columns: 1fr 1.15fr; align-items:start' },
    h('div', { class: 'kart isik' }, B.radar, B.yazi, h('div', { class: 'ayrac' }),
      h('div', { class: 'yigin', style: 'gap:14px' },
        h('div', { class: 'izgara-2', style: 'gap:12px' }, alan('Sunucu', B.sunucu), alan('Kullanıcı', B.kullanici)),
        alan('Anahtar parolası', B.parola.kutu, 'Seçili SSH anahtarının parolası. Yalnız bellekte tutulur, diske yazılmaz.'),
        B.dugme)),
    h('div', { class: 'yigin' },
      h('div', { class: 'kart' }, h('h3', {}, ikon('anahtar'), 'SSH anahtarları', h('span', { class: 'sag' }, dugme('Yeni anahtar', 'arti', 'hayalet', e => bekle(e.currentTarget, anahtarOlustur)))), B.liste),
      h('div', { class: 'kart' }, h('h3', {}, ikon('terminal'), 'Bağlantı günlüğü'), B.term),
      h('div', { class: 'kart' }, h('h3', {}, ikon('dosya'), 'Ayar dosyası'),
        h('p', { class: 'ince', text: 'Sunucular, siteler, uzak komutlar ve ürünler bu dosyadadır: ' + (D.ayarDosyasi || 'ayar.json') }),
        h('div', { class: 'dugmeler' },
          dugme('Aç', 'klasor', '', () => cagir('ayarAc').catch(e => bildir('hata', 'Açılamadı', e.message))),
          dugme('Yeniden yükle', 'yenile', '', async () => { try { await cagir('ayarYenile'); location.reload(); } catch (e) { bildir('hata', 'Yüklenemedi', e.message); } }))))));
  on('gunluk', v => gunluk(v.metin));
  anahtarlariCiz(); baglantiCiz();
}
function gunluk(metin) {
  if (!B.term) return;
  const z = new Date().toLocaleTimeString('tr-TR');
  const sinif = /Bağlandı/.test(metin) ? ' iyi' : /Bağlanılamadı|koptu|kapandı|HATA/i.test(metin) ? ' hata' : '';
  const s = h('div', { class: 'satir zaman' + sinif, text: metin }); s.dataset.z = z;
  B.term.append(s); B.term.scrollTop = B.term.scrollHeight;
}
function anahtarlariCiz() {
  if (!B.liste) return;
  if (!D.anahtarlar.length) { B.liste.replaceChildren(h('div', { class: 'bos', text: 'Bu bilgisayarda SSH anahtarı yok. "Yeni anahtar" ile oluşturun; açık anahtarı sunucu yöneticisine iletin.' })); return; }
  B.liste.replaceChildren(...D.anahtarlar.map(yol => {
    const ad = yol.split('\\').pop();
    const kopyala = dugme('Açık anahtarı kopyala', 'kopya', 'hayalet', async e => { e.stopPropagation(); const ok = await cagir('anahtarKopyala', { yol }).then(() => true, () => false); bildir(ok ? 'iyi' : 'hata', ok ? 'Panoya kopyalandı' : 'Kopyalanamadı', ok ? `${ad}.pub – sunucu yöneticisine iletin` : ''); });
    const el = h('div', { class: 'anahtar-oge' + (yol === D.ayar.SshAnahtari ? ' secili' : ''), onclick: () => { D.ayar.SshAnahtari = yol; anahtarlariCiz(); } },
      h('div', { class: 'ikon' }, ikon('anahtar')), h('div', {}, h('b', { text: ad }), h('small', { text: yol })), kopyala);
    return el;
  }));
}
async function anahtarOlustur() {
  try {
    const r = await cagir('anahtarOlustur');
    D.anahtarlar = await cagir('anahtarlar');
    if (r.yol) D.ayar.SshAnahtari = r.yol;
    anahtarlariCiz(); bildir(r.yol ? 'iyi' : 'uyari', 'SSH anahtarı', r.mesaj, 7000);
  } catch (e) { bildir('hata', 'Anahtar oluşturulamadı', e.message); }
}
async function baglanTikla() {
  if (D.baglanti !== 'kapali') { await cagir('kes'); return; }
  if (!D.ayar.SshAnahtari) { B.liste.classList.add('sallan'); setTimeout(() => B.liste.classList.remove('sallan'), 450); bildir('uyari', 'Anahtar seçin', 'Bağlanmak için listeden bir SSH anahtarı seçin.'); return; }
  try {
    await cagir('baglan', { anahtar: D.ayar.SshAnahtari, sunucu: B.sunucu.value, kullanici: B.kullanici.value, parola: B.parola.girdi.value });
    D.ayar.Sunucu = B.sunucu.value.trim(); D.ayar.Kullanici = B.kullanici.value.trim();
  } catch (e) { B.dugme.classList.add('sallan'); setTimeout(() => B.dugme.classList.remove('sallan'), 450); bildir('hata', 'Bağlanılamadı', e.message, 6000); }
  finally { B.parola.girdi.value = ''; }
}
function baglantiCiz() {
  const d = D.baglanti;
  const hap = $('#baglantiHap');
  hap.className = 'baglanti-hap ' + d;
  hap.querySelector('.metin').textContent = d === 'bagli' ? 'Bağlı · tünel açık' : d === 'baglaniyor' ? 'Bağlanıyor…' : 'Bağlı değil';
  if (B.radar) {
    B.radar.className = 'radar ' + d;
    B.radar.querySelector('.merkez').replaceChildren(ikon(d === 'bagli' ? 'tamam' : 'guc'));
    B.yazi.replaceChildren(h('b', { text: d === 'bagli' ? 'Bağlı' : d === 'baglaniyor' ? 'Bağlanıyor…' : 'Bağlı değil' }),
      h('span', { text: d === 'bagli' ? `${D.ayar.Kullanici}@${D.ayar.Sunucu} · panel ve Netdata tünelden açık` : d === 'baglaniyor' ? 'SSH tüneli kuruluyor' : 'Panel ve Netdata için tünel gerekir' }));
    B.dugme.replaceChildren(ikon(d === 'kapali' ? 'fis' : 'guc'), d === 'kapali' ? 'Bağlan' : 'Bağlantıyı kes');
    B.dugme.className = 'dugme buyuk tam ' + (d === 'kapali' ? 'birincil' : '');
    for (const g of [B.sunucu, B.kullanici, B.parola.girdi]) g.disabled = d !== 'kapali';
  }
  for (const s of Object.values(sayfaEl)) s.bosDurum?.();
}

// ------------------------------------------------------------------ SÜRÜM YAYINLA
const P = {};
function yayinKur(el) {
  const urunler = (D.ayar.Urunler || []).map(u => [u.Kod, u.Ad || u.Kod]);
  P.urunSerbest = urunler.length === 0;
  P.urun = P.urunSerbest ? h('input', { class: 'girdi', placeholder: 'ürün kodu', spellcheck: 'false' }) : segment(urunler, urunler[0][0], u => urunSec(u));
  if (!D.ayar.Yayin) el.append(h('div', { class: 'kart isik mb', style: 'margin-bottom:16px' }, h('h3', {}, ikon('uyari'), 'İmza betiği tanımlı değil'),
    h('p', { class: 'ince', text: 'Ayarlar → Sürüm yayınlama bölümünde imzalama/gönderme betiğini seçin Betik imzala/yayinla argümanlarını alır, parolayı KONSOL_IMZA_PAROLA ortam değişkeninden okur.' })));
  P.mod = segment([['gonder', 'İmzala ve gönder'], ['imzala', 'Yalnız imzala']], 'gonder', () => yayinDugmeCiz());
  P.dosyaAd = h('b', { text: 'Dosya seçilmedi' }); P.dosyaAlt = h('small', { text: 'Kurulum paketini seçin ya da en son paketi bulun' });
  P.dosya = '';
  P.surum = h('input', { class: 'girdi', placeholder: '1.2.3', spellcheck: 'false' });
  P.not = h('textarea', { class: 'girdi', placeholder: 'Müşteriye görünür sürüm notu (isteğe bağlı)' });
  P.zorunlu = h('input', { type: 'checkbox' });
  P.asgari = h('input', { class: 'girdi', placeholder: 'örn. 1.2.0 (isteğe bağlı)', spellcheck: 'false' });
  P.anahtar = h('input', { class: 'girdi', spellcheck: 'false', value: D.ayar.ImzaAnahtari || '' });
  P.parola = parolaGirdisi('imza anahtarının parolası');
  P.sha = h('div', { class: 'sha', title: 'Kopyalamak için tıklayın', text: '—', onclick: () => { if (P.sha.dataset.v) { navigator.clipboard?.writeText(P.sha.dataset.v); bildir('iyi', 'SHA-256 kopyalandı'); } } });
  P.rozet = h('span', { class: 'surum-rozet', text: '—' });
  P.dugme = dugme('İmzala ve sunucuya gönder', 'roket', 'birincil buyuk tam', yayinTikla);
  P.surum.oninput = () => P.rozet.textContent = P.surum.value || '—';
  el.append(h('div', { class: 'giris izgara-2', style: 'grid-template-columns: 1.2fr 1fr; align-items:start' },
    h('div', { class: 'kart' },
      h('h3', {}, ikon('dosya'), 'Paket'),
      h('div', { class: 'yigin', style: 'gap:16px' },
        alan('Ürün', P.urun),
        h('div', { class: 'dosya-kart' }, h('div', { class: 'ikon' }, ikon('dosya')), h('div', { class: 'bilgi' }, P.dosyaAd, P.dosyaAlt),
          h('div', { class: 'dugmeler' }, dugme('En son', 'parilti', '', () => urunSec(urunKodu())), dugme('Seç…', 'klasor', '', async () => { const y = await cagir('dosyaSec', { tur: 'kurulum' }); if (y) dosyaAyarla(y); }))),
        h('div', { class: 'izgara-2', style: 'gap:12px' }, alan('Sürüm', P.surum, 'Dosya adından okunur'), alan('Asgari sürüm', P.asgari)),
        alan('Sürüm notu', P.not),
        h('label', { class: 'anahtar' }, P.zorunlu, h('span', { class: 'yuva' }), h('span', {}, h('b', { text: 'Zorunlu güncelleme' }), h('div', { class: 'ince', text: 'İstemciler bu sürüme geçmeden çalışmaya devam edemez' }))))),
    h('div', { class: 'yigin' },
      h('div', { class: 'kart' }, h('h3', {}, ikon('imza'), 'İmza'),
        h('div', { class: 'yigin', style: 'gap:14px' },
          alan('İmza anahtarı dosyası', h('div', { class: 'girdi-grup' }, P.anahtar, dugme('Seç…', 'klasor', '', async () => { const y = await cagir('dosyaSec', { tur: 'anahtar', baslangic: P.anahtar.value }); if (y) P.anahtar.value = y; }))),
          alan('İmza parolası', P.parola.kutu, 'İşlem bitince bellekten silinir.'),
          alan('Gönderim', P.mod))),
      h('div', { class: 'kart isik' }, h('h3', {}, ikon('kalkan'), 'Özet', h('span', { class: 'sag' }, P.rozet)),
        alan('Dosya SHA-256', P.sha), h('div', { style: 'height:16px' }), P.dugme))));
  urunSec(urunKodu());
}
const urunKodu = () => P.urunSerbest ? P.urun.value.trim() : P.urun.dataset.deger;
async function urunSec(u) {
  try { const r = await cagir('yayinUrun', { urun: u }); if (!P.anahtar.value) P.anahtar.value = r.imzaAnahtari || ''; if (r.dosya) dosyaAyarla(r.dosya); else { bildir('uyari', 'Paket bulunamadı', r.klasor); } } catch (e) { bildir('hata', 'Okunamadı', e.message); }
}
async function dosyaAyarla(yol) {
  P.dosya = yol; P.dosyaAd.textContent = yol.split('\\').pop(); P.dosyaAlt.textContent = 'hesaplanıyor…';
  P.sha.textContent = 'hesaplanıyor…'; P.sha.classList.add('iskelet'); delete P.sha.dataset.v;
  try {
    const b = await cagir('yayinBilgi', { yol });
    if (P.dosya !== yol) return;
    P.surum.value = b.surum || ''; P.rozet.textContent = b.surum || '—';
    P.dosyaAlt.textContent = `${(b.boyut / 1048576).toFixed(1)} MB · ${yol.substring(0, yol.lastIndexOf('\\'))}`;
    P.sha.textContent = b.sha || '—'; P.sha.dataset.v = b.sha || '';
  } catch (e) { P.sha.textContent = 'okunamadı: ' + e.message; }
  finally { P.sha.classList.remove('iskelet'); }
}
function yayinDugmeCiz() {
  const g = P.mod.dataset.deger !== 'imzala';
  P.dugme.replaceChildren(ikon(g ? 'roket' : 'imza'), g ? 'İmzala ve sunucuya gönder' : 'Yalnız imzala');
}
async function yayinTikla() {
  const gonder = P.mod.dataset.deger !== 'imzala', urun = urunKodu(), surum = P.surum.value.trim();
  const sor = (el, m) => { el.classList.add('sallan'); setTimeout(() => el.classList.remove('sallan'), 450); bildir('uyari', 'Eksik bilgi', m); };
  if (!urun) return sor(P.urun, 'Ürün kodunu girin.');
  if (!P.dosya) return sor(P.dosyaAd.closest('.dosya-kart'), 'Kurulum dosyasını seçin.');
  if (!/^\d+(\.\d+){1,3}$/.test(surum)) return sor(P.surum, 'Sürüm noktalı sayılardan oluşmalı (örn. 1.2.3).');
  if (!P.parola.girdi.value) return sor(P.parola.kutu, 'İmza parolasını girin.');
  const ssh = parolaGirdisi('Bağlıysanız boş bırakın');
  const ok = await modal({
    baslik: `${urun} ${surum}`, ikonAd: gonder ? 'roket' : 'imza', onayMetni: gonder ? 'İmzala ve gönder' : 'İmzala',
    metin: gonder ? `İmzalanıp ${D.ayar.Kullanici}@${D.ayar.Sunucu} sunucusuna gönderilecek.` : 'Yalnız imzalanacak; sunucuya bir şey gönderilmez.',
    govde: h('div', {}, h('div', { class: 'sha', style: 'margin-bottom:12px', text: P.dosya.split('\\').pop() + (P.zorunlu.checked ? '  ·  ZORUNLU' : '') }), gonder && !D.parolaVar ? alan('SSH anahtar parolası', ssh.kutu) : null),
  });
  if (!ok) return;
  try {
    const bilgi = await cagir('yayinBaslat', { urun, surum, dosya: P.dosya, not: P.not.value, zorunlu: P.zorunlu.checked, asgari: P.asgari.value, imzaAnahtari: P.anahtar.value, imzaParola: P.parola.girdi.value, gonder, sshParola: ssh.girdi.value });
    Is.baslat(bilgi);
  } catch (e) { bildir('hata', 'Başlatılamadı', e.message, 6000); }
  finally { P.parola.girdi.value = ''; }
}

// ------------------------------------------------------------------ AYARLAR
const A = {};
const KOMUTLAR = [
  ['Durum', 'Ana sunucu durumu', 'Ana sunucuda; son satırı JSON (biçim: ornekler/konsol-durum.sh)', '/usr/local/sbin/konsol-durum'],
  ['YedekDurum', 'Yedek sunucu durumu', 'Yedek sunucuda; yedek_sunucu nesnesi', '/usr/local/sbin/konsol-durum --yedek'],
  ['Esitle', 'Şimdi eşitle', 'Yedek sunucuda; eşitlemeyi başlatır', 'systemctl start --no-block esitle.service'],
  ['DevralKuru', 'Devral – kuru deneme', 'Yedek sunucuda; hiçbir şeyi değiştirmeden denetler', ''],
  ['Devral', 'Devral (yedeğe geç)', 'Yedek sunucuda; onay kelimesi DEVRAL ister', ''],
  ['GeriKuru', 'Geri dön – kuru deneme', 'Ana sunucuda', ''],
  ['Geri', 'Geri dön', 'Ana sunucuda; onay kelimesi GERI AL ister', ''],
];
function girdi(deger, yer, tip) { return h('input', { class: 'girdi', value: deger ?? '', placeholder: yer || '', spellcheck: 'false', type: tip || 'text' }); }
function satirListesi(veri, alanlar, bosMetin) {
  const kutu = h('div', { class: 'satir-liste' });
  const satirlar = [];
  const bos = h('div', { class: 'bos', text: bosMetin });
  function ekle(x = {}) {
    const g = alanlar.map(([k, yer, sec]) => { const i = girdi(x[k], yer); return sec ? h('div', { class: 'girdi-grup' }, i, sec(i)) : i; });
    const oge = { el: null, deger: () => Object.fromEntries(alanlar.map(([k], j) => [k, (g[j].tagName === 'INPUT' ? g[j] : g[j].querySelector('input')).value])) };
    const sil = h('button', { class: 'dugme hayalet ikonlu', type: 'button', title: 'Sil', onclick: () => { oge.el.remove(); satirlar.splice(satirlar.indexOf(oge), 1); bos.hidden = satirlar.length > 0; } }, ikon('cop'));
    oge.el = h('div', { class: 'liste-satir', style: `grid-template-columns: ${alanlar.map(a => a[3] || '1fr').join(' ')} auto` }, ...g, sil);
    satirlar.push(oge); kutu.insertBefore(oge.el, bos); bos.hidden = true;
    return g[0];
  }
  kutu.append(bos);
  (veri || []).forEach(x => ekle(x));
  bos.hidden = satirlar.length > 0;
  return { el: kutu, ekle, degerler: () => satirlar.map(o => o.deger()) };
}
async function ayarlarKur(el) {
  let a;
  try { a = await cagir('ayarOku'); } catch (e) { el.append(h('div', { class: 'kart', text: 'Ayarlar okunamadı: ' + e.message })); return; }
  a = a || {};
  const sayi = (v, yer) => girdi(v, yer, 'number');
  A.sunucu = girdi(a.Sunucu, 'sunucu.ornek.com ya da 203.0.113.10'); A.kullanici = girdi(a.Kullanici || 'root', 'root');
  A.yedek = girdi(a.YedekSunucu, 'isteğe bağlı, ör. 192.168.0.50');
  A.anaEt = girdi(a.AnaEtiket, 'Ana sunucu'); A.anaAlt = girdi(a.AnaAltEtiket, 'isteğe bağlı');
  A.yedEt = girdi(a.YedekEtiket, 'Yedek sunucu'); A.yedAlt = girdi(a.YedekAltEtiket, 'isteğe bağlı');
  A.panelAd = girdi(a.PanelAdi, 'Yönetim Paneli'); A.panelUzak = sayi(a.PanelUzak ?? 8080); A.panelYerel = sayi(a.PanelYerel ?? 18080); A.netdata = sayi(a.NetdataPort ?? 19999);
  A.onek = girdi(a.AnahtarOneki, 'boş = tüm anahtarlar');
  A.siteler = satirListesi(a.Siteler, [['Ad', 'ornek.com', null, '1fr'], ['Adres', 'https://ornek.com/', null, '1.6fr']], 'Henüz site yok. İzlemek istediğiniz adresleri ekleyin.');
  A.komut = {};
  const kom = a.Komutlar || {};
  const komutSatirlari = KOMUTLAR.map(([k, ad, ipucu, ornek]) => { A.komut[k] = girdi(kom[k], ornek || 'boş = düğme pasif'); return alan(ad, A.komut[k], ipucu); });
  const dosyaSecici = (tur, baslik) => i => h('button', { class: 'dugme', type: 'button', title: baslik, onclick: async () => { const y = await cagir('dosyaSec', { tur, baslangic: i.value }); if (y) i.value = y; } }, ikon('klasor'));
  A.urunler = satirListesi(a.Urunler, [['Kod', 'urun-kodu', null, '0.8fr'], ['Ad', 'Görünen ad', null, '1fr'], ['Klasor', 'Kurulum paketleri klasörü', dosyaSecici('klasor', 'Klasör seç'), '1.8fr']], 'Ürün yok: Sürüm Yayınla sayfasında ürün kodu elle yazılır.');
  A.betik = girdi(a.ImzaBetigi, 'imzala.mjs / imzala.cmd'); A.imzaAnahtari = girdi(a.ImzaAnahtari, 'isteğe bağlı');
  A.sonuc = h('div', { class: 'terminal', style: 'height:180px', hidden: true });
  const kaydetD = dugme('Kaydet', 'tamam', 'birincil', e => bekle(e.currentTarget, () => ayarKaydet(false)));
  const deneD = dugme('Kaydet ve dene', 'oynat', '', e => bekle(e.currentTarget, () => ayarKaydet(true)));
  const ornekD = dugme('Örnek betik komutlarını doldur', 'parilti', 'hayalet', () => {
    for (const [k, , , ornek] of KOMUTLAR) if (ornek && !A.komut[k].value) A.komut[k].value = ornek;
    bildir('bilgi', 'Örnek komutlar yazıldı', 'Depodaki ornekler/konsol-durum.sh betiğini sunucunuza kurduğunuzda bu komutlar çalışır.', 7000);
  });
  const ilk = !a.Sunucu;
  el.append(h('div', { class: 'giris yigin', style: 'gap:18px; max-width: 1100px' },
    ilk ? h('div', { class: 'kart isik' }, h('h3', {}, ikon('parilti'), 'Hoş geldiniz'),
      h('ol', { class: 'ince', style: 'margin:0; padding-left:18px; line-height:1.9' },
        h('li', { text: 'Ana sunucunuzun adresini ve SSH kullanıcısını yazıp kaydedin.' }),
        h('li', { text: 'Bağlantı sayfasında bir SSH anahtarı oluşturun; açık anahtarı sunucudaki ~/.ssh/authorized_keys dosyasına ekleyin.' }),
        h('li', { text: 'İsterseniz izlenecek sitelerinizi ekleyin; yanıt süreleri hemen görünür.' }),
        h('li', { text: 'Durum ve yedek bilgileri için depodaki ornekler/konsol-durum.sh betiğini sunucuya kurun, sonra "Örnek betik komutlarını doldur".' }))) : null,
    h('div', { class: 'izgara-2 ayar-izgara', style: 'align-items:start' },
      h('div', { class: 'kart' }, h('h3', {}, ikon('sunucu'), 'Sunucular'),
        h('div', { class: 'yigin', style: 'gap:14px' },
          h('div', { class: 'izgara-2', style: 'gap:12px; grid-template-columns: 1.6fr 1fr' }, alan('Ana sunucu', A.sunucu), alan('SSH kullanıcısı', A.kullanici)),
          alan('Yedek sunucu', A.yedek, 'Boş bırakılırsa yedek bölümleri "tanımlı değil" gösterir.'),
          h('div', { class: 'izgara-2', style: 'gap:12px' }, alan('Ana sunucu adı', A.anaEt), alan('Alt yazı', A.anaAlt)),
          h('div', { class: 'izgara-2', style: 'gap:12px' }, alan('Yedek sunucu adı', A.yedEt), alan('Alt yazı', A.yedAlt)))),
      h('div', { class: 'kart' }, h('h3', {}, ikon('fis'), 'Tünel ve panel'),
        h('div', { class: 'yigin', style: 'gap:14px' },
          alan('Panel adı', A.panelAd, 'Menüde görünen ad'),
          h('div', { class: 'izgara-2', style: 'gap:12px' }, alan('Panel portu (sunucuda)', A.panelUzak, 'Sunucuda 127.0.0.1 üzerinde'), alan('Panel portu (bu bilgisayar)', A.panelYerel)),
          alan('Netdata portu', A.netdata, 'Sunucuda Netdata yoksa Sistem İzleme boş kalır.'),
          alan('SSH anahtar öneki', A.onek, '~\\.ssh içinde yalnız bu önekle başlayan anahtarlar listelenir.')))),
    h('div', { class: 'kart' }, h('h3', {}, ikon('dunya'), 'İzlenen siteler', h('span', { class: 'sag' }, dugme('Site ekle', 'arti', 'hayalet', () => A.siteler.ekle().focus()))), A.siteler.el),
    h('div', { class: 'kart' }, h('h3', {}, ikon('terminal'), 'Uzak komutlar', h('span', { class: 'sag' }, ornekD)),
      h('p', { class: 'ince', style: 'margin:0 0 14px', text: 'Sunucuda SSH ile çalışan sabit komutlar. Boş bırakılan işin düğmesi pasif olur. Komutlar yalnız bu bilgisayarda saklanır.' }),
      h('div', { class: 'izgara-2 ayar-izgara', style: 'gap:14px' }, ...komutSatirlari)),
    h('div', { class: 'kart' }, h('h3', {}, ikon('roket'), 'Sürüm yayınlama', h('span', { class: 'sag' }, dugme('Ürün ekle', 'arti', 'hayalet', () => A.urunler.ekle().focus()))),
      h('div', { class: 'yigin', style: 'gap:14px' },
        A.urunler.el,
        h('div', { class: 'izgara-2', style: 'gap:12px' },
          alan('İmza betiği', h('div', { class: 'girdi-grup' }, A.betik, dosyaSecici('betik', 'Betik seç')(A.betik)), '.mjs/.js Node ile, .cmd/.bat/.exe doğrudan çalışır. Boşsa Sürüm Yayınla kapalı.'),
          alan('Varsayılan imza anahtarı', h('div', { class: 'girdi-grup' }, A.imzaAnahtari, dosyaSecici('anahtar', 'Anahtar seç')(A.imzaAnahtari)))))),
    h('div', { class: 'kart isik' },
      h('div', { class: 'dugmeler', style: 'justify-content:flex-start' }, kaydetD, deneD,
        h('span', { class: 'ince', style: 'margin-left:auto', text: D.ayarDosyasi || '' })),
      A.sonuc)));
}
function ayarTopla() {
  const n = i => i.value === '' ? 0 : Number(i.value);
  return {
    Sunucu: A.sunucu.value, Kullanici: A.kullanici.value, YedekSunucu: A.yedek.value,
    AnaEtiket: A.anaEt.value, AnaAltEtiket: A.anaAlt.value, YedekEtiket: A.yedEt.value, YedekAltEtiket: A.yedAlt.value,
    PanelAdi: A.panelAd.value, PanelUzak: n(A.panelUzak), PanelYerel: n(A.panelYerel), NetdataPort: n(A.netdata), AnahtarOneki: A.onek.value,
    Siteler: A.siteler.degerler(), Urunler: A.urunler.degerler(),
    Komutlar: Object.fromEntries(KOMUTLAR.map(([k]) => [k, A.komut[k].value])),
    ImzaBetigi: A.betik.value, ImzaAnahtari: A.imzaAnahtari.value, PaketKlasoru: D.ayar.PaketKlasoru || '',
  };
}
async function ayarKaydet(dene) {
  let b;
  try { b = await cagir('ayarKaydet', { ayar: ayarTopla() }); }
  catch (e) { bildir('hata', 'Kaydedilmedi', e.message, 7000); return; }
  const ilkti = !D.ayar.Sunucu;
  Object.assign(D, { ayar: b.ayar, anahtarlar: b.anahtarlar });
  // menü adları, yayın/yedek sayfaları yeni ayarla yeniden kurulsun
  for (const id of ['genel', 'yedek', 'yayin']) if (kurulan.has(id)) { kurulan.delete(id); sayfaEl[id].replaceChildren(); }
  $(`.menu-oge[data-id="panel"] span`).textContent = D.ayar.PanelAdi || 'Yönetim Paneli';
  D.durum = null; sitelerOku();
  bildir('iyi', 'Ayarlar kaydedildi', ilkti ? 'Şimdi Bağlantı sayfasından anahtar seçip bağlanabilirsiniz.' : '');
  if (!dene) return;
  const t = A.sonuc; t.hidden = false; t.replaceChildren();
  const yaz = (m, sinif) => { t.append(h('div', { class: 'satir' + (sinif ? ' ' + sinif : ''), text: m })); t.scrollTop = t.scrollHeight; };
  if (!D.ayar.SshAnahtari) { yaz('SSH anahtarı seçilmemiş: Bağlantı sayfasında bir anahtar seçin ya da oluşturun.', 'hata'); return; }
  if (!D.parolaVar) yaz('Not: anahtar parolası bellekte değil. Parolalı anahtar kullanıyorsanız önce Bağlantı sayfasından bağlanın.');
  for (const [yedek, ad, komut] of [[false, D.ayar.AnaEtiket || 'Ana sunucu', 'Durum'], [true, D.ayar.YedekEtiket || 'Yedek sunucu', 'YedekDurum']]) {
    if (!AYAR.komut(komut)) { yaz(`${ad}: komut tanımlı değil, atlandı.`); continue; }
    yaz(`${ad}: durum komutu çalıştırılıyor…`);
    try {
      const r = await cagir('durumTek', { hedef: yedek ? 'yedek' : 'ana' });
      if (r?.veri) yaz(`${ad}: TAMAM – ${JSON.stringify(r.veri).slice(0, 300)}`, 'iyi');
      else yaz(`${ad}: ${r?.hata || 'yanıt yok'}`, 'hata');
    } catch (e) { yaz(`${ad}: ${e.message}`, 'hata'); }
  }
  if ((D.ayar.Siteler || []).length) { const s = await cagir('siteler').catch(() => []); for (const x of s || []) yaz(`${x.ad}: ${x.kod || 'yanıt yok'}${x.ms ? ' · ' + x.ms + ' ms' : ''}`, x.kod >= 200 && x.kod < 400 ? 'iyi' : 'hata'); }
}

// ------------------------------------------------------------------ kayıt
const KURUCU = {
  genel: genelKur, yedek: yedekKur, baglanti: baglantiKur, yayin: yayinKur, ayarlar: ayarlarKur,
  panel: el => gomuluSayfa(el, 'panel', () => `http://localhost:${D.ayar.PanelYerel || 18080}`, 'Panel internete kapalı tutulur; yalnız SSH tüneli üzerinden açılır.'),
  sistem: el => gomuluSayfa(el, 'sistem', () => `http://localhost:${D.ayar.NetdataPort || 19999}`, 'Netdata canlı metrikleri SSH tüneli üzerinden gösterilir.'),
};
const GOSTER = { genel: () => { genelCiz(); sitelerCiz(); }, yedek: yedekCiz };

function saatCiz() {
  const s = new Date();
  $('#saat').replaceChildren(h('b', { text: s.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) }), s.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' }));
}
function kilitCiz() {
  const k = $('#kilitDugme');
  k.hidden = !D.parolaVar; k.replaceChildren(ikon('kilit'));
}

async function basla() {
  Is.kur();
  saatCiz(); setInterval(saatCiz, 1000 * 15);
  $('#baglantiHap').onclick = () => D.baglanti === 'kapali' ? girisAc() : git('baglanti');
  $('#kilitDugme').onclick = async () => { await cagir('unut'); bildir('bilgi', 'Parola unutuldu', 'SSH parolası bellekten silindi.'); };
  const eksikse = () => { if (!D.durum?.ana || !D.durum?.yedek) setTimeout(() => durumOku(true), 300); };
  on('baglanti', v => {
    D.baglanti = v.durum; baglantiCiz(); gomuluGuncelle();
    if (v.durum === 'bagli') eksikse();
    Giris.durum?.(v.durum);
  });
  on('parola', v => { D.parolaVar = v.vardir; kilitCiz(); if (v.vardir) eksikse(); });
  try {
    const b = await cagir('baslangic');
    Object.assign(D, { ayarDosyasi: b.ayarDosyasi, ayar: b.ayar, anahtarlar: b.anahtarlar, baglanti: b.baglanti, parolaVar: b.parolaVar, kullanici: b.kullanici });
    $('#makine').textContent = `${b.bilgisayar} · v${b.surum}`;
    if (!D.ayar.SshAnahtari && D.anahtarlar.length === 1) D.ayar.SshAnahtari = D.anahtarlar[0];
  } catch (e) { bildir('hata', 'Başlatılamadı', e.message); }
  menuKur();
  // açılış: Genel Bakış + önünde giriş penceresi (parola tek yerde girilir)
  // tanıtım kipi (yalnız köprü yokken, tarayıcıda): #sayfa=yedek&bagli=1&is=devralKuru
  const demo = !kopru && location.hash.length > 1 ? new URLSearchParams(location.hash.slice(1)) : null;
  const ilk = !D.ayar.Sunucu;
  git(demo?.get('sayfa') || (ilk ? 'ayarlar' : 'genel')); baglantiCiz(); kilitCiz();
  if (demo) {
    if (demo.get('durgun')) {   // ekran görüntüsü için: animasyon yok, bildirim yok
      document.head.append(h('style', { text: '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}.bildirimler{display:none!important}' }));
      setTimeout(seciciTasi, 200); setTimeout(seciciTasi, 1500);
    }
    if (demo.get('bagli')) { yay('baglanti', { durum: 'bagli' }); yay('parola', { vardir: true }); }
    if (demo.get('is')) setTimeout(() => isCalistir(demo.get('is')), 900);
    if (demo.get('giris')) setTimeout(girisAc, 350);
  } else if (!ilk && D.baglanti !== 'bagli') setTimeout(girisAc, 350);
  sitelerOku(); durumOku(true);
  setInterval(sitelerOku, 60_000);
  setInterval(() => { if (!Is.acik || !D.is?.suruyor) durumOku(true); }, 120_000);
}
basla();

// ------------------------------------------------------------------ tarayıcı önizlemesi için örnek veri (köprü yokken)
function ornek(komut, v) {
  const gecikme = ms => new Promise(r => setTimeout(r, ms));
  const t = {
    baslangic: { ayarDosyasi: 'C:\\Users\\ornek\\AppData\\Roaming\\SunucuKonsol\\ayar.json', ayar: { Sunucu: '203.0.113.10', Kullanici: 'root', YedekSunucu: '192.0.2.20', SshAnahtari: 'C:\\Users\\ornek\\.ssh\\konsol_pc', ImzaAnahtari: 'C:\\Belgeler\\imza-anahtari.json', PanelYerel: 18080, NetdataPort: 19999, PanelAdi: 'Yönetim Paneli', AnaEtiket: 'Ana sunucu', AnaAltEtiket: '', YedekEtiket: 'Yedek sunucu', YedekAltEtiket: '', Siteler: ['ornek.com', 'magaza.ornek.com', 'api.ornek.com', 'panel.ornek.net'], Urunler: [{ Kod: 'masaustu', Ad: 'Masaüstü' }, { Kod: 'servis', Ad: 'Servis Aracı' }], Komutlar: { Durum: true, YedekDurum: true, Esitle: true, DevralKuru: true, Devral: true, GeriKuru: true, Geri: true }, Yayin: true }, anahtarlar: ['C:\\Users\\ornek\\.ssh\\konsol_pc'], baglanti: 'kapali', parolaVar: false, surum: '1.0.0', bilgisayar: 'ORNEK-PC', kullanici: 'ornek' },
    durum: { zaman: new Date().toLocaleTimeString('tr-TR'), ana: { disk: { dolu_yuzde: 41, bos_gb: 36 }, gece_yedegi: { adet: 7, son: '2026-01-15_0200', son_bilgi: { yas_dk: 380 }, son_boyut_mb: 312, butunluk: 'tamam', sonuc: 'tamam', zamanlayici: 'active', sonraki: '02:00' } }, yedek: { disk: { dolu_yuzde: 18 }, yedek_sunucu: { kip: 'edilgin', son_basari: { yas_dk: 6 }, zamanlayici: 'enabled', sonraki_tur: '10:30', tunel_servis: 'active', tunel_baglayici: 2, ana_baglanti: true, db_sayisi: 6, uygulamalar: { 'web-api': 'inactive', 'zamanlayici': 'inactive' }, dns: { 'ornek.com': 'ana', 'magaza.ornek.com': 'ana', 'api.ornek.com': 'ana', 'panel.ornek.net': 'ana' } } } },
    siteler: [{ ad: 'ornek.com', kod: 200, ms: 182 }, { ad: 'magaza.ornek.com', kod: 200, ms: 240 }, { ad: 'api.ornek.com', kod: 200, ms: 311 }, { ad: 'panel.ornek.net', kod: 200, ms: 156 }],
    anahtarlar: ['C:\\Users\\ornek\\.ssh\\konsol_pc'],
    yayinUrun: { klasor: 'C:\\cikti', dosya: 'C:\\cikti\\Masaustu_Kurulum_v1.2.3.exe', imzaAnahtari: '' },
    yayinBilgi: { surum: '1.2.3', sha: '9f2c4e1a7b3d5c8e0f1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f70', boyut: 104857600 },
  };
  if (komut === 'is') {
    const isId = 'ornek'; setTimeout(async () => {
      for (const s of ['== 1. Denetim', '  ✓ son eşitleme 6 dk önce', '  ✓ servisler çalışıyor', '== 2. Eşitleme durdurulur', '== 3. Uygulamalar açılır', '== 4. Yerel sağlık', '== 5. Trafik yedeğe çevrilir', '== KURU ÇALIŞMA – hiçbir şey değiştirilmedi']) { await gecikme(140); yay('isSatir', { isId, metin: s }); }
      yay('isBitti', { isId, kod: 0 });
    }, 300);
    return gecikme(200).then(() => ({ isId, baslik: 'Devral – kuru deneme', hedef: 'Yedek sunucu', sunucu: '192.0.2.20' }));
  }
  if (komut === 'ayarOku') return gecikme(150).then(() => ({ ...t.baslangic.ayar, Siteler: t.baslangic.ayar.Siteler.map(s => ({ Ad: s, Adres: 'https://' + s + '/' })), Urunler: [{ Kod: 'masaustu', Ad: 'Masaüstü', Klasor: 'C:\\Derleme\\cikti' }], Komutlar: { Durum: '/usr/local/sbin/konsol-durum', YedekDurum: '/usr/local/sbin/konsol-durum --yedek', Esitle: 'systemctl start --no-block esitle.service', DevralKuru: '', Devral: '', GeriKuru: '', Geri: '' }, ImzaBetigi: 'C:\\Derleme\\imzala.mjs' }));
  if (komut === 'ayarKaydet') return gecikme(300).then(() => t.baslangic);
  if (komut === 'durumTek') return gecikme(600).then(() => ({ veri: v.hedef === 'yedek' ? t.durum.yedek : t.durum.ana, hata: null }));
  if (komut === 'baglan') { setTimeout(() => yay('baglanti', { durum: 'baglaniyor' }), 100); setTimeout(() => yay('baglanti', { durum: 'bagli' }), 1800); return gecikme(100); }
  if (komut === 'kes') { setTimeout(() => yay('baglanti', { durum: 'kapali' }), 100); return gecikme(100); }
  return gecikme(komut === 'durum' ? 1200 : 300).then(() => t[komut] ?? null);
}
