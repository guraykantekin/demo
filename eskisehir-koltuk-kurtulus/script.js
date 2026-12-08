// Demo site: tüm firma bilgileri firma.json'dan gelir.
// HTML'deki metinler aynı verinin sabit kopyasıdır (JS kapalıyken, dosya çift tıklanınca ve link önizlemesinde görünsün diye).

const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// "905019124066" -> "0501 912 40 66"
const telGorunen = (n) => `0${n.slice(2, 5)} ${n.slice(5, 8)} ${n.slice(8, 10)} ${n.slice(10, 12)}`;
// ["A", "B", "C"] -> "A, B ve C"
const listeYaz = (a) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} ve ${a.at(-1)}` : a.join(""));

function degerler(f) {
  return {
    ...f,
    "demo.serit_metni": f.demo?.serit_metni,
    "demo.tasarimci": f.demo?.tasarimci,
    tasarimci_tel: f.demo?.tasarimci_whatsapp && telGorunen(f.demo.tasarimci_whatsapp),
    puan: f.google_puan.toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    yorum: String(f.google_yorum_sayisi),
    bolge: listeYaz(f.hizmet_bolgesi),
    adim_sayisi: String(f.nasil_calisir.length),
  };
}

function linkler(f) {
  return {
    wa: f.whatsapp ? `https://wa.me/${f.whatsapp}?text=${encodeURIComponent(f.whatsapp_mesaj)}` : `tel:${f.telefon_link}`,
    tel: `tel:${f.telefon_link}`,
    harita: f.google_harita_linki,
    tasarimci: `https://wa.me/${f.demo?.tasarimci_whatsapp}`,
  };
}

// Listeyi verinin uzunluğuna getirir: fazla öğeyi siler, eksikse son öğeyi kopyalar (görseliyle birlikte).
function listeDoldur(kutu, veri, doldur) {
  const ogeler = [...kutu.children];
  ogeler.slice(veri.length).forEach((o) => o.remove());
  veri.forEach((v, i) => {
    let o = ogeler[i];
    if (!o) { o = ogeler.at(-1).cloneNode(true); kutu.append(o); ogeler[i] = o; }
    doldur(o, v);
  });
}

function jsonLd(f) {
  return {
    "@context": "https://schema.org",
    "@type": "CleaningService",
    name: f.firma_adi,
    alternateName: f.uzun_ad,
    telephone: f.telefon_link,
    address: { "@type": "PostalAddress", streetAddress: f.adres, addressLocality: f.ilce, addressRegion: f.sehir, addressCountry: "TR" },
    ...(f.konum?.lat != null && { geo: { "@type": "GeoCoordinates", latitude: f.konum.lat, longitude: f.konum.lng } }),
    areaServed: f.hizmet_bolgesi,
    hasMap: f.google_harita_linki,
    ...(f.puan_goster !== false && { aggregateRating: { "@type": "AggregateRating", ratingValue: f.google_puan, reviewCount: f.google_yorum_sayisi, bestRating: 5 } }),
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Hizmetler",
      itemListElement: f.hizmetler.map((h) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: h.ad } })),
    },
  };
}

function uygula(f) {
  const d = degerler(f);
  const l = linkler(f);

  for (const [k, v] of Object.entries(f.renkler || {})) {
    if (k !== "not" && /^#[0-9a-f]{3,8}$/i.test(v)) document.documentElement.style.setProperty(`--${k}`, v);
  }

  listeDoldur($$('[data-list="hizmetler"]')[0], f.hizmetler, (o, h) => {
    o.querySelector('[data-f="ad"]').textContent = h.ad;
    o.querySelector('[data-f="aciklama"]').textContent = h.aciklama;
    // Her kartın "Fiyat sor" butonu o hizmete özel hazır mesajla açılır.
    const svc = o.querySelector("[data-svc-wa]");
    if (svc && !f.whatsapp) {
      svc.href = `tel:${f.telefon_link}`;
      svc.setAttribute("aria-label", `${h.ad} için arayın`);
    } else if (svc) {
      svc.href = `https://wa.me/${f.whatsapp}?text=${encodeURIComponent(`Merhaba, web sitenizden ulaşıyorum. ${h.ad} için fiyat almak istiyorum.`)}`;
      svc.setAttribute("aria-label", `${h.ad} için WhatsApp'tan fiyat sor`);
    }
  });
  const bolgeler = document.querySelector("[data-areas]");
  if (bolgeler && f.hizmet_bolgesi?.length) {
    bolgeler.replaceChildren(...f.hizmet_bolgesi.map((b) => Object.assign(document.createElement("li"), { textContent: b })));
  }
  for (const key of ["nasil_calisir", "neden_biz"]) {
    listeDoldur($$(`[data-list="${key}"]`)[0], f[key], (o, metin) => {
      (o.matches('[data-f="."]') ? o : o.querySelector('[data-f="."]')).textContent = metin;
    });
  }

  $$("[data-f]").forEach((el) => {
    const v = d[el.dataset.f];
    if (v != null && typeof v !== "object") el.textContent = v;
  });
  $$("[data-href]").forEach((el) => { if (l[el.dataset.href]) el.href = l[el.dataset.href]; });
  $$("[data-stars]").forEach((el) => el.style.setProperty("--puan", f.google_puan));
  $$("[data-demo]").forEach((el) => { el.hidden = !f.demo?.aktif; });

  const map = document.querySelector("[data-map]");
  const mapSrc = `https://www.google.com/maps?q=${encodeURIComponent(f.harita_sorgu || f.adres)}&output=embed`;
  if (map.getAttribute("src") !== mapSrc) map.src = mapSrc;
  map.title = `${f.firma_adi} konumu, Google Haritalar`;

  const ilk = f.hizmetler.slice(0, 2).map((h) => h.ad).join(" ve ");
  let title = `${f.firma_adi} | ${f.sehir} ${ilk}`;
  let desc = `${f.sehir} ${f.ilce} bölgesinde ${listeYaz(f.hizmetler.slice(0, 3).map((h) => h.ad.toLocaleLowerCase("tr-TR")))}. Google'da ${d.puan} puan, ${d.yorum} değerlendirme. Fiyat için WhatsApp'tan yazın.`;
  if (f.seo) { title = f.seo.baslik; desc = f.seo.aciklama; }
  document.title = title;
  document.querySelector('meta[name="description"]').content = desc;
  document.querySelector('meta[property="og:title"]').content = title;
  document.querySelector('meta[property="og:description"]').content = desc;
  document.getElementById("ld").textContent = JSON.stringify(jsonLd(f), null, 2);
}

// file:// ile açılınca fetch engellenir; o zaman HTML'deki sabit kopya görünür.
fetch("firma.json", { cache: "no-cache" })
  .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
  .then(uygula)
  .catch((e) => console.info("firma.json okunamadı, sayfadaki sabit metin kullanılıyor:", e));

// Öncesi/Sonrası kaydırıcısı: fare ve dokunmayla sürükleme, klavye için gizli range.
for (const ba of $$("[data-ba]")) {
  const range = ba.querySelector(".ba-range");
  const set = (p) => {
    p = Math.min(100, Math.max(0, p));
    ba.style.setProperty("--pos", `${p}%`);
    range.value = p;
  };
  const fromX = (x) => { const r = ba.getBoundingClientRect(); set(((x - r.left) / r.width) * 100); };
  // Dokunmada sürükleme ancak hareket yataysa başlar; parmak sayfayı dikey kaydırıyorsa tutamak yerinde kalır.
  let bas = null, surukle = false;
  ba.addEventListener("pointerdown", (e) => {
    bas = { x: e.clientX, y: e.clientY };
    surukle = e.pointerType === "mouse";
    ba.setPointerCapture(e.pointerId);
    if (surukle) fromX(e.clientX);
  });
  ba.addEventListener("pointermove", (e) => {
    if (!bas) return;
    const dx = Math.abs(e.clientX - bas.x), dy = Math.abs(e.clientY - bas.y);
    if (!surukle && dx > 6 && dx > dy) surukle = true;
    if (surukle) fromX(e.clientX);
  });
  ba.addEventListener("pointerup", (e) => {
    if (bas && !surukle && Math.abs(e.clientY - bas.y) < 10) fromX(e.clientX); // dokun-bırak
    bas = null;
  });
  ba.addEventListener("pointercancel", () => { bas = null; });
  range.addEventListener("input", () => set(+range.value));
}
