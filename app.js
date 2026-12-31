import { CONFIG } from './config.js'
import { esc, delDestinatario, porHora, visibles, progreso } from './logica.js'

const $ = i => document.getElementById(i)
const params = new URLSearchParams(location.search)
const DEMO = params.has('demo')
const COLORES = ['#ff9d8c', '#86b4ff', '#ffd77a', '#8fe0b2', '#d9b3ff', '#ffb3d1', '#8fdfe8', '#cfe58a']
const NOMBRES_COLOR = ['Coral', 'Azul', 'Amarillo', 'Verde', 'Violeta', 'Rosa', 'Celeste', 'Lima']

const svg = (d, caja = 14, trazo = 2.4) => `<svg viewBox="0 0 ${caja} ${caja}" fill="none" stroke="currentColor" stroke-width="${trazo}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
const tick = svg('m2.5 7.5 3 3 6-7')
const gente = '<svg viewBox="0 0 22 22" fill="currentColor" aria-hidden="true"><circle cx="8" cy="7.5" r="3.5"/><path d="M1.5 18c0-4 3-6 6.5-6s6.5 2 6.5 6Z"/><circle cx="15.5" cy="8.5" r="2.7"/><path d="M16 18h4.5c0-3.3-2-5.3-5-5.3-.6 0-1.1.1-1.6.2C15.3 14.2 16 16 16 18Z"/></svg>'

let datos, d, soltar, turno = 0, pendiente, reloj, miembrosPintados = ''
const s = { g: params.get('grupo'), who: params.get('para') || 'todos', fresh: null, vista: 'cargando', modo: 'entrar', sinRed: false }

const grupo = () => d?.grupos.find(g => g.id === s.g)
const persona = p => d.perfiles[p] ?? { nombre: 'Alguien', color: 0 }
const nombre = p => p === 'todos' ? 'Todos' : persona(p).nombre
const color = p => p === 'todos' ? '#d5d8e2' : COLORES[persona(p).color]
const av = p => `<span class="av" style="--c:${color(p)}">${p === 'todos' ? gente : esc([...nombre(p)][0].toUpperCase())}</span>`
const decir = t => { $('say').textContent = t }

function toast(texto) {
  clearTimeout(reloj)
  $('toast').textContent = texto
  $('toast').hidden = false
  decir(texto)
  reloj = setTimeout(() => { $('toast').hidden = true }, 4000)
}

function mensaje(e) {
  // P0001: errores que la base ya redacta para la persona
  if (e?.code === 'P0001') return e.message
  if (!navigator.onLine || /fetch|network|load failed/i.test(e?.message)) return 'Sin conexión. Probá de nuevo cuando vuelva.'
  if (/invalid login/i.test(e?.message)) return 'El correo o la contraseña no coinciden.'
  if (/already registered/i.test(e?.message)) return 'Ya hay una cuenta con ese correo. Entrá.'
  return 'No se pudo. Probá de nuevo.'
}

/* ---------- pantallas ---------- */

function pantalla(html) {
  $('send').hidden = true
  $('menu').hidden = true
  $('view').innerHTML = `<div class="center">${html}</div>`
}

function sinConfigurar() {
  pantalla(`<h1>Falta conectar el servidor</h1><p class="day">Completá la URL y la clave publicable de Supabase en config.js. Mientras tanto podés probar la app con datos de ejemplo.</p><button class="btn pri" data-a="demo">Abrir la demo</button>`)
}

function entrada(error = '') {
  s.vista = 'entrar'
  const crear = s.modo === 'crear'
  pantalla(`<h1>Tareas en familia</h1>
  <form id="auth" class="card glass">
   ${crear ? '<label class="campo">Nombre<input name="nombre" required maxlength="30" autocomplete="given-name"></label>' : ''}
   <label class="campo">Correo<input name="correo" type="email" required autocomplete="email" autocapitalize="off"></label>
   <label class="campo">Contraseña<input name="clave" type="password" required ${crear ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"'}></label>
   <p class="err" role="alert" ${error ? '' : 'hidden'}>${esc(error)}</p>
   <button class="btn pri">${crear ? 'Crear cuenta' : 'Entrar'}</button>
  </form>
  <button class="btn link" data-a="modo">${crear ? 'Ya tengo cuenta' : 'Crear una cuenta'}</button>`)
}

function dibujar() {
  if (s.vista !== 'app') return
  if (!d.grupos.length) {
    pantalla(`<h1>Todavía no tenés grupos</h1><p class="day">Creá uno para tu familia o escribí el código que te pasaron.</p>
    <button class="btn pri" data-a="nuevo">Crear grupo</button><button class="btn" data-a="codigo">Escribir código</button><button class="btn link" data-a="cuenta">Mi cuenta</button>
    ${s.sinRed ? '<p class="aviso glass">Sin conexión.</p>' : ''}`)
    return
  }
  const g = grupo()
  const quienes = ['todos', ...g.miembros]
  const todas = visibles(d.tareas)
  const lista = porHora(delDestinatario(todas, s.g, s.who))
  const A = lista.filter(t => !t.hecha_en), B = lista.filter(t => t.hecha_en)

  const de = t => {
    const a = t.creada_por === d.yo ? 'Vos' : nombre(t.creada_por)
    if (t.creada_por === t.para) return esc(a)
    return esc(`${a} para ${t.para === null ? 'todos' : t.para === d.yo ? 'vos' : nombre(t.para)}`)
  }
  const fila = t => `<li class="${t.hecha_en ? 'done' : ''}${t.id === s.fresh ? ' new' : ''}"><button class="chk" data-k="c${t.id}" data-hecha="${t.id}" aria-pressed="${!!t.hecha_en}" aria-label="Hecha: ${esc(t.texto)}"><i>${tick}</i></button><button class="m" data-k="t${t.id}" data-tarea="${t.id}"><b>${esc(t.texto)}</b><span>${de(t)}</span></button>${t.hora ? `<time>${t.hora}</time>` : ''}</li>`
  const anillo = p => {
    const k = progreso(delDestinatario(todas, s.g, p)), L = 2 * Math.PI * 23
    return `<span class="ring"><svg viewBox="0 0 50 50" fill="none" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="25" cy="25" r="23" stroke="#ffffff26"/>${k ? `<circle cx="25" cy="25" r="23" stroke="${color(p)}" stroke-dasharray="${L * k} ${L}"/>` : ''}</svg>${av(p)}</span>`
  }

  // redibujar sin perder foco ni desplazamiento
  const view = $('view'), y = view.scrollTop, x = $('fam')?.scrollLeft ?? 0
  const foco = view.contains(document.activeElement) ? document.activeElement.dataset.k : null
  view.innerHTML = `<button id="grp" data-k="grp" data-a="menu" aria-haspopup="true" aria-expanded="${!$('menu').hidden}" aria-label="Cambiar de grupo. Estás en ${esc(g.nombre)}"><h1>${esc(g.nombre)}</h1>${svg('m2.5 5 4.5 4.5L11.5 5', 14, 2.2)}</button>
  <p class="day">${new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
  ${s.sinRed ? '<p class="aviso glass">Sin conexión. Mostrando lo último que llegó.</p>' : ''}
  <div id="fam" class="glass" role="group" aria-label="Ver tareas de">${quienes.map(p => `<button data-k="w${p}" data-who="${p}" aria-pressed="${p === s.who}">${anillo(p)}<span class="nom">${esc(nombre(p))}</span></button>`).join('')}</div>
  <h2>Pendientes</h2><ul class="group glass">${A.map(fila).join('') || '<li class="empty">No queda nada pendiente.</li>'}</ul>
  ${B.length ? `<h2>Hechas</h2><ul class="group glass">${B.map(fila).join('')}</ul>` : ''}
  ${g.miembros.length === 1 ? '<button class="btn glass" data-k="inv" data-a="grupo">Invitar a la familia</button>' : ''}`
  view.scrollTop = y
  $('fam').scrollLeft = x
  if (foco) view.querySelector(`[data-k="${foco}"]`)?.focus({ preventScroll: true })

  $('send').hidden = false
  pintarDestinos(quienes)
}

// solo se rehace si cambió la gente, para no perder la elección a mitad de escritura
function pintarDestinos(quienes) {
  const firma = quienes.map(p => `${p}:${nombre(p)}:${color(p)}`).join()
  if (firma === miembrosPintados) return
  miembrosPintados = firma
  const antes = destino()
  $('to').innerHTML = quienes.map(p => `<label><input class="sr" type="radio" name="to" value="${p}">${av(p)}<span class="nom">${esc(nombre(p))}</span></label>`).join('')
  elegir(quienes.includes(antes) ? antes : s.who)
}
const destino = () => document.querySelector('[name=to]:checked')?.value
const elegir = p => { const r = document.querySelector(`[name=to][value="${p}"]`); if (r) r.checked = true }

function menu(abrir) {
  const m = $('menu')
  m.hidden = !abrir
  $('grp')?.setAttribute('aria-expanded', abrir)
  if (!abrir) return
  const nombres = g => g.miembros.map(p => p === d.yo ? 'Vos' : nombre(p)).join(', ')
  const item = (a, texto) => `<button data-a="${a}"><span><b>${texto}</b></span></button>`
  m.innerHTML = d.grupos.map(g => `<button data-g="${g.id}" ${g.id === s.g ? 'aria-current="true"' : ''}><span><b>${esc(g.nombre)}</b><small>${esc(nombres(g))}</small></span>${g.id === s.g ? tick : ''}</button>`).join('')
    + item('grupo', 'Personas e invitación') + item('nuevo', 'Nuevo grupo') + item('codigo', 'Unirme con un código') + item('cuenta', 'Mi cuenta')
}

function irA(g, who = 'todos') {
  if (!d.grupos.some(x => x.id === g)) return
  s.g = g
  const quienes = ['todos', ...grupo().miembros]
  s.who = quienes.includes(who) ? who : 'todos'
  dibujar()
  elegir(s.who)
  $('view').scrollTop = 0
}

/* ---------- datos ---------- */

async function cargar() {
  const n = ++turno
  try {
    const nuevo = await datos.cargar()
    if (n !== turno) return
    d = nuevo
    s.sinRed = false
  } catch (e) {
    if (n !== turno) return
    console.warn(e)
    if (!d) {
      s.vista = 'error'
      return pantalla(`<h1>No se pudo cargar</h1><p class="day">${esc(mensaje(e))}</p><button class="btn pri" data-a="reintentar">Reintentar</button><button class="btn link" data-a="salir">Cerrar sesión</button>`)
    }
    s.sinRed = true
  }
  s.vista = 'app'
  if (d.grupos.length) {
    if (!grupo()) { s.g = d.grupos[0].id; s.who = 'todos' }
    if (s.who !== 'todos' && !grupo().miembros.includes(s.who)) s.who = 'todos'
  }
  if (!$('menu').hidden) menu(true)
  dibujar()
}

function refrescar() {
  if (s.vista !== 'app' && s.vista !== 'error') return
  clearTimeout(pendiente)
  pendiente = setTimeout(cargar, 250)
}

async function iniciar() {
  s.vista = 'cargando'
  pantalla('<p class="day" role="status">Cargando…</p>')
  await cargar()
  soltar?.()
  soltar = datos.escuchar(refrescar)
  renovarSuscripcion().catch(e => console.warn(e))
  const codigo = params.get('unirse')
  if (codigo && s.vista === 'app') hojaCodigo(codigo)
  history.replaceState(null, '', DEMO ? '?demo' : location.pathname)
}

/* ---------- hojas ---------- */

// una sola hoja; alEnviar devuelve false para dejarla abierta
function hoja(html, alEnviar) {
  const h = $('hoja')
  h.innerHTML = `<form autocomplete="off">${html}<p class="err" role="alert" hidden></p></form>`
  h.querySelector('form').onsubmit = async e => {
    e.preventDefault()
    const f = e.target, boton = e.submitter, error = f.querySelector('.err')
    if (boton?.disabled) return
    if (boton) boton.disabled = true
    error.hidden = true
    try {
      if (await alEnviar?.(new FormData(f)) !== false && f.isConnected) h.close()
    } catch (x) {
      if (x.code !== 'P0001') console.warn(x)
      error.textContent = mensaje(x)
      error.hidden = false
    }
    if (boton) boton.disabled = false
  }
  if (!h.open) h.showModal()
}
const botones = (si, clase = 'pri') => `<div class="act"><button type="button" data-a="cerrar">Cancelar</button><button type="submit" class="${clase}">${si}</button></div>`
const confirmar = (titulo, texto, si, hacer) => hoja(`<h2 id="ht">${esc(titulo)}</h2><p>${esc(texto)}</p>${botones(si)}`, hacer)

const hojaNuevo = () => hoja(`<h2 id="ht">Nuevo grupo</h2><label class="campo">Nombre<input name="nombre" required maxlength="30"></label>${botones('Crear grupo')}`,
  async f => {
    const n = f.get('nombre').trim()
    if (!n) return false
    const id = await datos.crearGrupo(n)
    await cargar()
    irA(id)
    decir('Grupo creado')
  })

const hojaCodigo = (codigo = '') => hoja(`<h2 id="ht">Unirme a un grupo</h2><label class="campo">Código de invitación<input name="codigo" required maxlength="20" autocapitalize="characters" spellcheck="false" value="${esc(codigo)}"></label>${botones('Unirme')}`,
  async f => {
    const id = await datos.unirse(f.get('codigo'))
    await cargar()
    irA(id)
    decir('Entraste al grupo')
  })

function hojaTarea(id) {
  const t = d.tareas.find(t => t.id === id)
  if (!t) return
  if (t.creada_por !== d.yo) {
    const para = t.para === null ? 'todos' : t.para === d.yo ? 'vos' : nombre(t.para)
    return hoja(`<h2 id="ht">Tarea</h2><p class="texto">${esc(t.texto)}</p><p>${esc(`${nombre(t.creada_por)} para ${para}`)}${t.hora ? `, a las ${t.hora}` : ''}</p><div class="act"><button type="button" class="solo" data-a="cerrar">Cerrar</button></div>`)
  }
  const opciones = ['todos', ...grupo().miembros].map(p => `<option value="${p}" ${p === (t.para ?? 'todos') ? 'selected' : ''}>${esc(nombre(p))}</option>`).join('')
  hoja(`<h2 id="ht" tabindex="-1" autofocus>Editar tarea</h2>
  <label class="campo">Tarea<input name="texto" required maxlength="140" value="${esc(t.texto)}"></label>
  <label class="campo">Para<select name="para">${opciones}</select></label>
  <label class="campo">Hora (opcional)<input name="hora" type="time" value="${t.hora ?? ''}"></label>
  ${botones('Guardar')}<button type="button" class="btn link peligro" data-a="borrar">Borrar tarea</button>`,
  async f => {
    const texto = f.get('texto').trim()
    if (!texto) return false
    const para = f.get('para')
    await datos.editar(id, { texto, hora: f.get('hora') || null, para: para === 'todos' ? null : para })
    await cargar()
    decir('Tarea guardada')
  })
  $('hoja').querySelector('[data-a=borrar]').onclick = () => confirmar('¿Borrar la tarea?', t.texto, 'Borrar', async () => {
    await datos.borrar(id)
    await cargar()
    decir('Tarea borrada')
  })
}

function hojaGrupo() {
  const g = grupo()
  const enlace = `${location.origin}${location.pathname}?${DEMO ? 'demo&' : ''}unirse=${g.codigo}`
  hoja(`<h2 id="ht">${esc(g.nombre)}</h2>
  <ul class="gente">${g.miembros.map(p => `<li>${av(p)}<span>${esc(nombre(p))}${p === d.yo ? ' (vos)' : ''}</span></li>`).join('')}</ul>
  <p>Código de invitación</p><p class="codigo">${esc(g.codigo)}</p>
  <div class="act"><button type="button" data-a="copiar">Copiar enlace</button><button type="button" data-a="compartir">Compartir</button></div>
  <button type="button" class="btn link" data-a="renovar">Renovar código</button>
  <button type="button" class="btn link peligro" data-a="dejar">Salir del grupo</button>
  <div class="act"><button type="button" class="solo" data-a="cerrar">Cerrar</button></div>`)
  const h = $('hoja'), en = a => h.querySelector(`[data-a=${a}]`)
  const copiar = () => navigator.clipboard.writeText(enlace)
    .then(() => { en('copiar').textContent = 'Copiado'; decir('Enlace copiado') })
    .catch(() => { const p = h.querySelector('.err'); p.textContent = enlace; p.hidden = false })
  en('copiar').onclick = copiar
  en('compartir').onclick = () => {
    if (!navigator.share) return copiar()
    navigator.share({ text: `Sumate a ${g.nombre} en Tareas en familia. Código: ${g.codigo}`, url: enlace }).catch(() => {})
  }
  en('renovar').onclick = () => confirmar('¿Renovar el código?', 'El código y el enlace de ahora dejan de servir.', 'Renovar', async () => {
    await datos.renovarCodigo(g.id)
    await cargar()
    hojaGrupo()
    return false
  })
  en('dejar').onclick = () => confirmar(`¿Salir de ${g.nombre}?`, g.miembros.length === 1
    ? 'Sos la única persona: el grupo y sus tareas se borran.' : 'Tus tareas pendientes pasan a ser para todos.', 'Salir', async () => {
    await datos.salirDeGrupo(g.id)
    await cargar()
    decir('Saliste del grupo')
  })
}

/* ---------- avisos ---------- */

const esIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone
const hayPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const suscripcion = async () => hayPush() ? (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() : null
const bytes = b64 => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))

async function renovarSuscripcion() {
  if (DEMO || !hayPush() || Notification.permission !== 'granted') return
  const sub = await suscripcion()
  if (sub) await datos.guardarSuscripcion(sub.toJSON())
}

async function activarAvisos() {
  if (DEMO) throw Object.assign(new Error('En la demo no hay avisos.'), { code: 'P0001' })
  if (!CONFIG.vapid) throw Object.assign(new Error('Falta la clave de avisos en config.js.'), { code: 'P0001' })
  // primero el permiso: iOS solo lo pide dentro del toque
  if (await Notification.requestPermission() !== 'granted') throw Object.assign(new Error('No diste permiso para los avisos.'), { code: 'P0001' })
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(CONFIG.vapid) }).catch(e => {
    // falla dentro del teléfono (Brave, sin servicios de Google): sin el motivo no hay forma de ayudar
    throw Object.assign(new Error(`El navegador no pudo conectarse con su servicio de avisos. Detalle: ${e.name}, ${e.message}`), { code: 'P0001' })
  })
  await datos.guardarSuscripcion(sub.toJSON())
}

async function cerrarSesion() {
  const sub = await suscripcion().catch(() => null)
  if (sub) {
    // si falla por falta de red, el endpoint muerto se limpia solo en el próximo envío
    await datos.quitarSuscripcion(sub.endpoint).catch(e => console.warn(e))
    await sub.unsubscribe()
  }
  await datos.salir()
}

async function hojaCuenta() {
  const yo = persona(d.yo)
  const activo = hayPush() && Notification.permission === 'granted' && !!await suscripcion()
  const avisos = esIOS && !instalada() ? '<p>Para recibir avisos, primero instalá la app: tocá Compartir y después Agregar a inicio. Abrila desde el ícono.</p>'
    : !hayPush() ? '<p>Este navegador no permite avisos.</p>'
    : Notification.permission === 'denied' ? '<p>Los avisos están bloqueados. Activalos en los ajustes del teléfono.</p>'
    : activo ? '<p>Avisos activados en este teléfono.</p>'
    : '<button type="button" class="btn" data-a="avisos">Activar avisos</button>'
  hoja(`<h2 id="ht">Mi cuenta</h2>
  <label class="campo">Nombre<input name="nombre" required maxlength="30" value="${esc(yo.nombre)}"></label>
  <fieldset><legend>Color</legend><div class="colores">${COLORES.map((c, i) => `<label><input class="sr" type="radio" name="color" value="${i}" aria-label="${NOMBRES_COLOR[i]}" ${i === yo.color ? 'checked' : ''}><i style="--c:${c}"></i></label>`).join('')}</div></fieldset>
  ${avisos}
  ${botones('Guardar')}<button type="button" class="btn link peligro" data-a="salir">Cerrar sesión</button>`,
  async f => {
    const n = f.get('nombre').trim()
    if (!n) return false
    await datos.guardarPerfil({ nombre: n, color: Number(f.get('color')) })
    await cargar()
    decir('Cuenta guardada')
  })
  const boton = $('hoja').querySelector('[data-a=avisos]')
  if (boton) boton.onclick = async () => {
    boton.disabled = true
    try {
      await activarAvisos()
      boton.outerHTML = '<p>Avisos activados en este teléfono.</p>'
    } catch (e) {
      const p = $('hoja').querySelector('.err')
      p.textContent = mensaje(e)
      p.hidden = false
      boton.disabled = false
    }
  }
}

/* ---------- eventos ---------- */

const abrirOpciones = o => $('send').classList.toggle('open', o)

const acciones = {
  demo: () => { location.search = '?demo' },
  modo: () => { s.modo = s.modo === 'crear' ? 'entrar' : 'crear'; entrada() },
  menu: () => menu($('menu').hidden),
  nuevo: hojaNuevo,
  codigo: () => hojaCodigo(),
  grupo: hojaGrupo,
  cuenta: hojaCuenta,
  cerrar: () => $('hoja').close(),
  reintentar: iniciar,
  salir: () => cerrarSesion().then(() => $('hoja').close()).catch(e => toast(mensaje(e))),
}

document.addEventListener('click', async e => {
  if (!e.target.closest('#send') && !$('what').value.trim()) abrirOpciones(false)
  if (!e.target.closest('#menu, #grp')) menu(false)
  const b = e.target.closest('[data-a],[data-g],[data-who],[data-hecha],[data-tarea]')
  if (!b) return
  const { a, g, who, hecha, tarea } = b.dataset
  s.fresh = null
  if (a) {
    // copiar, borrar y demás botones de una hoja tienen su propio manejador
    if (a !== 'menu') menu(false)
    return acciones[a]?.()
  }
  if (g) { menu(false); irA(g); return $('grp').focus({ preventScroll: true }) }
  if (who) { s.who = who; elegir(who); return dibujar() }
  if (tarea) return hojaTarea(tarea)
  const t = d.tareas.find(t => t.id === hecha)
  const antes = t.hecha_en
  t.hecha_en = antes ? null : new Date().toISOString()
  decir(antes ? 'Tarea pendiente' : 'Tarea hecha')
  dibujar()
  try {
    await datos.marcar(hecha, !antes)
  } catch (x) {
    t.hecha_en = antes
    dibujar()
    toast(mensaje(x))
  }
  refrescar()
})

document.addEventListener('submit', async e => {
  if (e.target.id !== 'auth') return
  e.preventDefault()
  const f = e.target, boton = f.querySelector('.btn'), error = f.querySelector('.err')
  const { nombre, correo, clave } = Object.fromEntries(new FormData(f))
  boton.disabled = true
  error.hidden = true
  try {
    if (s.modo === 'crear') {
      if (!nombre.trim()) throw Object.assign(new Error('Escribí tu nombre.'), { code: 'P0001' })
      if (!await datos.registrar(nombre.trim(), correo.trim(), clave)) {
        s.modo = 'entrar'
        return entrada('Revisá tu correo para confirmar la cuenta y después entrá.')
      }
    } else await datos.entrar(correo.trim(), clave)
    await iniciar()
  } catch (x) {
    console.warn(x)
    error.textContent = mensaje(x)
    error.hidden = false
    boton.disabled = false
  }
})

let enviando = false
const habilitar = () => { $('go').disabled = enviando || !$('what').value.trim() }
$('what').onfocus = () => { menu(false); abrirOpciones(true) }
$('what').oninput = () => { habilitar(); $('serr').hidden = true }
$('send').onsubmit = async e => {
  e.preventDefault()
  const texto = $('what').value.trim()
  if (!texto || enviando) return
  const para = destino() ?? 'todos', hora = $('when').value, g = s.g
  enviando = true
  habilitar()
  $('serr').hidden = true
  try {
    const id = await datos.crearTarea({ grupo_id: g, para: para === 'todos' ? null : para, texto, hora: hora || null })
    // la tarea ya quedó guardada: si el aviso falla no es un error de envío
    datos.avisar(id).catch(x => console.warn('aviso no enviado', x))
    if ($('what').value.trim() === texto) {
      $('what').value = ''
      $('when').value = ''
      $('what').blur()
      abrirOpciones(false)
    }
    await cargar()
    if (s.g === g) {
      s.who = para
      s.fresh = id
      dibujar()
      document.querySelector('.new')?.scrollIntoView({ block: 'center' })
    }
    decir('Tarea enviada')
  } catch (x) {
    console.warn(x)
    $('serr').textContent = `${mensaje(x)} Tu texto sigue acá.`
    $('serr').hidden = false
  }
  enviando = false
  habilitar()
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('hoja').open) { menu(false); abrirOpciones(false); $('what').blur() }
})
// iOS corta los sockets en segundo plano
document.addEventListener('visibilitychange', () => { if (!document.hidden) refrescar() })
addEventListener('online', refrescar)
addEventListener('offline', () => { s.sinRed = true; dibujar() })

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(e => console.warn(e))
  navigator.serviceWorker.addEventListener('message', async e => {
    const { grupo: g, para } = e.data ?? {}
    if (s.vista !== 'app' || !g) return
    $('hoja').close()
    await cargar()
    irA(g, para)
  })
}

async function arrancar() {
  if (!DEMO && !(CONFIG.url && CONFIG.clave)) return sinConfigurar()
  datos = await import(DEMO ? './demo.js' : './datos.js')
  datos.alSalir(() => {
    soltar?.()
    d = soltar = undefined
    miembrosPintados = ''
    s.g = null
    s.modo = 'entrar'
    $('what').value = ''
    $('hoja').close()
    entrada()
  })
  if (await datos.sesion()) await iniciar()
  else entrada()
}
arrancar()
