// Datos en memoria con la misma interfaz que datos.js (?demo)
const YO = 'ana'
const perfiles = Object.fromEntries([['ana', 'Ana', 0], ['martin', 'Martín', 1], ['sofi', 'Sofi', 2], ['tomi', 'Tomi', 3], ['elena', 'Elena', 4]]
  .map(([id, nombre, color]) => [id, { id, nombre, color }]))
let grupos = [
  { id: 'familia', nombre: 'Familia', miembros: ['ana', 'martin', 'sofi', 'tomi'], codigo: 'FAMLA23456' },
  { id: 'abuela', nombre: 'Casa de la abuela', miembros: ['ana', 'martin', 'elena'], codigo: 'ABUELA7892' },
  { id: 'vacas', nombre: 'Vacaciones', miembros: ['ana', 'martin', 'sofi', 'tomi', 'elena'], codigo: 'PLAYA45678' },
]
let n = 0
const nuevoId = () => 't' + String(++n).padStart(4, '0')
let tareas = [
  ['familia', 'martin', 'ana', '18:00', 'Llevar los papeles al dentista'], ['familia', 'ana', 'tomi', '18:30', 'Preparar la mochila para mañana'],
  ['familia', 'sofi', 'martin', '19:00', 'Comprar pan y leche al volver'], ['familia', 'ana', null, '21:00', 'Poner la mesa entre todos'],
  ['familia', 'martin', null, null, 'Ordenar el living, mañana hay visitas'], ['familia', 'tomi', null, null, 'Dar de comer a Luna', 1],
  ['familia', 'ana', 'sofi', null, 'Sacar la basura antes de dormir'], ['familia', 'martin', 'sofi', '13:30', 'Pasear a Luna', 1],
  ['familia', 'ana', 'martin', null, 'Pagar la luz', 1], ['familia', 'martin', 'tomi', '16:30', 'Ordenar el cuarto', 1],
  ['abuela', 'elena', null, null, 'Pasar a buscar las sillas'], ['abuela', 'elena', 'martin', '10:00', 'Arreglar la canilla del patio'],
  ['abuela', 'ana', 'ana', null, 'Pedir la receta del médico', 1], ['vacas', 'martin', null, null, 'Revisar que estén los documentos'],
  ['vacas', 'ana', 'martin', null, 'Llevar el auto al taller'], ['vacas', 'ana', 'sofi', null, 'Elegir los juegos para el viaje'],
].map(([grupo_id, creada_por, para, hora, texto, hecha]) => {
  const id = nuevoId()
  return { id, grupo_id, creada_por, para, hora, texto, hecha_en: hecha ? new Date().toISOString() : null, creada: id }
})

let avisarCambio = () => {}
const cambiar = () => avisarCambio()
const grupo = id => grupos.find(g => g.id === id)
const codigoNuevo = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('')
const invalido = () => Object.assign(new Error('Ese código de invitación no es válido'), { code: 'P0001' })
const mios = () => grupos.filter(g => g.miembros.includes(YO))

export const sesion = async () => ({ id: YO })
export const entrar = async () => {}
export const registrar = async () => true
export const salir = async () => location.reload()
export const alSalir = () => {}
export const cargar = async () => structuredClone({ yo: YO, perfiles, grupos: mios(), tareas })

export async function crearTarea(t) {
  const id = nuevoId()
  tareas.push({ ...t, id, creada_por: YO, hecha_en: null, creada: id })
  cambiar()
  return id
}
export const avisar = async () => {}
export async function marcar(id, hecha) {
  tareas.find(t => t.id === id).hecha_en = hecha ? new Date().toISOString() : null
  cambiar()
}
export async function editar(id, cambios) {
  Object.assign(tareas.find(t => t.id === id), cambios)
  cambiar()
}
export async function borrar(id) {
  tareas = tareas.filter(t => t.id !== id)
  cambiar()
}
export async function crearGrupo(nombre) {
  const id = nuevoId()
  grupos.push({ id, nombre, miembros: [YO], codigo: codigoNuevo() })
  return id
}
export async function unirse(codigo) {
  const limpio = codigo.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const g = grupos.find(g => g.codigo === limpio)
  if (!g) throw invalido()
  if (!g.miembros.includes(YO)) g.miembros.unshift(YO)
  return g.id
}
export const renovarCodigo = async id => (grupo(id).codigo = codigoNuevo())
export async function salirDeGrupo(id) {
  const g = grupo(id)
  g.miembros = g.miembros.filter(m => m !== YO)
  for (const t of tareas) if (t.grupo_id === id && t.para === YO && !t.hecha_en) t.para = null
  if (!g.miembros.length) grupos = grupos.filter(x => x !== g)
}
export const guardarPerfil = async cambios => { Object.assign(perfiles[YO], cambios) }
export const guardarSuscripcion = async () => {}
export const quitarSuscripcion = async () => {}
export function escuchar(cb) {
  avisarCambio = cb
  return () => { avisarCambio = () => {} }
}
