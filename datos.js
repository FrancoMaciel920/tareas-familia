import { CONFIG } from './config.js'
import { inicioDelDia } from './logica.js'

const sb = globalThis.supabase.createClient(CONFIG.url, CONFIG.clave)

const ok = async consulta => {
  const { data, error } = await consulta
  if (error) throw error
  return data
}
// con RLS, editar o borrar algo ajeno no da error: simplemente no toca filas
const tocar = async consulta => {
  if (!(await ok(consulta.select('id'))).length) throw new Error('sin cambios')
}

export async function sesion() {
  return (await sb.auth.getSession()).data.session?.user ?? null
}
export const entrar = (email, password) => ok(sb.auth.signInWithPassword({ email, password }))
export async function registrar(nombre, email, password) {
  const data = await ok(sb.auth.signUp({ email, password, options: { data: { nombre } } }))
  return !!data.session
}
// local: cerrar sesión tiene que funcionar sin conexión
export const salir = () => ok(sb.auth.signOut({ scope: 'local' }))
export function alSalir(cb) {
  sb.auth.onAuthStateChange(evento => { if (evento === 'SIGNED_OUT') cb() })
}

export async function cargar() {
  const user = await sesion()
  if (!user) throw new Error('sin sesión')
  let yo = await ok(sb.from('perfiles').select('id').eq('id', user.id).maybeSingle())
  if (!yo) {
    const nombre = String(user.user_metadata.nombre || user.email.split('@')[0]).trim().slice(0, 30) || 'Sin nombre'
    const { error } = await sb.from('perfiles').insert({ id: user.id, nombre, color: Math.floor(Math.random() * 8) })
    if (error && error.code !== '23505') throw error
  }
  // shortcut: tope de 1000 filas por consulta de Supabase, paginar si un grupo junta más pendientes
  const [grupos, miembros, perfiles, codigos, tareas] = await Promise.all([
    ok(sb.from('grupos').select('id, nombre').order('creado')),
    ok(sb.from('miembros').select('grupo_id, usuario_id')),
    ok(sb.from('perfiles').select('id, nombre, color').order('nombre')),
    ok(sb.from('invitaciones').select('grupo_id, codigo')),
    ok(sb.from('tareas').select('id, grupo_id, creada_por, para, texto, hora, hecha_en, creada')
      .or(`hecha_en.is.null,hecha_en.gte.${inicioDelDia().toISOString()}`)),
  ])
  return {
    yo: user.id,
    perfiles: Object.fromEntries(perfiles.map(p => [p.id, p])),
    grupos: grupos.map(g => ({
      ...g,
      codigo: codigos.find(c => c.grupo_id === g.id)?.codigo ?? '',
      miembros: perfiles.filter(p => miembros.some(m => m.grupo_id === g.id && m.usuario_id === p.id))
        .map(p => p.id).sort((a, b) => (b === user.id) - (a === user.id)),
    })),
    tareas: tareas.map(t => ({ ...t, hora: t.hora?.slice(0, 5) ?? null })),
  }
}

export const crearTarea = async t => (await ok(sb.from('tareas').insert(t).select('id').single())).id
export const avisar = tarea => ok(sb.functions.invoke('avisar', { body: { tarea } }))
export const marcar = (id, hecha) => tocar(sb.from('tareas').update({ hecha_en: hecha ? new Date().toISOString() : null }).eq('id', id))
export const editar = (id, cambios) => tocar(sb.from('tareas').update(cambios).eq('id', id))
export const borrar = id => tocar(sb.from('tareas').delete().eq('id', id))

export const crearGrupo = nombre => ok(sb.rpc('crear_grupo', { nombre }))
export const unirse = codigo => ok(sb.rpc('unirse', { codigo }))
export const renovarCodigo = grupo => ok(sb.rpc('renovar_codigo', { grupo }))
export const salirDeGrupo = grupo => ok(sb.rpc('salir_de_grupo', { grupo }))
export const guardarPerfil = async cambios => ok(sb.from('perfiles').update(cambios).eq('id', (await sesion()).id))

export const guardarSuscripcion = s => ok(sb.rpc('guardar_suscripcion', { endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth }))
export const quitarSuscripcion = endpoint => ok(sb.from('suscripciones').delete().eq('endpoint', endpoint))

export function escuchar(cb) {
  const canal = sb.channel('cambios')
  for (const table of ['tareas', 'miembros']) canal.on('postgres_changes', { event: '*', schema: 'public', table }, cb)
  // al reconectar pudo haberse perdido algo
  canal.subscribe(estado => { if (estado === 'SUBSCRIBED') cb() })
  return () => sb.removeChannel(canal)
}
