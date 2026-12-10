// Demo de punta a punta: formulario de obra → horquilla de precio → filtro → visita.
// Sin servidor: todo se guarda en localStorage de este navegador.

// Con un enlace de prueba cada empresa tiene sus propios datos, separados de la demo general.
const PRUEBA = leerPrueba();
const STORE_KEY = PRUEBA ? `demoReformas.v1.${PRUEBA.id}` : "demoReformas.v1";

/* ---------- utilidades ---------- */
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));
const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const eur = (n) => `${miles(n)} €`;
const pct = (x) => `${Math.round(x * 100)} %`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function isoLocal(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function fromIso(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }
function fmtDia(s, opts = { weekday: "long", day: "numeric", month: "long" }) {
  return fromIso(s).toLocaleDateString("es-ES", opts);
}
function diasLaborables(n) {
  const out = [];
  const d = new Date(); d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + 1); // como pronto, mañana
  while (out.length < n) {
    const dow = d.getDay();
    const s = isoLocal(d);
    if (dow !== 0 && dow !== 6 && !FESTIVOS.includes(s)) out.push(s);
    d.setDate(d.getDate() + 1);
  }
  return out;
}
function diaAnterior(s) { const d = fromIso(s); d.setDate(d.getDate() - 1); return isoLocal(d); }
function hace(isoTs) {
  const min = Math.round((Date.now() - new Date(isoTs).getTime()) / 60000);
  if (min < 1) return "ahora mismo";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ayer" : `hace ${d} días`;
}
function telLimpio(t) { return String(t || "").replace(/\D/g, "").replace(/^34(?=\d{9}$)/, ""); }
function telValido(t) { return /^[6789]\d{8}$/.test(telLimpio(t)); }
function emailValido(e) { return !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
function uid() { return Math.random().toString(36).slice(2, 10); }

/* ---------- estado ---------- */
let state = cargar();

function cargar() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* datos corruptos: se empieza de cero */ }
  return estadoInicial();
}
function guardar() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* sin almacenamiento: la demo sigue en memoria */ }
}
// Dentro del visor de Claude no se permiten descargas ni confirm(): se adapta la demo.
const EN_MARCO = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
// Confirmación en dos pulsaciones, sin confirm() del navegador.
function confirmar(boton) {
  if (boton.dataset.armado) return true;
  const orig = boton.textContent;
  boton.dataset.armado = "1";
  boton.textContent = "Pulsa otra vez para confirmar";
  setTimeout(() => { if (boton.isConnected) { boton.textContent = orig; delete boton.dataset.armado; } }, 3500);
  return false;
}
function configInicial() {
  const c = structuredClone(CONFIG_EJEMPLO);
  if (PRUEBA && PRUEBA.valida) {
    c.empresa = PRUEBA.empresa;
    if (PRUEBA.zona.length) c.municipios = PRUEBA.zona.slice();
  }
  return c;
}
function estadoInicial() {
  const s = { config: configInicial(), leads: [], vistos: [] };
  s.leads = contactosEjemplo(s.config);
  return s;
}

/* ---------- cálculo de la horquilla ---------- */
function calcular(d, cfg) {
  const t = cfg.precios[d.tipo];
  const pm2 = Number(t.precios[d.calidad]);
  const desglose = [];
  let base = pm2 * d.m2;
  desglose.push([`${d.m2} ${t.unidad} × ${eur(pm2)}/m² (calidad ${CALIDADES[d.calidad].nombre.toLowerCase()})`, base]);
  if (base < t.minimo) {
    desglose.push(["Ajuste al mínimo de este tipo de obra", t.minimo - base]);
    base = Number(t.minimo);
  }
  let total = base;
  for (const op of [ANTIGUEDADES[d.antig], ACCESOS[d.acceso]]) {
    if (op && op.ajuste) {
      const extra = base * op.ajuste;
      desglose.push([`+${pct(op.ajuste)} por ${op.motivo}`, extra]);
      total += extra;
    }
  }
  return {
    min: Math.floor((total * 0.9) / 100) * 100,
    max: Math.ceil((total * 1.15) / 100) * 100,
    centro: Math.round(total),
    desglose,
  };
}

/* ---------- filtro ---------- */
function filtrar(d, h, cfg) {
  const motivos = [];
  const t = cfg.precios[d.tipo];
  const enZona = cfg.municipios.includes(d.municipio);
  const tipoOk = cfg.tiposAtendidos.includes(d.tipo);
  const tamanoOk = h.max >= cfg.obraMinima;
  const pres = PRESUPUESTOS[d.presupuesto];

  motivos.push(enZona
    ? { t: "ok", m: `${d.municipio} está dentro de la zona de trabajo` }
    : { t: "bad", m: `${d.municipio} está fuera de la zona de trabajo` });
  if (!tipoOk) motivos.push({ t: "bad", m: `La empresa no hace «${t.nombre}»` });
  motivos.push(tamanoOk
    ? { t: "ok", m: `Obra por encima del mínimo (${eur(cfg.obraMinima)})` }
    : { t: "bad", m: `Obra por debajo del mínimo de la empresa (${eur(cfg.obraMinima)})` });

  let presOk = true;
  if (pres.max === null) {
    motivos.push({ t: "info", m: "Todavía no sabe cuánto quiere gastar" });
  } else if (pres.max < h.min * (1 - cfg.tolerancia)) {
    presOk = false;
    motivos.push({ t: "warn", m: `Su presupuesto (${pres.nombre.toLowerCase()}) queda por debajo de la horquilla` });
  } else {
    motivos.push({ t: "ok", m: `Su presupuesto (${pres.nombre.toLowerCase()}) es compatible con la horquilla` });
  }
  motivos.push(d.plazo === "mirando"
    ? { t: "info", m: "Dice que solo está mirando precios" }
    : { t: "ok", m: `Quiere empezar: ${PLAZOS[d.plazo].nombre.toLowerCase()}` });

  let estado = "encaja";
  if (!enZona || !tipoOk || !tamanoOk) estado = "no_encaja";
  else if (d.plazo === "mirando") estado = "curioso";
  else if (!presOk) estado = "revisar";

  return { estado, motivos, prioridad: PLAZOS[d.plazo].prioridad };
}

function procesar(d, cfg = state.config) {
  const horquilla = calcular(d, cfg);
  return { ...d, horquilla, ...filtrar(d, horquilla, cfg) };
}

function contactosEjemplo(cfg) {
  const dias = diasLaborables(3);
  const ahora = Date.now();
  const base = (horas) => new Date(ahora - horas * 3600000).toISOString();
  const lista = [
    { nombre: "Laura (ejemplo)", telefono: "600 000 001", email: "", tipo: "bano", m2: 5, calidad: "media",
      antig: "20a40", acceso: "sinAscensor", municipio: "Telde", plazo: "1a3", presupuesto: "5a15",
      descripcion: "Cambiar la bañera por un plato de ducha y alicatar de nuevo.", creado: base(3),
      visita: { fecha: dias[1], hora: "11:30" }, direccion: "Calle de ejemplo, 1 (Telde)" },
    { nombre: "Javier (ejemplo)", telefono: "600 000 002", email: "", tipo: "integral", m2: 90, calidad: "media",
      antig: "mas40", acceso: "ascensor", municipio: "Ingenio", plazo: "3a6", presupuesto: "15a30",
      descripcion: "Piso heredado, quiero reformarlo entero para vivir en él.", creado: base(20) },
    { nombre: "Pedro (ejemplo)", telefono: "600 000 003", email: "", tipo: "cocina", m2: 10, calidad: "alta",
      antig: "menos20", acceso: "casa", municipio: "Las Palmas de Gran Canaria", plazo: "mirando", presupuesto: "nose",
      descripcion: "", creado: base(28) },
    { nombre: "Carmen (ejemplo)", telefono: "600 000 004", email: "", tipo: "pintura", m2: 70, calidad: "basica",
      antig: "mas40", acceso: "ascensor", municipio: "Mogán", plazo: "ya", presupuesto: "menos5",
      descripcion: "Pintar el salón y dos dormitorios.", creado: base(50) },
  ];
  return lista.map((l) => ({ id: uid(), ejemplo: true, consentimiento: true, notas: "", visita: null, ...procesar(l, cfg), ...{ visita: l.visita || null } }));
}

/* ---------- navegación ---------- */
function vistaActual() { return location.hash === "#empresa" ? "empresa" : "cliente"; }
function mostrarVista() {
  const v = vistaActual();
  $("#view-cliente").hidden = v !== "cliente";
  $("#view-empresa").hidden = v !== "empresa";
  document.querySelectorAll(".view-switch a").forEach((a) => a.classList.toggle("active", a.dataset.view === v));
  if (v === "empresa") renderEmpresa(); else renderCliente();
  window.scrollTo(0, 0);
}
function pintarMarca() {
  $("#brand-name").textContent = state.config.empresa;
  document.querySelectorAll(".empresa-nombre").forEach((e) => { e.textContent = state.config.empresa; });
  document.title = `${state.config.empresa} · Presupuesto orientativo (demo)`;
  const nuevos = state.leads.filter((l) => !l.ejemplo && !state.vistos.includes(l.id)).length;
  const b = $("#nuevos-badge");
  b.hidden = nuevos === 0;
  b.textContent = nuevos;
}

/* =========================================================
   VISTA CLIENTE
   ========================================================= */
let draft = nuevoBorrador();
let paso = 1;
let reserva = { fecha: null, hora: null, mostrar: false };
let errores = {};

function nuevoBorrador() {
  return {
    id: null, tipo: null, m2: null, calidad: "media", antig: "20a40", acceso: "ascensor", descripcion: "",
    municipio: "Telde", plazo: null, presupuesto: "nose", nombre: "", telefono: "", email: "",
    consentimiento: false, direccion: "",
  };
}

function progreso(n) {
  return `<div class="progress" aria-hidden="true">${[1, 2, 3, 4].map((i) => `<span class="${i <= n ? "done" : ""}"></span>`).join("")}</div>
          <div class="step-label">Paso ${n} de 4</div>`;
}

function puedeSeguir() {
  if (paso === 1) return !!draft.tipo;
  if (paso === 2) return draft.m2 > 0 && draft.m2 <= 2000 && !!draft.calidad;
  if (paso === 3) return !!draft.municipio && !!draft.plazo && !!draft.presupuesto;
  return true;
}

function opciones(obj, sel) {
  return Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${esc(v.nombre)}</option>`).join("");
}

function renderCliente() {
  const el = $("#view-cliente");
  const cfg = state.config;
  if (paso === 1) {
    el.innerHTML = `<div class="card">
      ${progreso(1)}
      <h1>¿Qué quieres reformar?</h1>
      <p class="lead">Contesta cuatro preguntas y te damos un precio orientativo al momento, sin compromiso.</p>
      <div class="choice-grid">
        ${cfg.tiposAtendidos.map((k) => { const t = cfg.precios[k]; return `
          <label class="choice"><input type="radio" name="tipo" value="${k}" ${draft.tipo === k ? "checked" : ""}>
            <span class="ico" aria-hidden="true">${t.icono}</span><span class="t">${esc(t.nombre)}</span></label>`; }).join("")}
      </div>
      <div class="actions"><span></span><button class="btn btn-primary" data-act="next">Siguiente</button></div>
    </div>`;
  } else if (paso === 2) {
    const t = cfg.precios[draft.tipo];
    el.innerHTML = `<div class="card">
      ${progreso(2)}
      <h1>Cuéntanos cómo es la obra</h1>
      <div class="field"><label for="m2">¿Cuántos metros tiene?</label>
        <div class="m2-row"><input id="m2" type="number" name="m2" min="1" max="2000" inputmode="numeric" value="${draft.m2 ?? ""}"><span>${esc(t.unidad)}</span></div>
        <div class="hint">${esc(t.pista)} Si no lo sabes, pon una cifra aproximada.</div></div>
      <div class="field"><span class="label">¿Qué calidad de acabados buscas?</span>
        <div class="choice-grid cols-3">${Object.entries(CALIDADES).map(([k, c]) => `
          <label class="choice"><input type="radio" name="calidad" value="${k}" ${draft.calidad === k ? "checked" : ""}>
            <span class="t">${c.nombre}</span><span class="d">${c.texto}</span></label>`).join("")}</div></div>
      <div class="row">
        <div class="field"><label for="antig">Antigüedad de la vivienda</label><select id="antig" name="antig">${opciones(ANTIGUEDADES, draft.antig)}</select></div>
        <div class="field"><label for="acceso">Tipo de vivienda</label><select id="acceso" name="acceso">${opciones(ACCESOS, draft.acceso)}</select></div>
      </div>
      <div class="field"><label for="descripcion">¿Algo más que debamos saber? <span class="small">(opcional)</span></label>
        <textarea id="descripcion" name="descripcion" placeholder="Ej.: quiero cambiar la bañera por un plato de ducha">${esc(draft.descripcion)}</textarea></div>
      <div class="actions"><button class="btn" data-act="back">Atrás</button><button class="btn btn-primary" data-act="next">Siguiente</button></div>
    </div>`;
  } else if (paso === 3) {
    el.innerHTML = `<div class="card">
      ${progreso(3)}
      <h1>¿Dónde y cuándo?</h1>
      <div class="field"><label for="municipio">Municipio de la obra</label>
        <select id="municipio" name="municipio">${MUNICIPIOS_GC.map((m) => `<option ${m === draft.municipio ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></div>
      <div class="field"><span class="label">¿Cuándo te gustaría empezar?</span>
        <div class="choice-grid cols-3">${Object.entries(PLAZOS).map(([k, p]) => `
          <label class="choice"><input type="radio" name="plazo" value="${k}" ${draft.plazo === k ? "checked" : ""}><span class="t">${p.nombre}</span></label>`).join("")}</div></div>
      <div class="field"><label for="presupuesto">¿Cuánto tienes pensado gastar, más o menos?</label>
        <select id="presupuesto" name="presupuesto">${opciones(PRESUPUESTOS, draft.presupuesto)}</select>
        <div class="hint">Nos ayuda a proponerte una obra que encaje. No es un compromiso.</div></div>
      <div class="actions"><button class="btn" data-act="back">Atrás</button><button class="btn btn-primary" data-act="next">Siguiente</button></div>
    </div>`;
  } else if (paso === 4) {
    el.innerHTML = `<div class="card">
      ${progreso(4)}
      <h1>¿A nombre de quién?</h1>
      <p class="lead">Te enseñamos el precio en la pantalla siguiente y lo guardamos por si quieres que vayamos a verla.</p>
      <div class="field"><label for="nombre">Nombre</label><input id="nombre" type="text" name="nombre" autocomplete="given-name" value="${esc(draft.nombre)}">
        ${errores.nombre ? `<div class="error">${errores.nombre}</div>` : ""}</div>
      <div class="row">
        <div class="field"><label for="telefono">Teléfono</label><input id="telefono" type="tel" name="telefono" autocomplete="tel" inputmode="tel" value="${esc(draft.telefono)}">
          ${errores.telefono ? `<div class="error">${errores.telefono}</div>` : ""}</div>
        <div class="field"><label for="email">Correo <span class="small">(opcional)</span></label><input id="email" type="email" name="email" autocomplete="email" value="${esc(draft.email)}">
          ${errores.email ? `<div class="error">${errores.email}</div>` : ""}</div>
      </div>
      <div class="field"><label class="check"><input type="checkbox" name="consentimiento" ${draft.consentimiento ? "checked" : ""}>
        <span>Acepto que <span class="empresa-nombre">${esc(cfg.empresa)}</span> use estos datos para darme el precio orientativo y contactarme sobre esta obra.
        <a href="#" data-act="privacidad">Leer el aviso de privacidad</a> <span class="small">(borrador pendiente de revisión legal)</span>.</span></label>
        ${errores.consentimiento ? `<div class="error">${errores.consentimiento}</div>` : ""}</div>
      <div class="actions"><button class="btn" data-act="back">Atrás</button><button class="btn btn-primary" data-act="enviar">Ver mi precio orientativo</button></div>
    </div>`;
  } else if (paso === "resultado") {
    el.innerHTML = renderResultado();
  } else if (paso === "confirmada") {
    el.innerHTML = renderConfirmada();
  }
  actualizarBoton();
}

function actualizarBoton() {
  const b = $('#view-cliente [data-act="next"]');
  if (b) b.disabled = !puedeSeguir();
  const c = $('#view-cliente [data-act="confirmar"]');
  if (c) c.disabled = !(reserva.fecha && reserva.hora && draft.direccion.trim().length >= 5);
}

function leadActual() { return state.leads.find((l) => l.id === draft.id); }

function renderResultado() {
  const cfg = state.config;
  const l = leadActual();
  const t = cfg.precios[l.tipo];
  const nombre = esc(l.nombre.split(" ")[0]);
  let bloque = "";
  if (l.estado === "encaja") {
    bloque = `<div class="notice ok"><h3>Tu obra encaja con lo que hacemos</h3>
      <p>Reserva una visita gratuita: vamos, lo vemos contigo y te damos el presupuesto cerrado.</p></div>${selectorVisita()}`;
  } else if (l.estado === "revisar") {
    bloque = `<div class="notice warn"><h3>Con ese presupuesto puede quedarse corto</h3>
      <p>Puedes probar con otra calidad de acabados, o reservar la visita igualmente y buscamos juntos cómo ajustarlo.</p></div>
      ${reserva.mostrar ? selectorVisita() : `<div class="actions"><button class="btn" data-act="cambiar-calidad">Probar con otra calidad</button>
        <button class="btn btn-primary" data-act="mostrar-reserva">Reservar la visita igualmente</button></div>`}`;
  } else if (l.estado === "curioso") {
    bloque = `<div class="notice info"><h3>Sin prisa: te guardamos esta estimación</h3>
      <p>${l.quiereLlamada ? "Hecho. La empresa te llamará para comentarlo cuando te venga bien." : "Cuando quieras dar el paso, pide que te llamemos y lo vemos."}</p></div>
      <div class="actions"><button class="btn" data-act="reiniciar">Hacer otra prueba</button>
        ${l.quiereLlamada ? "" : `<button class="btn btn-primary" data-act="llamadme">Quiero que me llamen</button>`}</div>`;
  } else {
    const razones = [];
    if (!cfg.municipios.includes(l.municipio)) razones.push(`Ahora mismo no trabajamos en ${esc(l.municipio)}.`);
    if (l.horquilla.max < cfg.obraMinima) razones.push("Para una obra de este tamaño no solemos hacer visita.");
    bloque = `<div class="notice bad"><h3>Esta vez no podemos ayudarte</h3><p>${razones.join(" ")} Gracias por tu tiempo, y te dejamos el precio orientativo por si te sirve.</p></div>
      <div class="actions"><span></span><button class="btn" data-act="reiniciar">Hacer otra prueba</button></div>`;
  }
  return `<div class="card">
    <div class="step-label">Tu precio orientativo</div>
    <h1>${nombre}, esto es lo que suele costar</h1>
    <div class="price-box">
      <div class="label">${esc(t.nombre)} · ${l.m2} ${esc(t.unidad)} · calidad ${CALIDADES[l.calidad].nombre.toLowerCase()}</div>
      <div class="range">${eur(l.horquilla.min)} – ${eur(l.horquilla.max)}</div>
      <p class="note">Calculado con la tabla de precios de ${esc(cfg.empresa)}. El presupuesto final se hace después de ver la obra.</p>
    </div>
    <details class="breakdown"><summary>Cómo se calcula</summary><table>
      ${l.horquilla.desglose.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${eur(v)}</td></tr>`).join("")}
      <tr><td><strong>Estimación central</strong></td><td><strong>${eur(l.horquilla.centro)}</strong></td></tr>
      <tr><td>Margen orientativo (−10 % / +15 %), redondeado</td><td>${eur(l.horquilla.min)} – ${eur(l.horquilla.max)}</td></tr>
    </table></details>
    ${bloque}
  </div>`;
}

function huecoOcupado(fecha, hora, exceptoId) {
  return state.leads.some((l) => l.visita && l.visita.fecha === fecha && l.visita.hora === hora && l.id !== exceptoId);
}

function selectorVisita() {
  const cfg = state.config;
  const dias = diasLaborables(cfg.diasVista);
  const libres = (f) => cfg.horas.filter((h) => !huecoOcupado(f, h, draft.id));
  if (!reserva.fecha || !libres(reserva.fecha).length) reserva.fecha = dias.find((f) => libres(f).length) || null;
  if (reserva.hora && huecoOcupado(reserva.fecha, reserva.hora, draft.id)) reserva.hora = null;
  return `<h2 style="margin-top:1.25rem">Elige día y hora para la visita</h2>
    <div class="days" role="listbox" aria-label="Día de la visita">${dias.map((f) => {
      const d = fromIso(f);
      return `<button class="day ${f === reserva.fecha ? "active" : ""}" data-act="dia" data-fecha="${f}" ${libres(f).length ? "" : "disabled"}>
        <span class="dw">${d.toLocaleDateString("es-ES", { weekday: "short" })}</span>
        <span class="dn">${d.getDate()}</span>
        <span class="dm">${d.toLocaleDateString("es-ES", { month: "short" })}</span></button>`;
    }).join("")}</div>
    <div class="slots">${cfg.horas.map((h) => `<button class="slot ${h === reserva.hora ? "active" : ""}" data-act="hora" data-hora="${h}"
      ${reserva.fecha && !huecoOcupado(reserva.fecha, h, draft.id) ? "" : "disabled"}>${h}</button>`).join("")}</div>
    <div class="field"><label for="direccion">Dirección de la obra</label>
      <input id="direccion" type="text" name="direccion" autocomplete="street-address" placeholder="Calle, número y piso" value="${esc(draft.direccion)}">
      <div class="hint">La visita dura unos 45 minutos. Te recordamos la cita el día antes.</div></div>
    <div class="actions"><button class="btn" data-act="reiniciar">Empezar de nuevo</button>
      <button class="btn btn-primary" data-act="confirmar">Confirmar visita</button></div>`;
}

function renderConfirmada() {
  const l = leadActual();
  const t = state.config.precios[l.tipo];
  return `<div class="card" style="text-align:center">
    <div class="confirm-ico" aria-hidden="true">✅</div>
    <h1>Visita reservada</h1>
    <p class="lead">${esc(cap(fmtDia(l.visita.fecha)))} a las ${l.visita.hora}</p>
    <ul class="summary-list" style="text-align:left">
      <li><span>Obra</span><span>${esc(t.nombre)} · ${l.m2} ${esc(t.unidad)}</span></li>
      <li><span>Dirección</span><span>${esc(l.direccion)}</span></li>
      <li><span>Precio orientativo</span><span>${eur(l.horquilla.min)} – ${eur(l.horquilla.max)}</span></li>
      <li><span>Recordatorio</span><span>WhatsApp el ${esc(fmtDia(diaAnterior(l.visita.fecha), { weekday: "long", day: "numeric" }))}</span></li>
    </ul>
    <p class="small">En esta demo no se envía ningún mensaje.</p>
    <div class="actions" style="justify-content:center">
      ${EN_MARCO ? "" : `<button class="btn" data-act="ics">Añadir a mi calendario</button>`}
      <button class="btn" data-act="reiniciar">Hacer otra prueba</button>
      <button class="btn btn-primary" data-act="ver-ficha">Ver la ficha que recibe la empresa →</button>
    </div>
  </div>`;
}

function validarContacto() {
  errores = {};
  if (draft.nombre.trim().length < 2) errores.nombre = "Escribe tu nombre.";
  if (!telValido(draft.telefono)) errores.telefono = "Escribe un teléfono de 9 cifras.";
  if (!emailValido(draft.email.trim())) errores.email = "Revisa el correo.";
  if (!draft.consentimiento) errores.consentimiento = "Necesitamos tu permiso para guardar estos datos.";
  return Object.keys(errores).length === 0;
}

function guardarLead() {
  const datos = { ...draft, nombre: draft.nombre.trim(), email: draft.email.trim() };
  const previo = leadActual();
  const id = previo ? previo.id : uid();
  const lead = {
    ...(previo || { creado: new Date().toISOString(), notas: "", visita: null, ejemplo: false }),
    ...procesar(datos),
    id,
  };
  if (previo) state.leads = state.leads.map((x) => (x.id === lead.id ? lead : x));
  else state.leads.unshift(lead);
  draft.id = lead.id;
  guardar();
  pintarMarca();
}

function descargarIcs(l) {
  const t = state.config.precios[l.tipo];
  const ini = `${l.visita.fecha.replace(/-/g, "")}T${l.visita.hora.replace(":", "")}00`;
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const txt = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Demo reformas//ES", "BEGIN:VEVENT",
    `UID:${l.id}@demo-reformas`, `DTSTAMP:${stamp}`, `DTSTART:${ini}`, "DURATION:PT45M",
    `SUMMARY:Visita de ${state.config.empresa}: ${t.nombre}`,
    `LOCATION:${(l.direccion || "").replace(/[,;]/g, " ")}`,
    "DESCRIPTION:Visita para ver la obra (demo con datos de ejemplo).",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([txt], { type: "text/calendar" }));
  a.download = "visita-reforma.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function initCliente() {
  const el = $("#view-cliente");
  const leerCampo = (e) => {
    const { name, type, value, checked } = e.target;
    if (!name || !(name in draft)) return false;
    if (type === "checkbox") draft[name] = checked;
    else if (type === "number") draft[name] = value === "" ? null : Number(value);
    else draft[name] = value;
    if (name === "tipo") draft.m2 = state.config.precios[value].m2;
    return true;
  };
  el.addEventListener("input", (e) => { if (leerCampo(e)) actualizarBoton(); });
  el.addEventListener("change", (e) => { if (leerCampo(e)) actualizarBoton(); });
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    if (act === "privacidad") { e.preventDefault(); $("#dlg-privacidad").showModal(); return; }
    if (act === "next" && puedeSeguir()) { paso += 1; renderCliente(); window.scrollTo(0, 0); }
    else if (act === "back") { paso = paso === "resultado" ? 2 : paso - 1; renderCliente(); }
    else if (act === "enviar") {
      if (!validarContacto()) { renderCliente(); return; }
      guardarLead();
      reserva = { fecha: null, hora: null, mostrar: false };
      paso = "resultado"; renderCliente(); window.scrollTo(0, 0);
    } else if (act === "cambiar-calidad") { paso = 2; renderCliente(); }
    else if (act === "mostrar-reserva") { reserva.mostrar = true; renderCliente(); }
    else if (act === "llamadme") {
      const l = leadActual(); l.quiereLlamada = true; guardar(); renderCliente();
    } else if (act === "dia") { reserva.fecha = b.dataset.fecha; reserva.hora = null; renderCliente(); }
    else if (act === "hora") { reserva.hora = b.dataset.hora; renderCliente(); }
    else if (act === "confirmar") {
      if (huecoOcupado(reserva.fecha, reserva.hora, draft.id)) { reserva.hora = null; renderCliente(); return; }
      const l = leadActual();
      l.visita = { fecha: reserva.fecha, hora: reserva.hora };
      l.direccion = draft.direccion.trim();
      guardar(); pintarMarca();
      paso = "confirmada"; renderCliente(); window.scrollTo(0, 0);
    } else if (act === "ics") { descargarIcs(leadActual()); }
    else if (act === "ver-ficha") { fichaPendiente = draft.id; location.hash = "#empresa"; }
    else if (act === "reiniciar") {
      draft = nuevoBorrador(); paso = 1; errores = {};
      reserva = { fecha: null, hora: null, mostrar: false };
      renderCliente(); window.scrollTo(0, 0);
    }
  });
}

/* =========================================================
   VISTA EMPRESA
   ========================================================= */
let pestana = "contactos";
let filtroEstado = "todos";
let fichaPendiente = null;

const ESTADOS = {
  agendada: "Visita agendada",
  encaja: "Encaja",
  revisar: "Revisar",
  curioso: "Solo mirando",
  no_encaja: "No encaja",
};
function estadoVisible(l) { return l.visita ? "agendada" : l.estado; }
function chip(l) {
  const e = estadoVisible(l);
  return `<span class="chip ${e}">${ESTADOS[e]}</span>${l.ejemplo ? ' <span class="chip ejemplo">Ejemplo</span>' : ""}`;
}

function renderEmpresa() {
  const el = $("#view-empresa");
  const cfg = state.config;
  const L = state.leads;
  const agendadas = L.filter((l) => l.visita).length;
  const pendientes = L.filter((l) => !l.visita && (l.estado === "encaja" || l.estado === "revisar" || l.quiereLlamada)).length;
  const filtrados = L.filter((l) => !l.visita && (l.estado === "no_encaja" || (l.estado === "curioso" && !l.quiereLlamada))).length;

  el.innerHTML = `
    <div class="panel-head">
      <div><h1>Contactos de ${esc(cfg.empresa)}</h1>
        <p class="small" style="margin:0">Cada contacto llega con la obra descrita, la horquilla calculada y el motivo de por qué encaja o no.</p></div>
      <div><button class="btn btn-sm" data-act="borrar-ejemplos">Quitar los de ejemplo</button>
        <button class="btn btn-sm btn-danger" data-act="reset">Reiniciar demo</button></div>
    </div>
    <div class="kpis">
      <div class="kpi"><div class="n">${L.length}</div><div class="l">Contactos recibidos</div></div>
      <div class="kpi"><div class="n">${agendadas}</div><div class="l">Visitas agendadas</div></div>
      <div class="kpi"><div class="n">${pendientes}</div><div class="l">Por llamar o revisar</div></div>
      <div class="kpi"><div class="n">${filtrados}</div><div class="l">Filtrados sin ir a verlos</div></div>
    </div>
    <div class="tabs" role="tablist">
      ${[["contactos", "Contactos"], ["agenda", "Agenda"], ["precios", "Tabla de precios"], ["filtro", "Filtro y horarios"]]
        .map(([k, n]) => `<button role="tab" data-act="tab" data-tab="${k}" class="${pestana === k ? "active" : ""}" aria-selected="${pestana === k}">${n}</button>`).join("")}
    </div>
    <div id="tab-body">${{ contactos: tabContactos, agenda: tabAgenda, precios: tabPrecios, filtro: tabFiltro }[pestana]()}</div>`;

  if (fichaPendiente) { const id = fichaPendiente; fichaPendiente = null; abrirFicha(id); }
}

function tabContactos() {
  const cfg = state.config;
  const lista = state.leads
    .filter((l) => filtroEstado === "todos" || estadoVisible(l) === filtroEstado)
    .sort((a, b) => b.creado.localeCompare(a.creado));
  const filtros = [["todos", "Todos"], ...Object.entries(ESTADOS)];
  return `<div class="filters">${filtros.map(([k, n]) => `<button data-act="filtro" data-f="${k}" class="${filtroEstado === k ? "active" : ""}">${n}</button>`).join("")}</div>
    <div class="lead-list">${lista.length ? lista.map((l) => {
      const t = cfg.precios[l.tipo] || { nombre: l.tipo, unidad: "m²" };
      return `<button class="lead-row" data-act="ficha" data-id="${l.id}">
        <div><div class="name">${esc(l.nombre)}</div><div class="sub">${esc(l.municipio)} · ${hace(l.creado)}</div></div>
        <div class="hide-sm"><div>${esc(t.nombre)}</div><div class="sub">${l.m2} ${esc(t.unidad)} · ${CALIDADES[l.calidad].nombre.toLowerCase()}</div></div>
        <div class="hide-sm"><div>${eur(l.horquilla.min)} – ${eur(l.horquilla.max)}</div><div class="sub">horquilla</div></div>
        <div class="hide-sm">${l.visita ? `<div>${esc(fmtDia(l.visita.fecha, { weekday: "short", day: "numeric", month: "short" }))}</div><div class="sub">${l.visita.hora}</div>` : `<div class="sub">${esc(PLAZOS[l.plazo].nombre)}</div>`}</div>
        <div>${chip(l)}</div>
      </button>`;
    }).join("") : `<div class="empty">No hay contactos con este filtro.</div>`}</div>`;
}

function tabAgenda() {
  const cfg = state.config;
  const dias = diasLaborables(cfg.diasVista);
  return `<p class="small">Huecos de visita de los próximos ${cfg.diasVista} días laborables. En la versión real se leen y se escriben en el calendario de la empresa (Google Calendar u Outlook).</p>
    ${dias.map((f) => `<div class="agenda-day"><h3>${esc(cap(fmtDia(f)))}</h3><div class="agenda-slots">
      ${[...new Set([...cfg.horas, ...state.leads.filter((x) => x.visita && x.visita.fecha === f).map((x) => x.visita.hora)])].sort().map((h) => {
        const l = state.leads.find((x) => x.visita && x.visita.fecha === f && x.visita.hora === h);
        return l
          ? `<div class="agenda-slot busy" data-act="ficha" data-id="${l.id}"><b>${h} · ${esc(l.nombre)}</b>${esc(cfg.precios[l.tipo]?.nombre || "")} · ${esc(l.municipio)}</div>`
          : `<div class="agenda-slot">${h} · libre</div>`;
      }).join("")}</div></div>`).join("")}`;
}

function tabPrecios() {
  const cfg = state.config;
  return `<p class="small">Tabla de precios de ejemplo, inventada para la demo. Con cada empresa se rellena con su propia tabla: de aquí sale la horquilla que ve el cliente.</p>
    <div style="overflow-x:auto"><table class="price-table">
      <thead><tr><th>Tipo de obra</th><th>Unidad</th><th>Básica €/m²</th><th>Media €/m²</th><th>Alta €/m²</th><th>Mínimo €</th></tr></thead>
      <tbody>${Object.entries(cfg.precios).map(([k, t]) => `<tr>
        <td>${t.icono} ${esc(t.nombre)}</td><td class="small">${esc(t.unidad)}</td>
        ${["basica", "media", "alta"].map((c) => `<td><input type="number" min="0" data-precio="${k}.${c}" value="${t.precios[c]}"></td>`).join("")}
        <td><input type="number" min="0" data-precio="${k}.minimo" value="${t.minimo}"></td></tr>`).join("")}</tbody>
    </table></div>
    <p class="small">La horquilla es la estimación central −10 % / +15 %, con recargos por vivienda antigua (+5 % o +12 %) y por piso sin ascensor (+5 %).</p>
    <div class="actions"><span></span><button class="btn btn-primary" data-act="guardar-precios">Guardar precios</button></div>`;
}

function tabFiltro() {
  const cfg = state.config;
  return `<div class="card">
      <div class="field"><label for="cfg-empresa">Nombre de la empresa que sale en la demo</label>
        <input id="cfg-empresa" type="text" value="${esc(cfg.empresa)}">
        <div class="hint">Para enseñársela a una empresa, pon aquí su nombre.</div></div>
    </div>
    <div class="card">
      <h2>Zona de trabajo</h2>
      <p class="small">Fuera de estos municipios, el contacto se marca como «No encaja» y no se ofrece visita.</p>
      <div class="check-grid">${MUNICIPIOS_GC.map((m) => `<label class="check"><input type="checkbox" data-muni value="${esc(m)}" ${cfg.municipios.includes(m) ? "checked" : ""}> ${esc(m)}</label>`).join("")}</div>
    </div>
    <div class="card">
      <h2>Tipos de obra</h2>
      <div class="check-grid">${Object.entries(cfg.precios).map(([k, t]) => `<label class="check"><input type="checkbox" data-tipo value="${k}" ${cfg.tiposAtendidos.includes(k) ? "checked" : ""}> ${esc(t.nombre)}</label>`).join("")}</div>
      <div class="row">
        <div class="field"><label for="cfg-minima">Obra mínima (€)</label><input id="cfg-minima" type="number" min="0" step="100" value="${cfg.obraMinima}">
          <div class="hint">Por debajo, no compensa ir a verla.</div></div>
        <div class="field"><label for="cfg-tol">Margen con el presupuesto del cliente</label>
          <select id="cfg-tol">${[0, 0.1, 0.15, 0.25].map((v) => `<option value="${v}" ${v === cfg.tolerancia ? "selected" : ""}>${pct(v)} por debajo de la horquilla</option>`).join("")}</select>
          <div class="hint">Si su presupuesto queda más abajo, el contacto pasa a «Revisar».</div></div>
      </div>
    </div>
    <div class="card">
      <h2>Horas de visita</h2>
      <div class="field"><label for="cfg-horas">Horas de lunes a viernes, separadas por comas</label>
        <input id="cfg-horas" type="text" value="${esc(cfg.horas.join(", "))}"></div>
      <div class="actions"><span class="small">Los cambios se aplican a los contactos nuevos.</span><button class="btn btn-primary" data-act="guardar-filtro">Guardar</button></div>
    </div>`;
}

const ICONO_MOTIVO = { ok: "✅", warn: "⚠️", bad: "⛔", info: "ℹ️" };

function abrirFicha(id) {
  const l = state.leads.find((x) => x.id === id);
  if (!l) return;
  if (!state.vistos.includes(id)) { state.vistos.push(id); guardar(); pintarMarca(); }
  const cfg = state.config;
  const t = cfg.precios[l.tipo] || { nombre: l.tipo, unidad: "m²" };
  const tel = telLimpio(l.telefono);
  const wa = `https://wa.me/34${tel}?text=${encodeURIComponent(`Hola ${l.nombre.split(" ")[0]}, te escribo de ${cfg.empresa} por la reforma de ${t.nombre.toLowerCase()}.`)}`;
  const dlg = $("#dlg-ficha");
  dlg.innerHTML = `
    <div class="ficha-head">
      <div><h2 style="margin-bottom:.35rem">${esc(l.nombre)}</h2>${chip(l)} <span class="small">· recibido ${hace(l.creado)}</span></div>
      <form method="dialog"><button class="btn btn-sm" aria-label="Cerrar">✕</button></form>
    </div>
    ${l.visita ? `<div class="notice ok" style="margin:.75rem 0"><strong>Visita: ${esc(fmtDia(l.visita.fecha))} a las ${l.visita.hora}</strong><br>
      <span class="small" style="color:inherit">Recordatorio por WhatsApp al cliente el ${esc(fmtDia(diaAnterior(l.visita.fecha), { weekday: "long", day: "numeric" }))} a las 18:00 (simulado en la demo).</span></div>` : ""}
    ${l.quiereLlamada && !l.visita ? `<div class="notice info" style="margin:.75rem 0">Ha pedido que le llamen.</div>` : ""}
    <div class="ficha-grid">
      <div><span class="k">Teléfono</span><span class="v"><a href="tel:+34${tel}">${esc(l.telefono)}</a></span></div>
      <div><span class="k">Correo</span><span class="v">${l.email ? esc(l.email) : "—"}</span></div>
      <div><span class="k">Obra</span><span class="v">${esc(t.nombre)} · ${l.m2} ${esc(t.unidad)}</span></div>
      <div><span class="k">Calidad</span><span class="v">${CALIDADES[l.calidad].nombre}</span></div>
      <div><span class="k">Municipio</span><span class="v">${esc(l.municipio)}</span></div>
      <div><span class="k">Dirección</span><span class="v">${l.direccion ? esc(l.direccion) : "—"}</span></div>
      <div><span class="k">Vivienda</span><span class="v">${ACCESOS[l.acceso].nombre}, ${ANTIGUEDADES[l.antig].nombre.toLowerCase()}</span></div>
      <div><span class="k">Quiere empezar</span><span class="v">${PLAZOS[l.plazo].nombre}</span></div>
      <div><span class="k">Presupuesto que maneja</span><span class="v">${PRESUPUESTOS[l.presupuesto].nombre}</span></div>
      <div><span class="k">Horquilla que vio</span><span class="v">${eur(l.horquilla.min)} – ${eur(l.horquilla.max)}</span></div>
    </div>
    ${l.descripcion ? `<p><span class="small">Lo que cuenta:</span><br>«${esc(l.descripcion)}»</p>` : ""}
    <h3>Por qué está en «${ESTADOS[estadoVisible(l)]}»</h3>
    <ul class="reasons" style="list-style:none;padding:0">${l.motivos.map((m) => `<li>${ICONO_MOTIVO[m.t]} ${esc(m.m)}</li>`).join("")}</ul>
    <div class="field"><label for="ficha-notas">Notas internas</label><textarea id="ficha-notas" data-id="${l.id}" placeholder="Ej.: llamar por la tarde">${esc(l.notas)}</textarea></div>
    <div class="ficha-actions">
      <a class="btn btn-primary" href="tel:+34${tel}" style="text-decoration:none">Llamar</a>
      <a class="btn" href="${wa}" target="_blank" rel="noopener" style="text-decoration:none">WhatsApp</a>
      ${l.visita ? `<button class="btn" data-act="cancelar-visita" data-id="${l.id}">Anular visita</button>` : ""}
      <button class="btn btn-danger" data-act="borrar" data-id="${l.id}">Borrar contacto</button>
    </div>`;
  if (!dlg.open) dlg.showModal();
}

function initEmpresa() {
  const el = $("#view-empresa");
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    const cfg = state.config;
    if (act === "tab") { pestana = b.dataset.tab; renderEmpresa(); }
    else if (act === "filtro") { filtroEstado = b.dataset.f; renderEmpresa(); }
    else if (act === "ficha") { abrirFicha(b.dataset.id); }
    else if (act === "borrar-ejemplos") {
      state.leads = state.leads.filter((l) => !l.ejemplo); guardar(); pintarMarca(); renderEmpresa();
    } else if (act === "reset") {
      if (!confirmar(b)) return;
      state = estadoInicial(); guardar();
      draft = nuevoBorrador(); paso = 1;
      pintarMarca(); renderEmpresa();
    } else if (act === "guardar-precios") {
      el.querySelectorAll("[data-precio]").forEach((inp) => {
        const [k, campo] = inp.dataset.precio.split(".");
        const v = Math.max(0, Number(inp.value) || 0);
        if (campo === "minimo") cfg.precios[k].minimo = v; else cfg.precios[k].precios[campo] = v;
      });
      guardar(); aviso(b, "Guardado");
    } else if (act === "guardar-filtro") {
      cfg.empresa = $("#cfg-empresa").value.trim() || "Reformas Ejemplo";
      cfg.municipios = [...el.querySelectorAll("[data-muni]:checked")].map((i) => i.value);
      const tipos = [...el.querySelectorAll("[data-tipo]:checked")].map((i) => i.value);
      cfg.tiposAtendidos = tipos.length ? tipos : cfg.tiposAtendidos;
      cfg.obraMinima = Math.max(0, Number($("#cfg-minima").value) || 0);
      cfg.tolerancia = Number($("#cfg-tol").value);
      const horas = $("#cfg-horas").value.split(",").map((h) => h.trim())
        .filter((h) => /^\d{1,2}:\d{2}$/.test(h)).map((h) => h.padStart(5, "0")).sort();
      if (horas.length) cfg.horas = [...new Set(horas)];
      if (draft.tipo && !cfg.tiposAtendidos.includes(draft.tipo)) { draft = nuevoBorrador(); paso = 1; }
      guardar(); pintarMarca(); renderEmpresa(); aviso($('[data-act="guardar-filtro"]'), "Guardado");
    }
  });

  const dlg = $("#dlg-ficha");
  dlg.addEventListener("input", (e) => {
    if (e.target.id !== "ficha-notas") return;
    const l = state.leads.find((x) => x.id === e.target.dataset.id);
    if (l) { l.notas = e.target.value; guardar(); }
  });
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) { dlg.close(); return; } // clic fuera de la ficha
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const l = state.leads.find((x) => x.id === b.dataset.id);
    if (!l) return;
    if (b.dataset.act === "cancelar-visita") {
      l.visita = null; guardar(); abrirFicha(l.id); renderEmpresa();
    } else if (b.dataset.act === "borrar") {
      if (!confirmar(b)) return;
      state.leads = state.leads.filter((x) => x.id !== l.id);
      guardar(); dlg.close(); pintarMarca(); renderEmpresa();
    }
  });
}

function aviso(boton, texto) {
  if (!boton) return;
  const orig = boton.textContent;
  boton.textContent = `${texto} ✓`;
  boton.disabled = true;
  setTimeout(() => { boton.textContent = orig; boton.disabled = false; }, 1400);
}

/* ---------- arranque ---------- */
function pruebaCaducada() {
  return PRUEBA && (!PRUEBA.valida || isoLocal(new Date()) > PRUEBA.hasta);
}
function pintarPrueba() {
  const banner = $(".demo-banner");
  if (pruebaCaducada()) {
    const caducada = PRUEBA.valida;
    document.title = caducada ? "Prueba terminada" : "Enlace no válido";
    banner.hidden = true;
    $(".view-switch").hidden = true;
    $("#brand-name").textContent = PRUEBA.empresa;
    $("main").innerHTML = `<section class="view fin-prueba">
      <h1>${caducada ? "La prueba ha terminado" : "Este enlace no es válido"}</h1>
      <p>${caducada
        ? `La prueba de ${esc(PRUEBA.empresa)} terminó el ${esc(fmtDia(PRUEBA.hasta, { day: "numeric", month: "long" }))}.`
        : "Puede que el enlace se haya cortado al copiarlo."}
        ${PRUEBA.contacto ? `Si quieres seguir, habla con ${esc(PRUEBA.contacto)}.` : "Pide uno nuevo a quien te lo envió."}</p>
    </section>`;
    return false;
  }
  if (PRUEBA) {
    banner.innerHTML = `<strong>Prueba para ${esc(PRUEBA.empresa)} hasta el ${esc(fmtDia(PRUEBA.hasta, { day: "numeric", month: "long" }))}.</strong>
      Los precios y contactos son de ejemplo: cámbialos en «Lo que recibe la empresa». No se envía nada a nadie: todo se queda en este móvil.`;
  }
  return true;
}

if (pintarPrueba()) {
  initCliente();
  initEmpresa();
  pintarMarca();
  mostrarVista();
  window.addEventListener("hashchange", mostrarVista);
}
// Si otra pestaña cambia los datos (por ejemplo, el cliente en el móvil y el panel en el portátil
// dentro del mismo navegador), se refresca el panel.
window.addEventListener("storage", (e) => {
  if (e.key !== STORE_KEY) return;
  state = cargar(); pintarMarca();
  if (vistaActual() === "empresa") renderEmpresa();
});
