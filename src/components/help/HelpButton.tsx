import { BookOpen, ChevronLeft, ChevronRight, CircleHelp, X } from 'lucide-react';
import { useContext, useEffect, useId, useRef, useState } from 'react';
import type { Page } from '@/types';
import { TutorialSession } from './tutorialSession';
import './tutorial.css';

type TutorialStep = {
  title: string;
  instruction: string;
  // Try these labels in order when there is no dedicated anchor for the step.
  controls: readonly [string, ...string[]];
};

type TutorialTopic = { title: string; steps: readonly TutorialStep[] };

// Keep the instructions and the labels of the real controls together.
const tutorials = {
  general: {
    title: 'Primeros pasos',
    steps: [
      { title: 'Elige tu modo académico', instruction: 'Pulsa Escolar o Universitario en la barra superior. Luego elige una herramienta en el grupo Académico de la barra lateral. En Escolar, el Horario escolar se abre desde Notas Escolares.', controls: ['Escolar / Universitario', 'Académico', 'Notas Escolares'] },
      { title: 'Abre tu agenda', instruction: 'Entra en Calendario para consultar tu día o semana. Pulsa Crear para registrar un evento o una tarea.', controls: ['Crear', 'Calendario', 'Día · Semana · Mes'] },
      { title: 'Consulta tu progreso', instruction: 'Después de registrar una sesión de estudio en Calendario, abre Progreso en la barra lateral para ver tus minutos de esta semana, tu racha y los logros.', controls: ['Progreso', 'Racha', 'Logros'] },
      { title: 'Encuentra tus datos al volver', instruction: 'Los cambios se guardan en este navegador. Si inicias sesión con Google, también se envían automáticamente a la nube. Revisa el estado junto a Cuenta.', controls: ['Cuenta', 'Solo en este navegador', 'Local y nube al día'] },
      { title: 'Consulta la ayuda de una pantalla', instruction: 'Pulsa el botón de ayuda junto al título de una pantalla para abrir su guía. Usa el selector Tema para ir directamente a otro apartado.', controls: ['? · Ayuda', 'Tema', 'Anterior · Siguiente'] },
    ],
  },
  calendario: {
    title: 'Calendario',
    steps: [
      { title: 'Elige la vista de tu agenda', instruction: 'Abre Hoy / Semana y elige Día, Semana o Mes. Usa las flechas para cambiar de período o pulsa Hoy para volver a la fecha actual.', controls: ['Día · Semana · Mes', 'Hoy', 'Período anterior · siguiente'] },
      { title: 'Crea un evento', instruction: 'Pulsa Crear y elige Evento. Escribe el título, las fechas y el horario. Puedes marcar Todo el día o configurar una repetición. Pulsa Guardar.', controls: ['Crear → Evento', 'Todo el día', 'Repetición', 'Guardar'] },
      { title: 'Registra una tarea', instruction: 'Pulsa Crear, elige Tarea y escribe un título, la fecha límite y la duración estimada en minutos. Pulsa Guardar. Cuando termines, abre Tareas y marca la tarea como completada.', controls: ['Crear → Tarea', 'Fecha límite', 'Duración estimada (min)', 'Guardar'] },
      { title: 'Organiza cuándo estudiar', instruction: 'Abre Prioridades y bloques fijos. Agrega los temas que quieras estudiar primero, guarda el rango de horas disponible y marca tus días libres. Registra compromisos semanales en Bloques fijos para reservar ese tiempo.', controls: ['Prioridades y bloques fijos', 'Guardar preferencias', 'Días libres de estudio', 'Bloques fijos'] },
      { title: 'Exporta tus eventos', instruction: 'Pulsa Exportar .ics para descargar los eventos guardados desde hoy. Puedes cargar el archivo en Importar y exportar de Google Calendar.', controls: ['Exportar .ics', 'Calendario'] },
    ],
  },
  notas_escolares: {
    title: 'Notas escolares',
    steps: [
      { title: 'Selecciona tu curso', instruction: 'Elige Escolar y abre Notas Escolares. Selecciona tu curso o créalo con Agregar curso, indicando un nombre y un año.', controls: ['Agregar curso', 'Curso', 'Nombre del curso', 'Año'] },
      { title: 'Registra tus notas', instruction: 'Elige Primer Semestre o Segundo Semestre. Usa Asignatura para añadir una fila y + Informativa si necesitas otro grupo de columnas. Escribe cada nota en la fila de su asignatura y en la columna de la informativa correspondiente. También puedes pegar un bloque desde Excel.', controls: ['Primer Semestre · Segundo Semestre', 'Asignatura', '+ Informativa'] },
      { title: 'Entiende qué es un área', instruction: 'Un área agrupa asignaturas. Por ejemplo, si Biología y Química están en Ciencias, se juntan todas sus notas del semestre y Ciencias aporta un promedio con peso 1.', controls: ['Área agrupada', 'Ciencias', 'Peso o área'] },
      { title: 'Crea un área o agrega una asignatura', instruction: 'En la fila de la asignatura pulsa Peso o área. En Área agrupada escribe el nombre del área o elige una existente y pulsa Guardar. Repite con el mismo nombre para cada asignatura que quieras agrupar.', controls: ['Peso o área', 'Área agrupada', 'Guardar'] },
      { title: 'Saca una asignatura de un área', instruction: 'Pulsa Cambiar área en su fila y selecciona Quitar del área. La asignatura queda independiente, conserva sus notas y vuelve a usar su peso individual.', controls: ['Cambiar área', 'Quitar del área', 'Peso individual'] },
      { title: 'Lee el promedio y el registrado', instruction: 'En Resumen Anual, cada semestre se redondea a un decimal antes de calcular el anual. Registrado es el valor oficial ingresado o importado del boletín. Si guardas el promedio anual oficial del curso, se usa para el NEM.', controls: ['Resumen Anual', '¿Qué significa «Registrado»?', 'NEM estimado'] },
      { title: 'Elimina una asignatura', instruction: 'En su fila abre Peso o área o Cambiar área, pulsa Eliminar asignatura y confirma. Se borran las notas de esa asignatura en ambos semestres.', controls: ['Peso o área / Cambiar área', 'Eliminar asignatura'] },
    ],
  },
  horario_escolar: {
    title: 'Horario escolar',
    steps: [
      { title: 'Elige el curso y el día', instruction: 'En modo Escolar, abre Notas Escolares en la barra lateral y elige la pestaña Horario escolar. Selecciona el curso y el día cuyos bloques quieras ajustar.', controls: ['Horario escolar', 'Notas Escolares', 'Curso', 'Día'] },
      { title: 'Agrega un bloque', instruction: 'Pulsa Agregar bloque en el día correspondiente. Escribe el nombre, elige el tipo de bloque, indica Inicio y Fin y añade la sala si corresponde. Pulsa Guardar bloque.', controls: ['Agregar bloque', 'Tipo de bloque', 'Inicio · Fin', 'Guardar bloque'] },
      { title: 'Muéstralo en tu agenda', instruction: 'Pulsa Marcar como curso actual para ver sus bloques en Calendario.', controls: ['Marcar como curso actual', 'Calendario'] },
    ],
  },
  paes: {
    title: 'PAES y NEM',
    steps: [
      { title: 'Ingresa tus puntajes', instruction: 'En modo Escolar, abre Simulador PAES. En Simulador de puntajes, ingresa los resultados de las pruebas en la escala de 100 a 1.000. Revisa el NEM y el ranking que se usan en la proyección.', controls: ['Simulador de puntajes', 'NEM', 'Ranking'] },
      { title: 'Compara con admisiones anteriores', instruction: 'En Cortes de admisión, escribe el nombre de la carrera y elige la universidad y el año. Compara tu ponderado, calculado con los pesos de esa carrera, con el corte del año elegido.', controls: ['Cortes de admisión', 'Carrera', 'Universidad', 'Año de comparación'] },
      { title: 'Guarda un ensayo', instruction: 'En Mis Ensayos PAES, pulsa Nuevo ensayo. Completa el nombre, la fecha y los resultados de las pruebas que rendiste. Pulsa Guardar ensayo y revisa en Ensayos incluidos cuáles se usan en el resumen y las gráficas.', controls: ['Nuevo ensayo', 'Resultados por prueba', 'Guardar ensayo', 'Ensayos incluidos'] },
    ],
  },
  notas_universitarias: {
    title: 'Notas universitarias',
    steps: [
      {
        title: 'Selecciona el semestre y el ramo',
        instruction: 'Elige Universitario arriba y abre Notas Universitarias en la barra lateral. Selecciona el semestre y busca la tabla del ramo. Si falta, pulsa Agregar ramo, completa Ramo, Sigla y Créditos, y confirma con Agregar.',
        controls: ['Notas Universitarias', 'Semestre', 'Agregar ramo', 'Agregar'],
      },
      {
        title: 'Añade una evaluación',
        instruction: 'Pulsa + Evaluación debajo de la tabla del ramo. Edita la fila, escribe el nombre y en Peso % indica cuánto aporta al ramo. Por ejemplo, escribe 30 si Laboratorio vale 30 % del ramo. Si ya tienes la nota de Laboratorio, escríbela en Nota. Puedes dejarla vacía si está pendiente o la calcularás en Detalle.',
        controls: ['+ Evaluación', 'Evaluación', 'Peso %', 'Nota'],
      },
      {
        title: 'Agrega las notas de una evaluación',
        instruction: 'Pulsa Detalle en la fila de Laboratorio para abrir sus actividades debajo de la tabla. Usa Agregar nota de detalle por cada informe o control. Cambia el nombre de cada actividad y escribe su nota en la tabla del detalle. Si dos informes de 6,0 y 7,0 valen lo mismo, elige Promedio simple y su grupo dará 6,5.',
        controls: ['Detalle', 'Agregar nota de detalle', 'Promedio simple', 'Nota del grupo'],
      },
      {
        title: 'Elige cómo calcular cada grupo',
        instruction: 'Si las actividades valen porcentajes distintos, cambia Cálculo a Promedio ponderado y reparte el 100 % entre ellas, por ejemplo, 40 % y 60 %. Si tu evaluación acumula puntos, elige Puntos acumulados, fija los Puntos para un 7,00 y escribe los puntos obtenidos en cada actividad.',
        controls: ['Cálculo', 'Promedio ponderado', 'Peso %', 'Puntos acumulados', 'Puntos para un 7,00'],
      },
      {
        title: 'Combina varios grupos en una evaluación',
        instruction: 'Pulsa + Grupo de detalle para separar, por ejemplo, Informes y Controles. Escribe el nombre y el Peso del grupo % de cada uno, y agrega sus actividades. Los grupos deben sumar 100 % de Laboratorio. Con Informes en 6,5 al 70 % y Controles en 5,5 al 30 %, Laboratorio queda en 6,2. Su peso en el ramo sigue siendo el 30 % de la fila principal.',
        controls: ['+ Grupo de detalle', 'Grupo', 'Peso del grupo %', 'Resultado'],
      },
      {
        title: 'Usa el resultado como nota',
        instruction: 'Marca Usar el resultado como nota para que el cálculo del detalle llene la celda Nota de la evaluación. Para corregirla, edita las actividades o los pesos del detalle. Si Detalle muestra una fórmula que usa otras filas, edita las notas en las filas que allí se indican.',
        controls: ['Usar el resultado como nota', 'Resultado', 'Nota', 'Detalle'],
      },
      {
        title: 'Comprueba la nota final del ramo',
        instruction: 'La Tendencia actual usa las notas disponibles. La Nota final aparece cuando los pesos de la tabla principal suman 100 % y cada evaluación con peso tiene una nota definitiva. Si el ramo está vinculado a la malla, puedes llevar la nota final con Sincronizar nota. El resumen superior muestra el promedio semestral, los créditos y el PGA estimado.',
        controls: ['Nota final', 'Tendencia actual', 'Ponderaciones', 'Sincronizar nota', 'PGA estimado'],
      },
    ],
  },
  malla: {
    title: 'Malla curricular',
    steps: [
      { title: 'Revisa el avance', instruction: 'En modo Universitario, abre Malla Curricular. Usa Vista Tabla para buscar por sigla o curso y editar su estado, nota o semestre.', controls: ['Vista Tabla', 'Buscar sigla o curso', 'Estado · Nota · Semestre'] },
      { title: 'Importa varios ramos', instruction: 'Pulsa Importar malla. Puedes pegar un ramo por línea siguiendo los encabezados del formulario, o subir un PDF, CSV, TXT o JSON. Revisa que las siglas, los semestres y los créditos estén bien en la vista previa antes de confirmar con Importar malla.', controls: ['Importar malla', 'Texto de la malla', 'Subir PDF, CSV, TXT o JSON', 'Vista previa'] },
      { title: 'Mueve un ramo de semestre', instruction: 'En Vista Semestres, busca la tarjeta del ramo. Pulsa Mover y elige el período de destino, o mantén presionada la tarjeta y arrástrala al otro semestre. Para editar una tarjeta, pulsa sobre ella.', controls: ['Vista Semestres', 'Mover'] },
      { title: 'Consulta la malla oficial', instruction: 'Abre Imagen de Referencia. Pulsa Subir imagen para adjuntar una captura o pega el enlace de la imagen y pulsa Guardar URL. Puedes actualizar tus ramos en la Tabla rápida de la misma vista.', controls: ['Imagen de Referencia', 'Subir imagen', 'Guardar URL', 'Tabla rápida'] },
    ],
  },
  horarios: {
    title: 'Generador de horarios',
    steps: [
      { title: 'Busca el ramo y elige secciones', instruction: 'En modo Universitario, abre Horarios. En Oferta de BuscaCursos UC, selecciona el semestre y busca por sigla. Pulsa Agregar junto a un NRC para incluir esa sección o Agregar curso completo para cargar todo el ramo.', controls: ['Oferta de BuscaCursos UC', 'Semestre', 'Agregar', 'Agregar curso completo'] },
      { title: 'Carga una sección a mano', instruction: 'En Ramos y secciones, agrega el ramo por sigla y pulsa Agregar sección. Escribe su NRC y los módulos UC. Añade una fila con Agregar actividad por cada tipo de bloque obligatorio, como cátedra o laboratorio. Termina con Guardar sección.', controls: ['Agregar sección', 'NRC', 'Módulos UC', 'Agregar actividad', 'Guardar sección'] },
      { title: 'Recorre las combinaciones', instruction: 'Usa las flechas de Horario semanal para comparar combinaciones de secciones. Si necesitas, filtra por campus o marca Días libres y Evitar módulos. Si no hay opciones, revisa que todos los ramos tengan secciones y prueba aflojar alguna restricción.', controls: ['Horario semanal', 'Restricciones', 'Opción anterior · siguiente'] },
      { title: 'Envía el horario a tu agenda', instruction: 'Con la combinación elegida visible, completa Desde y Hasta y pulsa Enviar al Calendario. Los bloques se repiten cada semana en ese rango. Si vuelves a enviarlos, se actualizan las clases que este generador había enviado dentro de esas fechas.', controls: ['Enviar al Calendario', 'Desde', 'Hasta'] },
    ],
  },
  progreso: {
    title: 'Progreso de estudio',
    steps: [
      { title: 'Inicia el temporizador', instruction: 'En Calendario, pulsa Estudiar ahora. Elige un tema en ¿Qué vas a estudiar? y pulsa Iniciar estudio. Si cierras el modal, puedes recuperarlo con Ver temporizador.', controls: ['Estudiar ahora', '¿Qué vas a estudiar?', 'Iniciar estudio', 'Ver temporizador'] },
      { title: 'Registra tu sesión', instruction: 'Al terminar el bloque, abre Confirmar sesión si cerraste el temporizador. Cuando aparezca ¿Estudiaste?, pulsa Sí, registrar para sumar los minutos o No, omitir para descartar esa sesión.', controls: ['Sí, registrar', 'Confirmar sesión', 'No, omitir'] },
      { title: 'Revisa tu progreso', instruction: 'Abre Progreso en la barra lateral. Estudiado esta semana muestra el tiempo que registraste. Cumplimiento compara tus minutos registrados con los que habías planificado hasta hoy. Más abajo puedes ver los requisitos de cada logro.', controls: ['Progreso', 'Estudiado esta semana', 'Cumplimiento', 'Logros desbloqueables'] },
    ],
  },
  amigos: {
    title: 'Amigos',
    steps: [
      { title: 'Encuentra tu código', instruction: 'Con tu sesión de Google iniciada, abre Amigos y pulsa Copiar código para compartirlo con alguien que conozcas.', controls: ['Copiar código', 'Tu código de amigo'] },
      { title: 'Envía o responde una solicitud', instruction: 'Pega el código de la otra persona en Código de amigo y pulsa Enviar solicitud. Si alguien te agrega, abre Solicitudes recibidas y pulsa Aceptar o Rechazar.', controls: ['Código de amigo', 'Enviar solicitud', 'Solicitudes recibidas', 'Aceptar · Rechazar'] },
      { title: 'Elige quién ve tu progreso', instruction: 'Abre Privacidad del progreso y elige Privado, Solo amigos o Amigos y seguidores. El Ranking semanal muestra la racha y el tiempo de estudio de las personas que comparten su progreso contigo.', controls: ['Privacidad del progreso', 'Privado · Solo amigos · Amigos y seguidores', 'Ranking semanal'] },
    ],
  },
  ajustes: {
    title: 'Ajustes',
    steps: [
      { title: 'Personaliza la apariencia', instruction: 'En Ajustes, busca Apariencia. En Tema elige Claro u Oscuro. En Paleta de color, elige una paleta o selecciona Personalizado para escoger un color de acento.', controls: ['Apariencia', 'Claro · Oscuro', 'Paleta de color', 'Personalizado'] },
      { title: 'Consulta el estado de tu cuenta', instruction: 'Pulsa Cuenta para abrir Ajustes. En Guardado y sincronización puedes ver si tus datos ya están en la nube y revisar la hora de la última sincronización.', controls: ['Cuenta', 'Guardado y sincronización', 'Local y nube al día'] },
    ],
  },
  datos: {
    title: 'Tus datos',
    steps: [
      { title: 'El guardado es automático', instruction: 'Al editar eventos, notas o ajustes, la app guarda los cambios en este navegador. Vuelve con el mismo navegador y perfil para encontrarlos.', controls: ['Solo en este navegador'] },
      { title: 'Comprueba dónde está tu copia', instruction: '«Solo en este navegador» indica que tus cambios están guardados aquí. Con Google y la sincronización activa, «Local y nube al día» confirma que tu cuenta tiene la misma copia.', controls: ['Local y nube al día'] },
      { title: 'Descarga un respaldo', instruction: 'En Ajustes, abre Mis datos y pulsa Descargar respaldo completo (.json). Guarda el archivo en un lugar seguro.', controls: ['Descargar respaldo completo (.json)', 'Mis datos'] },
      { title: 'Restaura un respaldo', instruction: 'En Mis datos, pulsa Restaurar desde archivo y elige tu JSON. Revisa la vista previa antes de confirmar. Restaurar reemplaza los datos de este navegador y, si sincronizas, puede actualizar también tu copia en la nube.', controls: ['Restaurar desde archivo', 'Mis datos'] },
      { title: 'Importa o exporta una sección', instruction: 'Mis datos reúne la importación y exportación de malla, notas y horarios. En Calendario, usa Exportar .ics para descargar tus eventos. Para recuperar todo el espacio, usa el respaldo completo.', controls: ['Importar malla', 'Mis datos'] },
    ],
  },
} as const satisfies Record<string, TutorialTopic>;

export type HelpSectionId = keyof typeof tutorials;
const topics = Object.keys(tutorials) as HelpSectionId[];

const topicPages: Partial<Record<HelpSectionId, Page>> = {
  calendario: 'calendar', notas_escolares: 'school-grades', horario_escolar: 'school-schedule',
  paes: 'paes', notas_universitarias: 'university-grades', malla: 'curriculum',
  horarios: 'schedule', progreso: 'progress', amigos: 'friends', ajustes: 'settings', datos: 'settings',
};

const pageLabels: Record<Page, string> = {
  calendar: 'Calendario', 'school-grades': 'Notas Escolares', 'school-schedule': 'Horario escolar',
  paes: 'Simulador PAES', 'university-grades': 'Notas Universitarias', curriculum: 'Malla Curricular',
  schedule: 'Horarios', progress: 'Progreso', friends: 'Amigos', settings: 'Ajustes',
};

const sharedAnchors = {
  mode: '.app-topbar .academic-switch',
  create: '[data-tutorial="calendar-create"]',
  status: '.app-topbar .sync-status-badge',
  help: '.view-title button[aria-haspopup="dialog"]',
};

function stepLocation(topic: HelpSectionId, step: number) {
  if (topic === 'general') {
    return [
      { selector: sharedAnchors.mode }, { page: 'calendar', selector: sharedAnchors.create },
      { page: 'progress' }, { selector: sharedAnchors.status }, { selector: sharedAnchors.help },
    ][step] as { page?: Page; selector?: string };
  }
  if (topic === 'calendario' && step === 0) return { page: 'calendar' as const, selector: '.view-switcher' };
  if (topic === 'calendario' && (step === 1 || step === 2)) return { page: 'calendar' as const, selector: sharedAnchors.create };
  if (topic === 'datos') {
    if (step < 2) return { selector: sharedAnchors.status };
    return { page: 'settings' as const, selector: step === 2 ? '[data-tutorial="backup-download"]'
      : step === 3 ? '[data-tutorial="backup-restore"]' : undefined };
  }
  return { page: topic === 'progreso' && step < 2 ? 'calendar' as const : topicPages[topic] };
}

function tutorialLabel(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim().replace(/^\+\s*/, '').toLowerCase();
}

function isVisible(element: HTMLElement) {
  if (element.closest('.interactive-tutorial, [hidden], [aria-hidden="true"]')) return false;
  const bounds = element.getBoundingClientRect();
  return bounds.width > 0 && bounds.height > 0 && getComputedStyle(element).visibility === 'visible';
}

function findControl(selector: string | undefined, labels: readonly string[]) {
  const scope = document.querySelector('.app-shell') ?? document;
  if (selector) {
    const anchor = Array.from(scope.querySelectorAll<HTMLElement>(selector)).find(isVisible);
    if (anchor) return anchor;
  }
  const controls = Array.from(scope.querySelectorAll<HTMLElement>('button, a, label, summary, h1, h2, h3, h4, [data-tutorial]'));
  for (const label of labels.flatMap((item) => item.split(/\s+(?:·|\/)\s+/))) {
    const expected = tutorialLabel(label);
    const match = controls.find((element) =>
      [element.getAttribute('aria-label'), element.textContent, element.title].some((name) =>
        name && tutorialLabel(name) === expected) && isVisible(element));
    if (match) return match;
  }
}

export function TutorialProvider({ children, page, onNavigate }: {
  children: React.ReactNode;
  page: Page;
  onNavigate: (page: Page) => void;
}) {
  const [session, setSession] = useState<{ topic: HelpSectionId; opening: number } | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);

  return <TutorialSession.Provider value={{ topic: session?.topic ?? null, open: (next, button) => {
    trigger.current = button;
    setSession((current) => ({ topic: next, opening: (current?.opening ?? 0) + 1 }));
  } }}>
    {children}
    {session && <Tutorial key={session.opening} initialTopic={session.topic} page={page} onNavigate={onNavigate} onClose={() => {
      setSession(null);
      trigger.current?.focus({ preventScroll: true });
    }} />}
  </TutorialSession.Provider>;
}

export function HelpButton({ sectionId }: { sectionId: HelpSectionId }) {
  const session = useContext(TutorialSession);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const label = 'Ayuda: ' + tutorials[sectionId].title;
  return <>
    <button ref={trigger} type="button" className="icon-button" aria-label={label} aria-haspopup="dialog"
      aria-expanded={session ? session.topic === sectionId : open} title={label}
      onClick={(event) => session ? session.open(sectionId, event.currentTarget) : setOpen(true)}>
      <CircleHelp size={19} aria-hidden="true" />
    </button>
    {!session && open && <Tutorial key={sectionId} initialTopic={sectionId} onClose={() => {
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    }} />}
  </>;
}

type Spotlight = { left: number; top: number; width: number; height: number; nearBottom: boolean; nearRight: boolean };

function useSpotlight(page: Page | undefined, destination: Page | undefined, selector: string | undefined, controls: readonly string[]) {
  const [spotlight, setSpotlight] = useState<Spotlight | null>(null);
  useEffect(() => {
    let frame = 0;
    let previousElement: HTMLElement | undefined;
    function update() {
      frame = 0;
      const target = (!destination || !page || page === destination) && !document.querySelector('dialog[open]')
        ? findControl(selector, controls) : undefined;
      if (!target) {
        setSpotlight(null);
        previousElement = undefined;
        return;
      }
      const bounds = target.getBoundingClientRect();
      const headerBottom = target.closest('.app-topbar') ? 0
        : document.querySelector('.app-topbar')?.getBoundingClientRect().bottom ?? 0;
      if (target !== previousElement && (bounds.top < headerBottom || bounds.bottom > window.innerHeight)) {
        target.scrollIntoView({ block: 'center', inline: 'nearest' });
      }
      previousElement = target;
      const rect = target.getBoundingClientRect();
      const left = Math.max(3, rect.left - 4);
      const top = Math.max(3, headerBottom, rect.top - 4);
      const right = Math.min(window.innerWidth - 3, rect.right + 4);
      const bottom = Math.min(window.innerHeight - 3, rect.bottom + 4);
      if (right <= left || bottom <= top) {
        setSpotlight(null);
        return;
      }
      const next = { left, top, width: right - left, height: bottom - top,
        nearBottom: (top + bottom) / 2 > window.innerHeight / 2, nearRight: (left + right) / 2 > window.innerWidth / 2 };
      setSpotlight((current) => current && Object.keys(next).every((key) =>
        next[key as keyof Spotlight] === current[key as keyof Spotlight]) ? current : next);
    }
    function schedule() { if (!frame) frame = window.requestAnimationFrame(update); }
    const observer = new MutationObserver(schedule);
    observer.observe(document.querySelector('.app-shell') ?? document.body, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'open', 'hidden', 'aria-expanded'],
    });
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    update();
    return () => {
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [page, destination, selector, controls]);
  return spotlight;
}

function Tutorial({ initialTopic, page, onNavigate, onClose }: {
  initialTopic: HelpSectionId;
  page?: Page;
  onNavigate?: (page: Page) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const [position, setPosition] = useState({ topic: initialTopic, step: 0 });
  const { topic, step } = position;
  const content: TutorialTopic = tutorials[topic];
  const current = content.steps[step];
  const lastStep = step === content.steps.length - 1;
  const { page: destination, selector } = stepLocation(topic, step);
  const spotlight = useSpotlight(page, destination, selector, current.controls);

  useEffect(() => { panel.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current?.click();
      }
    };
    window.addEventListener('keydown', handleEscape, true);
    return () => window.removeEventListener('keydown', handleEscape, true);
  }, []);

  function goTo(next: number) {
    setPosition({ topic, step: Math.min(Math.max(next, 0), content.steps.length - 1) });
  }

  return <>
    {spotlight && <div className="tutorial-spotlight" aria-hidden="true" style={{
      left: spotlight.left, top: spotlight.top, width: spotlight.width, height: spotlight.height,
    }} />}
    <aside ref={panel} className="interactive-tutorial" role="dialog" aria-labelledby={titleId} tabIndex={-1}
      data-top={spotlight?.nearBottom || undefined} data-left={spotlight?.nearRight || undefined}>
      <header className="tutorial-header">
        <div><BookOpen size={17} aria-hidden="true" /><h2 id={titleId}>Tutorial interactivo</h2></div>
        <button ref={closeRef} type="button" className="icon-button" aria-label="Cerrar tutorial" onClick={onClose}><X size={18} aria-hidden="true" /></button>
      </header>
      <div className="tutorial-body">
        <label className="tutorial-topic">Tema<select value={topic} onChange={(event) => setPosition({ topic: event.target.value as HelpSectionId, step: 0 })}>
          {topics.map((id) => <option key={id} value={id}>{tutorials[id].title}</option>)}
        </select></label>
        <section className="tutorial-step" aria-label="Paso actual" aria-live="polite" aria-atomic="true">
          <p className="tutorial-step-count">Paso {step + 1} de {content.steps.length}</p>
          <h3>{current.title}</h3>
          <p>{current.instruction}</p>
        </section>
        {destination && page !== destination && onNavigate && <button type="button" className="ghost-button"
          onClick={() => onNavigate(destination)}>Ir a {pageLabels[destination]}</button>}
        {spotlight && <p className="tutorial-spotlight-caption"><span aria-hidden="true" /> El control está resaltado en la pantalla.</p>}
      </div>
      <footer className="tutorial-footer">
        <nav className="tutorial-steps" aria-label="Pasos de la guía">
          {content.steps.map(({ title }, index) => <button key={title} type="button" aria-label={title}
            aria-current={index === step ? 'step' : undefined} title={title} onClick={() => goTo(index)}>{index + 1}</button>)}
        </nav>
        <div className="tutorial-actions">
          <button type="button" className="ghost-button" disabled={step === 0} onClick={() => goTo(step - 1)}>
            <ChevronLeft size={15} aria-hidden="true" /> Anterior
          </button>
          <button type="button" className="primary-button" onClick={lastStep ? onClose : () => goTo(step + 1)}>
            {lastStep ? 'Finalizar' : 'Siguiente'}{!lastStep && <ChevronRight size={15} aria-hidden="true" />}
          </button>
        </div>
      </footer>
    </aside>
  </>;
}
