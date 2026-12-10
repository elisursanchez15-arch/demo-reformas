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
