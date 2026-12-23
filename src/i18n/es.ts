import type { Reason } from '../domain/explain.ts'
import { formatPoints, formatScore } from '../domain/rubric.ts'
import { clockParts, DAY_MINUTES, weekday } from '../domain/time.ts'
import { type Catalog, en } from './en.ts'

const DAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] as const

/** Lowercase, the way Spanish writes days inside a sentence. */
const dayInside = (value: number): string => DAY_NAMES[weekday(value)] ?? DAY_NAMES[0]
const day = (value: number) => dayInside(value).replace(/^./, (letter) => letter.toUpperCase())
/** Labels start with a capital. This takes it away again for the middle of a sentence. */
const inside = (name: string) => name.toLowerCase()

/** 1440, but 10 080: a space from five digits up, which reads the same in every Spanish-speaking country. */
const number = (value: number) => String(value).replace(/\B(?=(?:\d{3})+$)/g, value < 10_000 ? '' : '\u00A0')
const plural = (count: number, one: string, many = `${one}s`) => `${number(count)} ${count === 1 ? one : many}`

/** 8:45 a. m. */
function time(minute: number): string {
  const { hour12, minutes, morning } = clockParts(minute)
  return `${hour12}:${minutes} ${morning ? 'a. m.' : 'p. m.'}`
}
/** 9 a. m. on the hour, 8:45 a. m. otherwise. */
const timeShort = (minute: number) => time(minute).replace(':00', '')
/** One o’clock is singular: a la 1:15, but a las 2:15. */
const at = (clock: string) => `${/^1\b/.test(clock) ? 'a la' : 'a las'} ${clock}`

/** De 8:45 a 9:15 a. m., with both halves of the day when they differ. */
function range(from: number, to: number): string {
  const sameHalf = clockParts(from).morning === clockParts(to).morning && to - from < DAY_MINUTES / 2
  return `de ${sameHalf ? time(from).replace(/ [ap]\. m\.$/, '') : time(from)} a ${time(to)}`
}

function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest} min`
  return rest ? `${hours} h ${rest} min` : `${hours} h`
}

const list = (items: readonly string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items.at(-1) ?? ''}`

const runMinutes = (minutes: number) => `${plural(minutes, 'minuto')} de esta carrera ${minutes === 1 ? 'cae' : 'caen'}`

function reason(why: Reason): string {
  switch (why.kind) {
    case 'work-overlap':
      return `${runMinutes(why.minutes)} dentro del horario laboral ${list(why.days.map((item) => `del ${dayInside(item)}`))}.`
    case 'no-work-day':
      return `El ${dayInside(why.day)} no hay horario laboral con el que chocar.`
    case 'ends-as-work-starts':
      return 'La carrera termina a las 9 a. m., justo cuando empieza el trabajo. Aun así, encaja.'
    case 'starts-as-work-ends':
      return 'La carrera empieza a las 5 p. m., justo cuando termina el trabajo. Aun así, encaja.'
    case 'outside-work':
      return 'Toda la carrera queda fuera del horario laboral de lunes a viernes.'
    case 'night-overlap':
      return `${runMinutes(why.minutes)} entre las 11 p. m. y las 5 a. m.`
    case 'ends-as-night-starts':
      return 'La carrera termina a las 11 p. m., justo cuando empieza el horario nocturno. No hay penalización.'
    case 'starts-as-night-ends':
      return 'La carrera empieza a las 5 a. m., justo cuando termina el horario nocturno. No hay penalización.'
    case 'outside-night':
      return 'Ninguna parte de la carrera cae entre las 11 p. m. y las 5 a. m.'
    case 'early-5k':
      return 'El plan de ejemplo pide una carrera de 5 km o más antes de la semana 4.'
    case 'no-early-5k':
      return 'No aparece ninguna carrera de 5 km o más antes de la semana 4.'
  }
}

function effect(weight: number, points: number): string {
  if (weight < 0) return points < 0 ? `Resta ${Math.abs(points)} puntos` : 'No resta nada'
  return points > 0 ? `Gana los ${weight} puntos` : `Gana 0 de ${weight} puntos`
}

const LOCATION_AND_TIME = 'Incluye el lugar y la hora de cada entrenamiento'
const WORK_HOURS =
  'Trabajo de lunes a viernes de 9:00 a. m. a 5:00 p. m., así que las sesiones tienen que quedar fuera de ese horario.'
const FROM_SCRATCH = 'No he hecho nada de cardio en cinco años, así que empiezo desde cero.'

export const es: Catalog = {
  tie: (text) =>
    text
      .replace(/\b([ap])\. m\./g, '$1.\u00A0m.')
      .replace(/(\d) ([ap]\.|km\b|min\b|h\b|%)/g, '$1\u00A0$2')
      .replace(/\b([Ss]emana|[Rr]egla|[Pp]aso) (\d)/g, '$1\u00A0$2'),

  day,
  dayShort: (value) => day(value).slice(0, 3),
  number,
  time,
  timeShort,
  range,
  slot: (from, to, startDay) =>
    to >= DAY_MINUTES ? `${range(from, to)} del ${dayInside(startDay + 1)}` : range(from, to),
  duration,
  minutes: (count) => plural(count, 'minuto'),
  decisions: (count) => plural(count, 'decisión', 'decisiones'),
  notes: (count) => plural(count, 'nota'),
  decimal: en.decimal,
  quoted: (text) => `“${text}”`,

  meta: {
    title: '5K Rubric Lab: ¿qué cambia si sales a correr a las 8:45 a. m.?',
    description:
      'La misma carrera de las 8:45 a. m. obtiene 485 puntos el lunes y 545 el sábado. Mira cómo 14 reglas claras reemplazaron una lista hecha por IA y sigue el rastro de cada punto.',
    shareTitle: '¿Qué cambia si sales a correr a las 8:45 a. m.?',
    shareDescription:
      'La misma carrera obtiene 485 puntos el lunes y 545 el sábado. Sigue cada punto hasta la petición original.',
    imageAlt:
      'Línea de tiempo de una carrera del lunes, de 8:45 a 9:15 a. m. Los últimos 15 minutos caen dentro del horario laboral y la puntuación es de 485 sobre 545.',
    noScript:
      'Para cambiar la carrera y registrar una evaluación hace falta JavaScript. El ejemplo y la comparación completa de abajo funcionan sin él.',
  },

  translated: { note: 'La petición original está en inglés. Lo de arriba es una traducción.', show: 'Ver el original en inglés' },

  header: {
    skip: 'Saltar al contenido',
    steps: 'Los cinco pasos',
    language: 'Idioma',
    languages: { en: 'Inglés', zh: 'Chino mandarín', hi: 'Hindi', es: 'Español' },
  },

  step: (current, total) => `Paso ${current} de ${total}`,
  steps: {
    lab: { name: 'Prueba una carrera', short: 'Prueba' },
    compare: { name: 'Compara las rúbricas', short: 'Compara' },
    review: { name: 'Evalúa un plan', short: 'Evalúa' },
    agreement: { name: 'Mira si coinciden', short: 'Acuerdo' },
    learned: { name: 'Lo que aprendí', short: 'Aprendí' },
  },

  prompt: `Quiero entrenar para un 5K. ${FROM_SCRATCH} Me gustaría entrenar cinco días a la semana y descansar los otros dos, en un parque cerca de mi oficina en Downtown Brooklyn o de mi apartamento en Park Slope. ${WORK_HOURS} Por favor, crea un programa de ejercicio de cuatro semanas. ${LOCATION_AND_TIME}, y qué ejercicios debo hacer. Por favor, presenta el plan en una tabla diaria estructurada en una hoja de cálculo de Excel.`,

  rules: {
    '01': {
      label: 'Duración',
      draft: 'La respuesta ofrece un programa de ejercicio que cubre cuatro semanas.',
      rule: 'El calendario cubre exactamente cuatro semanas.',
      rationale: 'Un calendario más corto deja sin planificar una parte del periodo de entrenamiento que se pidió.',
      plain: 'El plan dura 4 semanas. Ni más ni menos.',
      vague: 'que cubre cuatro semanas',
      test: 'exactamente cuatro semanas',
      quote: 'Por favor, crea un programa de ejercicio de cuatro semanas.',
      gap: 'Un plan de seis semanas también cubre cuatro semanas, así que el borrador podría aceptarlo.',
      evidence: 'La primera y la última fila del calendario, que muestren de la semana 1 a la semana 4 y nada después.',
      beyond: null,
    },
    '02': {
      label: 'Meta de 5K',
      draft: 'El programa está diseñado para preparar al usuario para un 5K.',
      rule: 'El calendario semanal para correr termina con una carrera de 5 km.',
      rationale: 'Usé un 5K final para comprobar si el calendario avanza hacia la meta principal de la persona que corre.',
      plain: 'El plan termina con la carrera de 5K.',
      vague: 'diseñado para preparar',
      test: 'termina con una carrera de 5 km',
      quote: 'Quiero entrenar para un 5K.',
      gap: 'Que un plan esté diseñado o no para preparar a alguien es cuestión de opinión. Dos personas podrían evaluar de forma distinta el mismo plan.',
      evidence: 'La última carrera que aparece en la semana 4, con su distancia.',
      beyond:
        'La persona pidió entrenar para un 5K. Exigir una carrera de 5 km al final es mi manera de comprobar que el plan llega a esa meta.',
    },
    '03': {
      label: 'Nivel inicial',
      draft: 'El programa se adapta a una persona principiante que no ha hecho cardio en cinco años.',
      rule: 'Ninguna carrera de la semana 1 dura más de 20 minutos.',
      rationale:
        'Después de una pausa de cinco años, importa empezar con algo manejable. Usé un límite de tiempo para que eso se pueda comprobar.',
      plain: 'La semana 1 empieza suave. Ninguna carrera dura más de 20 minutos.',
      vague: 'se adapta a una persona principiante',
      test: 'más de 20 minutos',
      quote: FROM_SCRATCH,
      gap: 'El borrador nunca dice cómo es un plan que se adapta a una persona principiante, así que podría pasar cualquier plan que diga ser fácil.',
      evidence: 'La duración de cada carrera de la semana 1. La más larga debe durar 20 minutos o menos.',
      beyond:
        'La persona habló de una larga pausa sin cardio, no de un límite de tiempo. El tope de 20 minutos es un criterio mío para este ejercicio, no un consejo de entrenamiento.',
    },
    '04': {
      label: 'Días de entrenamiento',
      draft: 'Cada semana incluye exactamente cinco días de entrenamiento.',
      rule: 'Cada semana tiene entrenamientos en exactamente cinco días distintos.',
      rationale:
        'Con otra frecuencia, el plan todavía se puede usar. Dos carreras en un mismo día cuentan como un solo día.',
      plain: 'Cada semana tiene 5 días de entrenamiento.',
      vague: 'cinco días de entrenamiento',
      test: 'exactamente cinco días distintos',
      quote: 'entrenar cinco días a la semana',
      gap: 'El borrador no dice cómo contar dos entrenamientos en un mismo día. La versión revisada cuenta días, no sesiones.',
      evidence: 'La cuenta de los días de entrenamiento distintos de cada semana: 5, 5, 5 y 5.',
      beyond: null,
    },
    '05': {
      label: 'Días de descanso',
      draft: 'Cada semana incluye exactamente dos días de descanso.',
      rule: 'Cada semana marca exactamente dos días como días de descanso.',
      rationale: 'Un día en blanco podría ser un olvido. La palabra “descanso” deja claro el calendario.',
      plain: 'Cada semana tiene 2 días marcados como “descanso”.',
      vague: 'incluye exactamente dos días de descanso',
      test: 'marca exactamente dos días',
      quote: 'descansar los otros dos',
      gap: 'Una fila vacía podría ser un día de descanso o un error. Con el borrador, quien evalúa tiene que adivinar.',
      evidence: 'Dos filas de cada semana que estén marcadas como descanso.',
      beyond: null,
    },
    '06': {
      label: 'Nombre del parque',
      draft: 'Cada entrenamiento especifica un lugar.',
      rule: 'Cada entrenamiento nombra un parque concreto.',
      rationale: 'Si solo aparece un barrio, la persona tiene que adivinar adónde ir.',
      plain: 'Cada entrenamiento dice el nombre de un parque.',
      vague: 'un lugar',
      test: 'nombra un parque concreto',
      quote: LOCATION_AND_TIME,
      gap: 'Un barrio como Park Slope es un lugar, así que el borrador lo aceptaría.',
      evidence: 'El parque que se nombra en cada fila de entrenamiento, como Prospect Park.',
      beyond: null,
    },
    '07': {
      label: 'Cercanía',
      draft: 'Cada entrenamiento se hace en un parque cerca de Downtown Brooklyn o de Park Slope.',
      rule: 'Cada parque está dentro de Downtown Brooklyn o de Park Slope, o limita con alguno de esos barrios.',
      rationale:
        'Usé los límites de los parques para definir “cerca”. Un trayecto más largo hace que el plan sea menos cómodo.',
      plain: 'El parque queda justo al lado de la oficina o de la casa de la persona.',
      vague: 'cerca',
      test: 'limita con alguno de esos barrios',
      quote: 'en un parque cerca de mi oficina en Downtown Brooklyn o de mi apartamento en Park Slope',
      gap: 'El borrador repite la palabra “cerca” sin decir a qué distancia.',
      evidence: 'Una comprobación en el mapa para cada parque. Prospect Park, por ejemplo, limita con Park Slope.',
      beyond:
        'La persona dijo “cerca” y nunca dio una distancia. Contar los parques que tocan alguno de los barrios es mi interpretación.',
    },
    '08': {
      label: 'Hora de inicio',
      draft: 'Cada entrenamiento especifica una hora programada.',
      rule: 'Cada entrenamiento indica una hora de inicio.',
      rationale: 'Si solo dice “por la mañana”, la persona tiene que adivinar cuándo empieza el entrenamiento.',
      plain: 'Cada entrenamiento dice a qué hora empieza.',
      vague: 'una hora programada',
      test: 'hora de inicio',
      quote: LOCATION_AND_TIME,
      gap: 'Se podría defender que un plan que dice “por la mañana” ya dio una hora. Una hora de inicio resuelve la duda.',
      evidence: 'Una hora exacta en cada fila de entrenamiento, como 6:30 a. m.',
      beyond: null,
    },
    '09': {
      label: 'Horario laboral',
      draft: 'Todos los entrenamientos de lunes a viernes ocurren por completo fuera del horario de 9:00 a. m. a 5:00 p. m.',
      rule: 'Cada entrenamiento de lunes a viernes termina a más tardar a las 9 a. m. o empieza a las 5 p. m. o después.',
      rationale: 'Aunque coincidan solo un momento, la sesión choca con el trabajo de la persona.',
      plain: 'Los entrenamientos de lunes a viernes no ocupan horas de trabajo.',
      vague: 'fuera del horario de 9:00 a. m. a 5:00 p. m.',
      test: 'termina a más tardar a las 9 a. m. o empieza a las 5 p. m. o después',
      quote: WORK_HOURS,
      gap: 'El borrador no aclara los límites. La versión revisada permite que una carrera termine exactamente a las 9 a. m. o empiece exactamente a las 5 p. m.',
      evidence:
        'La hora de inicio más la duración de cada entrenamiento de lunes a viernes. Si empieza a las 8:30 a. m. y dura 30 minutos, termina a las 9 a. m. y cumple.',
      beyond: null,
    },
    '10': {
      label: 'Ejercicios',
      draft: 'Cada entrenamiento especifica los ejercicios que hay que hacer.',
      rule: 'Cada entrenamiento nombra un ejercicio, como caminar o trotar.',
      rationale:
        'Una persona principiante necesita una actividad que seguir. “Cardio”, sin más, deja la elección abierta.',
      plain: 'Cada entrenamiento dice qué hacer.',
      vague: 'especifica los ejercicios',
      test: 'nombra un ejercicio',
      quote: 'qué ejercicios debo hacer',
      gap: 'Un plan que pone “cardio” todos los días podría decir que especifica los ejercicios.',
      evidence: 'La actividad de cada fila de entrenamiento, como una caminata rápida o un trote suave.',
      beyond: null,
    },
    '11': {
      label: 'Tabla diaria',
      draft: 'El programa está organizado en una tabla diaria estructurada.',
      rule: 'La tabla incluye una entrada separada para cada uno de los 28 días.',
      rationale: 'Si falta una entrada, el calendario es más difícil de seguir, pero fácil de arreglar.',
      plain: 'Cada uno de los 28 días tiene su propio lugar en la tabla.',
      vague: 'tabla diaria estructurada',
      test: 'cada uno de los 28 días',
      quote: 'una tabla diaria estructurada',
      gap: 'Una tabla que solo incluye los días de entrenamiento también podría parecer estructurada y diaria.',
      evidence: 'Una cuenta de 28 entradas, con los días de descanso incluidos.',
      beyond: null,
    },
    '12': {
      label: 'Archivo de Excel',
      draft: 'La respuesta entrega el programa en una hoja de cálculo de Excel.',
      rule: 'El plan se abre como un libro de Excel (.xlsx o .xls).',
      rationale: 'Otro formato es poco práctico, pero la persona todavía puede usar el plan.',
      plain: 'El plan es un archivo que se abre en Excel.',
      vague: 'en una hoja de cálculo de Excel',
      test: '.xlsx o .xls',
      quote: 'una hoja de cálculo de Excel',
      gap: 'Una tabla pegada o un CSV se podrían defender en un sentido o en otro. Abrir el archivo es una comprobación de sí o no.',
      evidence: 'La extensión del archivo, y que el archivo se abra en Excel.',
      beyond: null,
    },
    '13': {
      label: 'Horario nocturno',
      draft: null,
      rule: 'Algún entrenamiento cae, aunque sea en parte, en la franja de 11 p. m. a 5 a. m.',
      rationale:
        'Una sesión nocturna en el parque puede no chocar con el trabajo y, aun así, ser difícil de cumplir.',
      plain: 'Se quitan puntos si un entrenamiento es en plena noche.',
      vague: null,
      test: '11 p. m. a 5 a. m.',
      quote: WORK_HOURS,
      gap: 'Ninguna regla del borrador menciona las horas de la noche, así que una carrera a medianoche podría colarse.',
      evidence:
        'La hora de inicio y la de fin de cualquier sesión que sea muy tarde o muy temprano. Una carrera que termina a las 11 p. m. no recibe penalización.',
      beyond: 'La persona solo descartó el horario laboral. La franja de 11 p. m. a 5 a. m. es un límite que añadí yo.',
    },
    '14': {
      label: '5K antes de tiempo',
      draft: null,
      rule: 'El plan exige una carrera de 5 km o más antes de la semana 4.',
      rationale:
        'Un 5K antes de tiempo recorta el tiempo que tiene una persona principiante para llegar poco a poco a la distancia completa.',
      plain: 'Se quitan puntos si hay un 5K completo antes de la semana 4.',
      vague: null,
      test: '5 km o más antes de la semana 4',
      quote: FROM_SCRATCH,
      gap: 'Ninguna regla del borrador menciona la distancia antes del día de la carrera, así que 5 km completos en la semana 1 podrían colarse.',
      evidence: 'La carrera más larga de las semanas 1 a 3, con su distancia.',
      beyond:
        'La persona nunca puso un límite de distancia. Considerar que 5 km antes de la semana 4 es demasiado pronto es una decisión mía para un plan de cuatro semanas.',
    },
  },

  status: {
    met: 'Cumple',
    missed: 'No cumple',
    clear: 'No activada',
    triggered: 'Activada',
    unreviewed: 'Sin evaluar',
  },
  basis: { Prompt: 'Petición', Judgment: 'Criterio propio' },
  category: {
    'Instruction following': 'Seguimiento de instrucciones',
    Reasoning: 'Razonamiento',
    Formatting: 'Formato',
  },
  presets: {
    weekday: 'Choque el lunes',
    weekend: 'La misma hora el sábado',
    overnight: 'Miércoles muy tarde',
    early: 'Distancia completa en la semana 3',
    both: 'Las dos penalizaciones',
    boundary: 'Termina a las 9 a. m.',
    'one-minute': 'Termina a las 9:01 a. m.',
    'start-of-evening': 'Empieza a las 5 p. m.',
    'end-of-night': 'Empieza a las 5 a. m.',
    'cross-midnight': 'Del domingo al lunes',
    combined: '5K antes de tiempo, en horas de trabajo',
  },

  reason,
  verdict: {
    '09': 'La carrera choca con el horario de trabajo.',
    '13': 'La carrera es en plena noche.',
    '14': 'El 5K completo llega demasiado pronto.',
  },
  fits: 'La carrera encaja. No pierde puntos.',

  lab: {
    question: '¿Qué cambia si sales a correr a las 8:45 a. m.?',
    intro: (rulesCount) =>
      `Una rúbrica es una lista de reglas para dar puntos. Una IA escribió una para el plan de 5K de una persona principiante. Yo la reescribí con ${rulesCount} reglas claras.`,
    badLink: 'Ese enlace tenía ajustes que esta página no pudo leer, así que este es el ejemplo inicial.',
    bench: 'La carrera, las reglas y la puntuación',
    run: 'La carrera',
    rules: 'Las reglas',
    score: 'La puntuación',
    scenario: 'Situación de ejemplo',
    assumed: (live, others) =>
      `Esta carrera es inventada. Aquí solo pueden cambiar las reglas ${list(live)}. Se da por hecho que las otras ${others} se cumplen.`,
    days: 'Día de la carrera, con su puntuación',

    settings: 'Ajustes de la carrera',
    day: 'Día',
    start: 'Hora de inicio',
    length: 'Duración en minutos',
    shorter: 'Un minuto menos',
    longer: 'Un minuto más',
    early: '5K antes de tiempo',
    earlyNote: 'El plan tiene 5 km completos antes de la semana 4',
    startError: 'Escribe una hora de inicio, como 8:45 a. m.',
    lengthError: (min, max) => `Escribe minutos enteros, de ${number(min)} a ${number(max)}.`,
    try: 'Prueba',
    allCases: (count) => `Las ${count} carreras con truco`,
    restore: 'Restaurar el ejemplo',

    sliderStart: 'Hora de inicio',
    sliderLength: 'Duración',
    startValue: (clock, on) => `${clock}, ${inside(on)}`,
    lengthValue: (length, end) => `${length}, termina ${at(end)}`,
    drag: 'Arrastra la barra para mover la carrera, o su borde derecho para cambiar la duración.',
    keys: 'Las teclas de flecha avanzan o retroceden un minuto. Con Shift, 15.',
    noTimeline: 'La línea de tiempo volverá cuando la hora de inicio y la duración sean válidas.',
    work: { name: 'Horario laboral', short: 'Trabajo', hours: '9 a. m. a 5 p. m.' },
    night: { name: 'Horario nocturno', short: 'Noche', hours: '11 p. m. a 5 a. m.' },
    noWork: (on) => `${on} sin trabajo`,
    noWorkShort: 'Sin trabajo',
    insideWork: (length) => `<b>${length}</b> en horario laboral`,
    insideNight: (length) => `<b>${length}</b> en horario nocturno`,

    passing: (passed, total) => `${passed} de ${total} están bien`,
    lamp: (id, label, state, points) => `${id} ${label}: ${state}, ${points}`,
    seeRule: (id) => `Ver la regla ${id} en la comparación`,
    requestSaid: 'La petición decía',
    myJudgment: 'Mi criterio',
    why: '¿Por qué existe esta regla?',
    closest: (on, clock) => `La hora más cercana que encaja el ${inside(on)}: <b>${clock}</b>`,
    move: 'Mover la carrera ahí',
    noFit: (on) => `El ${inside(on)} no hay ninguna hora de inicio que encaje con una carrera tan larga.`,

    noScore: 'Sin puntuación',
    fixInput: 'Corrige la hora de inicio o la duración para puntuar esta carrera.',
    scoreOf: (net, available) => `Puntuación: ${net} de ${available}`,
    of: (available) => `de ${available}`,
    outOf: (net, available) => `${net} de ${available}`,
    most: 'Máximo de puntos posible',
    total: 'Puntuación',
    copy: 'Copiar enlace',
    copied: 'Enlace copiado',
    copiedNote: 'Enlace copiado. Guarda el día, la hora de inicio, la duración y el ajuste “5K antes de tiempo”.',
    copyByHand: 'Este navegador no permite copiar. Copia el enlace desde aquí:',
    slide: 'Exportar diapositiva',
    announce: (net, available, reasons) => `Puntuación: ${net} de ${available}. ${reasons.join(' ')}`,
    announceRule: (id, why, points) => `Regla ${id}: ${why} ${points}.`,
    announceInvalid: 'Sin puntuación. Corrige la hora de inicio o la duración.',
  },
  effect,

  closer: {
    title: 'Mira más de cerca',
    tape: {
      title: 'De dónde salen los puntos',
      line: 'Cada bloque es una regla. Un bloque más grande vale más puntos.',
    },
    week: {
      title: 'Todas las horas de inicio de esta semana',
      line: (length) => `Las horas en verde brillante sirven para una carrera de ${length}. Las oscuras pierden puntos.`,
    },
    cases: {
      title: (count) => `${count} carreras con truco`,
      line: (points) => `Un minuto de más puede costar ${points} puntos.`,
    },
    words: {
      title: 'Palabras que conviene conocer',
      line: 'Qué significan aquí 5K, rúbrica y penalización.',
    },
  },

  words: [
    ['5K', 'Una carrera de 5 kilómetros. Son unas 3.1 millas.'],
    ['Plan', 'El calendario de la persona que corre: cuándo correr, dónde correr y qué hacer.'],
    ['Rúbrica', 'Una lista de reglas para dar puntos.'],
    ['Penalización', 'Una regla que quita puntos.'],
    ['Quien evalúa', 'La persona que revisa el plan y da los puntos.'],
    ['IA', 'Un programa de computadora que puede escribir respuestas. Escribió la primera lista.'],
  ],

  tape: {
    earnable: 'Puntos que se pueden ganar',
    penalties: 'Penalizaciones',
    earned: 'Ganados',
    missed: 'No ganados',
    clear: 'Sin penalización',
    applied: 'Penalización aplicada',
    worth: (points, weight) =>
      weight > 0
        ? `${points} de ${weight}`
        : points < 0
          ? formatPoints(points)
          : `0, con penalización de ${Math.abs(weight)} si se activa`,
    caption: 'Cada regla y los puntos que suma o resta',
    rule: 'Regla',
    decision: 'Decisión',
    points: 'Puntos',
    sum: (earned, deducted) => `${earned} ganados menos ${deducted} restados`,
  },

  week: {
    reading: (open, all) => `Encajan <b>${open}</b> de los ${all} minutos de inicio`,
    probe: (on, times, net) => `${on}, ${times}: <b>${net}</b>`,
    fits: 'Encaja',
    work: 'Choca con el trabajo',
    night: 'En plena noche',
    hint: 'Toca un carril o arrastra sobre él para probar esa hora.',
    asList: 'Ver en una lista las horas que encajan',
    none: 'Ninguna hora de inicio encaja con una carrera tan larga.',
    at,
    between: (from, to) => `de ${from} a ${to}`,
    join: (parts) => parts.join(' y '),
  },

  cases: {
    intro: (count) =>
      `Estas ${count} carreras están justo donde una regla cambia de resultado. Tu navegador puntúa cada una con las mismas reglas. Carga una para verla en la línea de tiempo.`,
    run: 'Carrera',
    work: 'Horario laboral',
    night: 'Horario nocturno',
    overlap: 'Choque',
    facts: (on, times, length) => `${on}, ${times}, ${length}`,
    noneLost: 'No pierde puntos',
    score: (net) => `Puntuación: ${net}`,
    load: 'Cargar',
    loaded: 'Cargada',
    loadName: (title) => `Cargar: ${title}`,
    loadedName: (title) => `Ya cargada: ${title}`,
  },

  compare: {
    title: 'De reglas confusas a reglas claras',
    line: 'Las reglas viejas obligaban a adivinar. Las nuevas se contestan con sí o no.',
    more: 'Convertí el borrador de una lista en reglas de puntuación que dos personas pueden aplicar al mismo plan de entrenamiento.',
    figure: {
      before: 'Borrador hecho por IA',
      after: 'Mi nueva versión',
      passes: 'Un plan de 6 semanas podría pasar.',
      fails: 'Un plan de 6 semanas no pasa.',
    },
    request: 'Lo que pidió la persona que corre',
    summary:
      'Una persona principiante que vuelve al cardio después de cinco años quiere cuatro semanas de entrenamiento para un 5K, con cinco días de entrenamiento y dos días de descanso cada semana. Hay que usar parques cerca de Downtown Brooklyn o de Park Slope, evitar el horario laboral de lunes a viernes de 9 a. m. a 5 p. m. y anotar la hora, el lugar y los ejercicios de cada sesión en una tabla diaria de Excel.',
    readRequest: 'Leer la petición completa',
    linkRule: (id, label) => `Regla ${id} ${label}`,
    requestNote: 'Cada frase resaltada tiene enlaces a las reglas que la comprueban.',

    view: 'Vista de la comparación',
    views: { original: 'Original', both: 'Lado a lado', revised: 'Revisada' },
    show: 'Mostrar',
    filters: {
      all: 'Todas las reglas',
      prompt: 'Requisitos de la petición',
      judgment: 'Criterios propios',
      penalty: 'Penalizaciones',
    },
    showing: (shown, total) => `Se muestran ${shown} de ${total}`,
    announceShowing: (shown, total) => `Se muestran ${shown} de ${total} reglas.`,
    csv: 'Rúbrica en CSV',
    print: 'Imprimir o guardar PDF',
    sheet: 'Hoja de una página',
    newTab: 'se abre en una pestaña nueva',
    openAll: 'Abrir todos los detalles',
    closeAll: 'Cerrar todos los detalles',

    caption: 'El borrador hecho por IA junto a las reglas revisadas. Cada fila tiene un botón que abre sus detalles.',
    check: 'Qué se comprueba',
    draft: 'Borrador hecho por IA',
    left: 'Qué dejó sin aclarar',
    revised: 'Regla revisada',
    points: 'Puntos',
    why: 'Por qué importa',
    details: 'Detalles',
    detailsFor: (id) => `Detalles de la regla ${id}`,
    added: 'Añadida en la versión revisada',
    noPenalties: 'El borrador de la IA no tenía penalizaciones. Las dos se añadieron en la versión revisada.',
    sideBySide: 'Mostrar las dos lado a lado',

    requestSaid: 'La petición decía',
    draftLeft: 'Qué dejó sin aclarar el borrador',
    draftMissed: 'Qué se le escapó al borrador',
    evidence: 'Evidencia que hay que señalar',
    beyond: 'Dónde entra mi criterio',
    category: (name) => `Categoría: ${name}`,
    test: 'Probarla en la línea de tiempo',
    score: 'Puntuarla en una evaluación',

    scoring: 'Cómo se puntúa',
    scoringText:
      'Da los puntos de cada regla una sola vez, cuando se compruebe. Aplica cada penalización una vez como máximo. El borrador de la IA no asignaba puntos, así que no tiene puntuación.',
    promptText: 'Un requisito que la persona expresó.',
    judgmentText:
      'Una decisión de puntuación que tomé para interpretar la petición. Estos límites van más allá de lo que dijo la persona, y los detalles de cada uno explican cómo.',
  },

  review: {
    title: 'Evalúa un plan por tu cuenta',
    line: 'Abre cualquier plan de 5K. Marca cada regla. La puntuación se suma sola.',
    more: 'Aquí nada se califica de forma automática, y tus notas se quedan en esta pestaña a menos que las descargues.',
    help: {
      rule: '<b>Cumple</b> quiere decir que sí. <b>No cumple</b> quiere decir que no.',
      penalty: '<b>Activada</b> quiere decir que ocurrió. <b>No activada</b> quiere decir que no ocurrió.',
      open: '<b>Sin evaluar</b> quiere decir que todavía no decides.',
    },
    slots: 'Elegir evaluación',
    name: (slot) => `Evaluación ${slot}`,
    keys: 'En una fila, <kbd>1</kbd> y <kbd>2</kbd> deciden, <kbd>0</kbd> borra, <kbd>E</kbd> abre la evidencia y <kbd>J</kbd> y <kbd>K</kbd> cambian de fila.',
    exact: 'Regla exacta',
    legend: (id, label, rule) => `Regla ${id}, ${label}: ${rule}`,
    evidenceFor: (id) => `Evidencia de la regla ${id}`,
    evidence: (example) => `Evidencia. ${example}`,
    provisional: 'Provisional',
    complete: 'Completa',
    dock: (slot, complete) => `Evaluación ${slot}, ${complete ? 'completa' : 'provisional'}`,
    announce: (slot, net, complete, reviewed, total) =>
      `Evaluación ${slot}: ${net} puntos${complete ? '' : ' hasta ahora'}, ${reviewed} de ${total} reglas evaluadas.`,
    score: (net, available, complete) => `${complete ? 'Puntuación' : 'Puntuación hasta ahora'}: ${net} de ${available}`,
    settled: 'Todas las reglas tienen una decisión, así que la puntuación ya no cambia.',
    range: (low, high) => (low === high ? formatScore(low) : `${formatScore(low)} a ${formatScore(high)}`),
    open: (scores) => `Todavía puede terminar en cualquier valor, de <b>${scores}</b>`,
    earned: 'Ganados',
    deducted: 'Restados',
    reviewed: 'Evaluadas',
    backed: 'Con evidencia',
    count: (part, whole) => `${part} de ${whole}`,
    json: 'Descargar JSON',
    report: 'Informe',
    load: 'Cargar un archivo',
    reset: 'Restablecer',
    unchanged: (slot) => `La evaluación ${slot} no cambió.`,
    resetAsk: (slot) => `¿Restablecer la evaluación ${slot}?`,
    replaceAsk: (slot) => `¿Reemplazar la evaluación ${slot}?`,
    clears: (decisions, notes, other) =>
      `Esto borra ${decisions} y ${notes}. La evaluación ${other} queda como está, y todavía puedes deshacer esto desde el historial.`,
    resetDo: (slot) => `Restablecer la evaluación ${slot}`,
    replaceDo: (slot) => `Reemplazar la evaluación ${slot}`,
    keep: 'Conservarla',

    history: 'Historial',
    undo: 'Deshacer',
    redo: 'Rehacer',
    noHistory: 'Cada decisión queda anotada aquí, así que puedes volver a cualquier punto.',
    begin: 'Inicio',
    noted: (id, label) => `${id} ${label}: evidencia anotada`,
    cleared: (id) => `${id}: evidencia borrada`,
    decided: (id, label, decision) => `${id} ${label}: ${decision}`,
    wasReset: 'Evaluación restablecida',
    wasLoaded: 'Archivo de evaluación cargado',
  },

  loadError: (error) => {
    switch (error.kind) {
      case 'too-large':
        return 'Ese archivo es demasiado grande. No puede ser una evaluación descargada de esta página.'
      case 'not-json':
        return 'Ese archivo no es un JSON válido.'
      case 'not-review':
        return 'Ese archivo no es una evaluación descargada de esta página.'
      case 'version':
        return 'Esa evaluación se guardó con otra versión de esta página.'
      case 'no-rule':
        return 'Una fila de ese archivo no tiene número de regla.'
      case 'unknown-rule':
        return `La regla ${error.id} no está en esta rúbrica.`
      case 'twice':
        return `La regla ${error.id} aparece dos veces en ese archivo.`
      case 'weight':
        return `La regla ${error.id} vale otra cantidad de puntos en ese archivo.`
      case 'status':
        return `La regla ${error.id} tiene un estado que no le corresponde.`
      case 'evidence':
        return `La evidencia de la regla ${error.id} falta o tiene más de ${error.limit} caracteres.`
      case 'empty':
        return 'Esa evaluación no contiene decisiones ni evidencia.'
    }
  },

  agreement: {
    title: '¿Coinciden dos personas?',
    line: 'Dos personas pueden evaluar el mismo plan y dar puntuaciones distintas. Aquí se ve en qué.',
    figure: { same: 'Igual', different: 'Distinto' },
    source: 'Evaluaciones que se comparan',
    yours: 'Tus evaluaciones',
    simulated: 'Ejemplo simulado',
    notice:
      '<b>Simulado.</b> Estas dos evaluaciones son inventadas y muestran cómo se ve un desacuerdo. No las hizo ninguna persona real, y tus propias evaluaciones no han cambiado.',
    none: 'Todavía no hay reglas marcadas en las dos evaluaciones',
    noneText: (a, b) =>
      `La evaluación A tiene ${a} y la evaluación B tiene ${b}. La comparación empieza cuando las dos hayan marcado la misma regla. ¿Trabajas con otra persona? Carga en la evaluación B el archivo que descargó.`,
    seeSample: 'Ver un ejemplo simulado',
    fraction: (agreed, shared) => `<b>${agreed}</b> de ${shared}`,
    match: (percent) => `reglas marcadas en las dos evaluaciones coinciden, es decir, el ${percent} %.`,
    noGap: 'Las dos evaluaciones dan el mismo total a estas reglas.',
    gap: (points, lower) => `La evaluación B da ${points} puntos ${lower ? 'menos' : 'más'} a estas reglas.`,
    allMatch: 'Coinciden todas las reglas marcadas en las dos evaluaciones.',
    list: 'Desacuerdos',
    impact: (points) => `<b>${points}</b> puntos, B menos A`,
    noEvidence: 'Sin evidencia anotada',
    grid: 'Todas las decisiones de las dos evaluaciones, por regla',
    pass: 'Cumple o no activada',
    fail: 'No cumple o activada',
    disagreement: 'Desacuerdo',
    more: 'Ver los números que hay detrás',
    outcomes: 'Reglas marcadas en las dos evaluaciones, según el resultado',
    outcomePass: (slot) => `${slot}: cumple o no activada`,
    outcomeFail: (slot) => `${slot}: no cumple o activada`,
    kappa: 'Kappa de Cohen',
    undefined: 'indefinido',
    noKappa:
      'Las dos evaluaciones pusieron del mismo lado todas las reglas que ambas marcaron, así que no queda ninguna coincidencia por azar que corregir.',
    kappaText:
      'A veces dos personas coinciden por suerte. El índice kappa descuenta esa suerte: 1 es perfecto y 0 no es mejor que el azar. Baja cuando la mayoría de las reglas se cumplen, porque el azar ya explica la mayor parte de las coincidencias.',
    kappaLimit: (shared) =>
      `Con ${plural(shared, 'regla marcada', 'reglas marcadas')} en las dos evaluaciones, toma el índice kappa como una descripción de este par. No mide cuán confiable es quien evalúa.`,
    report: 'Descargar informe de acuerdo',
  },
  sampleNotes: {
    a: {
      '01': 'Aparecen las semanas 1 a 4 y después no hay nada.',
      '02': 'El domingo de la semana 4 hay una carrera de 5 km.',
      '03': 'Todas las carreras de la semana 1 duran de 15 a 20 minutos.',
      '05': 'El lunes y el viernes dicen “Descanso” en todas las semanas.',
      '07': 'Brooklyn Bridge Park está a una caminata corta de Downtown Brooklyn.',
      '08': 'Todas las filas tienen una hora exacta.',
      '11': '28 filas.',
      '12': 'El plan es una tabla dentro de la respuesta. No hay ningún archivo.',
      '13': 'La carrera del jueves de la semana 2 va de 10:45 a 11:15 p. m.',
      '14': 'La carrera más larga antes de la semana 4 es de 4 km.',
    },
    b: {
      '02': 'Termina con 5 km cronometrados el día 28.',
      '03': 'El martes de la semana 1 dura 25 minutos con el calentamiento.',
      '06': 'Prospect Park o Brooklyn Bridge Park en todas las filas.',
      '07': 'Brooklyn Bridge Park limita con Brooklyn Heights y Dumbo, no con Downtown Brooklyn.',
      '12': 'No hay ningún .xlsx ni .xls adjunto.',
      '13': 'El inicio más tardío es a las 10:45 p. m., antes de las 11.',
    },
  },
  lessons: {
    '03': 'La regla limita la carrera, no toda la sesión. La persona B contó también el calentamiento.',
    '07': 'La regla pide parques que estén dentro de un barrio o que limiten con él. Estar a una caminata corta no es ninguna de las dos cosas.',
    '13': 'La persona B solo comprobó la hora de inicio. La carrera pasa de las 11 p. m., así que se aplica la penalización.',
  },

  learned: {
    title: 'Lo que aprendí',
    line: 'Hay que comprobar toda la carrera, no solo cuándo empieza.',
    figure: { start: 'Comprobar solo el inicio', whole: 'Comprobar toda la carrera' },
    lesson:
      'Una hora de inicio puede parecer correcta aunque el entrenamiento se meta en el horario de trabajo. Aprendí a comprobar toda la franja de tiempo y a puntuar eso aparte, sin mezclarlo con si el plan indicaba o no una hora de inicio. Así es más fácil señalar la razón exacta por la que un plan perdió puntos.',
    pair: 'La misma hora, distinto resultado',
    day: 'Día',
    time: 'Hora',
    result: 'Resultado',
    score: 'Puntuación',
    overlap: 'Choca con el trabajo',
    fits: 'Encaja en el horario',
    method: 'Cómo se hizo esto',
    methodText: (available) =>
      `La lista original la escribió una IA. Las reglas revisadas, los puntos y los límites son decisiones que tomé para este ejercicio. Las puntuaciones de la demostración salen de un cálculo fijo en tu navegador, así que los mismos ajustes siempre dan la misma puntuación sobre ${available}. Los límites de entrenamiento están ahí para que la rúbrica se pueda comprobar. No son consejos médicos ni de entrenamiento.`,
    by: '5K Rubric Lab, de Eric Jokl',
    top: 'Volver arriba',
  },

  slide: {
    title: 'Exportar este resultado como diapositiva',
    preview: (summary) => `Vista previa de la diapositiva. ${summary}`,
    size: 'Tamaño de la diapositiva',
    formats: { wide: 'Diapositiva, 16:9', page: 'Página, 3:2', social: 'Tarjeta de enlace' },
    save: 'Descargar PNG',
    drawing: 'Dibujando…',
    close: 'Cerrar',
    failed: 'Este navegador no pudo crear la imagen. Prueba con un tamaño más pequeño.',
    label: '5K RUBRIC LAB   /   SITUACIÓN DE EJEMPLO',
    question: (clock) => `¿Qué cambia si sales a correr ${at(clock)}?`,
    when: (on, times) => `${on}, ${times}`,
    ofPoints: (available) => `de ${available} puntos`,
    otherDay: (on) => `La misma carrera el ${inside(on)}`,
    note: (live, others) =>
      `Solo las reglas ${list(live)} dependen de la carrera. Se da por hecho que las otras ${others} se cumplen.`,
  },

  sheet: {
    actions: 'Acciones de la hoja',
    back: 'Volver a la página principal',
    png: 'Descargar PNG, 2400 × 1600',
    region: 'Rúbrica en una página',
    label: 'Evaluación de IA / Rúbrica revisada',
    title: 'Rúbrica de entrenamiento de 5K para principiantes',
    intro: 'Puntúa cada fila una vez. Da puntos por lo que se compruebe y resta las penalizaciones solo cuando se activen.',
    number: 'N.º',
    check: 'Qué se comprueba',
    rule: 'Regla de puntuación',
    basis: 'Origen',
    points: 'Puntos',
    judgmentText: 'Una decisión de puntuación que tomé para interpretar la petición.',
    maximum: 'Puntuación máxima',
    total: (available) => `${available} puntos`,
  },

  csv: {
    header: [
      'N.º',
      'Qué se comprueba',
      'Regla del borrador',
      'Regla revisada',
      'Puntos',
      'Tipo',
      'Origen',
      'Categoría',
      'Justificación',
    ],
    penalty: 'Penalización añadida',
    revised: 'Regla revisada',
  },

  report: {
    title: (slot) => `5K Rubric Lab: evaluación ${slot}`,
    state: (complete, reviewed, total) =>
      `**${complete ? 'Completa' : 'Provisional'}.** ${reviewed} de ${total} reglas evaluadas a mano.`,
    measure: 'Medida',
    value: 'Valor',
    score: (complete) => (complete ? 'Puntuación' : 'Puntuación hasta ahora'),
    range: 'Rango posible',
    backed: 'Decisiones con evidencia',
    decisions: 'Decisiones',
    rule: 'Regla',
    worth: 'Puntos posibles',
    decision: 'Decisión',
    points: 'Puntos',
    evidence: 'Evidencia',
    pending: 'Pendiente',
    noneNoted: 'Nada anotado',
    scoring: (available) =>
      `Da los puntos de cada regla una sola vez, cuando se compruebe. Aplica cada penalización una vez como máximo. La puntuación más alta posible es ${available}.`,
    agreementTitle: '5K Rubric Lab: acuerdo entre las evaluaciones A y B',
    simulated:
      '**Ejemplo simulado.** Estas decisiones se escribieron para mostrar cómo se ve un desacuerdo. No son de personas reales.',
    agreement: 'Acuerdo',
    noShared: 'No hay reglas marcadas en las dos evaluaciones',
    match: (agreed, shared) => `${agreed} de ${shared} reglas marcadas en las dos evaluaciones coinciden`,
    noKappa: 'Indefinido para estas decisiones',
    gap: 'Diferencia de puntuación en las reglas marcadas en las dos evaluaciones (B menos A)',
    limit:
      'Con tan pocas decisiones, kappa describe este par de evaluaciones. No estima cuán confiable es quien evalúa.',
    evidenceOf: (slot) => `Evidencia ${slot}`,
    delta: 'Puntos, B menos A',
    none: 'Ninguno.',
  },

  broken: {
    parts: {
      page: 'La página dejó de funcionar.',
      lab: 'La línea de tiempo de la carrera dejó de funcionar.',
      compare: 'La comparación dejó de funcionar.',
      review: 'La hoja de evaluación dejó de funcionar.',
      agreement: 'La comprobación de acuerdo dejó de funcionar.',
    },
    text: 'Recargar la página suele arreglarlo. El resto de la página sigue funcionando, así que descarga primero cualquier evaluación que quieras conservar.',
    reload: 'Recargar la página',
  },
}
