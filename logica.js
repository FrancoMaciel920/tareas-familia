export const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';')

// "todos" muestra solo lo que es para todos, no la suma del grupo
export const delDestinatario = (tareas, grupo, quien) =>
  tareas.filter(t => t.grupo_id === grupo && (quien === 'todos' ? t.para === null : t.para === quien))

export const porHora = tareas => [...tareas].sort((a, b) =>
  (a.hora || '99').localeCompare(b.hora || '99') || String(a.creada).localeCompare(String(b.creada)))

export const inicioDelDia = (ahora = new Date()) => new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())

// pendientes siempre; hechas, solo las de hoy según el reloj del teléfono
export const visibles = (tareas, ahora = new Date()) =>
  tareas.filter(t => !t.hecha_en || new Date(t.hecha_en) >= inicioDelDia(ahora))

export const progreso = tareas => tareas.length ? tareas.filter(t => t.hecha_en).length / tareas.length : 0
