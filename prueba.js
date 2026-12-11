// Enlaces de prueba de 14 días para una empresa concreta.
// El enlace lleva ?empresa=…&zona=…&hasta=AAAA-MM-DD&c=…&k=…
// «k» es una firma corta para que no se pueda alargar la fecha a mano. No es seguridad de verdad
// (el código se ve), solo evita cambios casuales. La demo sigue sin servidor: cada empresa
// prueba en su propio móvil y nada sale de él.

const PRUEBA_SAL = "reformas-gc-1";

function firmaPrueba(txt) {
  let h = 2166136261;
  for (const ch of PRUEBA_SAL + "|" + txt) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

function camposPrueba(empresa, zona, hasta, contacto) {
  return [empresa, zona.join(","), hasta, contacto].join("|");
}

function enlacePrueba(base, { empresa, zona, hasta, contacto }) {
  const p = new URLSearchParams();
  p.set("empresa", empresa);
  if (zona.length) p.set("zona", zona.join(","));
  p.set("hasta", hasta);
  if (contacto) p.set("c", contacto);
  p.set("k", firmaPrueba(camposPrueba(empresa, zona, hasta, contacto)));
  return `${base}?${p.toString()}`;
}

function leerPrueba() {
  let p;
  try { p = new URLSearchParams(location.search); } catch (e) { return null; }
  const ruta = p.get("r");
  if (ruta) {
    const corta = leerCorto(ruta);
    // Se vuelve a mostrar la dirección corta en la barra del navegador.
    try { history.replaceState(null, "", new URL(ruta.replace(/^\/+/, ""), new URL("./", location.href)).href + location.hash); } catch (e) { /* sin historial */ }
    return corta;
  }
  const empresa = (p.get("empresa") || "").trim().slice(0, 60);
  if (!empresa) return null;
  const zonaRaw = (p.get("zona") || "").split(",").map((s) => s.trim()).filter(Boolean);
  const zona = zonaRaw.filter((m) => MUNICIPIOS_GC.includes(m));
  const hastaRaw = p.get("hasta") || "";
  const hasta = /^\d{4}-\d{2}-\d{2}$/.test(hastaRaw) ? hastaRaw : "";
  const contacto = (p.get("c") || "").trim().slice(0, 80);
  const valida = !!hasta && zona.length === zonaRaw.length &&
    p.get("k") === firmaPrueba(camposPrueba(empresa, zonaRaw, hasta, contacto));
  return { empresa, zona, hasta, contacto, valida, id: firmaPrueba(empresa) };
}

/* ---------- Direcciones cortas: dominio.com/nombre-de-la-empresa/codigo ----------
   El código guarda el último día de la prueba, los municipios y una firma, para que no haga falta
   servidor. El nombre sale de la propia dirección (sin tildes). La página 404.html recoge estas
   direcciones y las pasa a la demo como ?r=nombre/codigo. */

const DIA_CERO = Date.UTC(2026, 0, 1);

function slugEmpresa(nombre) {
  return nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
}

function nombreDeSlug(slug) {
  const menores = ["de", "del", "y", "la", "el", "en", "los", "las"];
  return slug.split("-").filter(Boolean)
    .map((w, i) => (i > 0 && menores.includes(w)) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

function codigoCorto(slug, zona, hasta) {
  const [y, m, d] = hasta.split("-").map(Number);
  const dias = Math.round((Date.UTC(y, m - 1, d) - DIA_CERO) / 86400000);
  let mascara = 0;
  zona.forEach((z) => { const i = MUNICIPIOS_GC.indexOf(z); if (i >= 0) mascara |= 1 << i; });
  const firma = parseInt(firmaPrueba(`${slug}|${dias}|${mascara}`), 36) % 16777216;
  return ((BigInt(dias) << 45n) | (BigInt(mascara >>> 0) << 24n) | BigInt(firma)).toString(36);
}

function enlaceCorto(base, { empresa, zona, hasta }) {
  const slug = slugEmpresa(empresa);
  return `${base}${slug}/${codigoCorto(slug, zona, hasta)}`;
}

function leerCorto(ruta) {
  const [slug, cod] = String(ruta).replace(/^\/+|\/+$/g, "").toLowerCase().split("/");
  if (!slug || !/^[a-z0-9-]{1,40}$/.test(slug)) return null;
  const empresa = nombreDeSlug(slug);
  const mala = { empresa, zona: [], hasta: "", contacto: "", valida: false, id: firmaPrueba(slug) };
  if (!cod || !/^[0-9a-z]{1,16}$/.test(cod)) return mala;
  let n = 0n;
  for (const ch of cod) n = n * 36n + BigInt(parseInt(ch, 36));
  const dias = Number(n >> 45n);
  const mascara = Number((n >> 24n) & 0x1FFFFFn);
  const zona = MUNICIPIOS_GC.filter((_, i) => mascara & (1 << i));
  const f = new Date(DIA_CERO + dias * 86400000);
  const hasta = `${f.getUTCFullYear()}-${String(f.getUTCMonth() + 1).padStart(2, "0")}-${String(f.getUTCDate()).padStart(2, "0")}`;
  const valida = codigoCorto(slug, zona, hasta) === cod;
  return { empresa, zona, hasta: valida ? hasta : "", contacto: "", valida, id: firmaPrueba(slug) };
}
