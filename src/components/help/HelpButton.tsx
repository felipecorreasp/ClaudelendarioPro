import { BookOpen, ChevronLeft, ChevronRight, CircleHelp, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

type TutorialStep = {
  title: string;
  instruction: string;
  // The first label is the control to find. A real capture can replace the illustration.
  controls: readonly [string, ...string[]];
  screenshot?: { src: string; alt: string };
};

type TutorialTopic = { title: string; steps: readonly TutorialStep[] };

// Update the instructions and their illustrations together here.
const tutorials = {
  general: {
    title: 'Primeros pasos',
    steps: [
      { title: 'Elige tu modo académico', instruction: 'Pulsa Escolar o Universitario en la barra superior. Luego elige una herramienta en el grupo Académico de la barra lateral. En Escolar, el Horario escolar se abre desde Notas Escolares.', controls: ['Escolar / Universitario', 'Académico', 'Notas Escolares'] },
      { title: 'Abre tu agenda', instruction: 'Entra en Calendario para consultar tu día o semana. Pulsa Crear para registrar un evento o una tarea.', controls: ['Crear', 'Calendario', 'Día · Semana · Mes'] },
      { title: 'Consulta tu progreso', instruction: 'Después de registrar una sesión de estudio en Calendario, abre Progreso en la barra lateral para ver tus minutos de esta semana, tu racha y los logros.', controls: ['Progreso', 'Racha', 'Logros'] },
      { title: 'Encuentra tus datos al volver', instruction: 'En modo local, los cambios se guardan en el perfil de navegador que estás usando. En Cuenta puedes iniciar sesión con Google para habilitar el respaldo si está disponible. Revisa el estado del guardado en la barra superior.', controls: ['Cuenta', 'Solo local', 'Sincronizado en la nube'] },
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
      { title: 'Consulta el estado de tu cuenta', instruction: 'Pulsa Cuenta en la barra superior para ir a Ajustes. En Tu perfil, revisa qué cuenta está conectada o pulsa Iniciar sesión con Google. El indicador junto a Cuenta muestra el estado del respaldo.', controls: ['Cuenta', 'Tu perfil', 'Iniciar sesión con Google', 'Sincronizado en la nube'] },
    ],
  },
} as const satisfies Record<string, TutorialTopic>;

export type HelpSectionId = keyof typeof tutorials;
const topics = Object.keys(tutorials) as HelpSectionId[];

export function HelpButton({ sectionId }: { sectionId: HelpSectionId }) {
  const [open, setOpen] = useState(false);
  const label = 'Ayuda: ' + tutorials[sectionId].title;
  return <>
    <button type="button" className="icon-button" aria-label={label} aria-haspopup="dialog"
      aria-expanded={open} title={label} onClick={() => setOpen(true)}>
      <CircleHelp size={19} aria-hidden="true" />
    </button>
    {open && <Tutorial key={sectionId} initialTopic={sectionId} onClose={() => setOpen(false)} />}
  </>;
}

function Tutorial({ initialTopic, onClose }: { initialTopic: HelpSectionId; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [position, setPosition] = useState({ topic: initialTopic, step: 0 });
  const { topic, step } = position;
  const content: TutorialTopic = tutorials[topic];
  const current = content.steps[step];
  const lastStep = step === content.steps.length - 1;

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function goTo(next: number) {
    setPosition({ topic, step: Math.min(Math.max(next, 0), content.steps.length - 1) });
  }

  function close() {
    dialogRef.current?.close();
    onClose();
  }

  return <dialog ref={dialogRef} className="interactive-tutorial" aria-labelledby={titleId} onCancel={(event) => {
    event.preventDefault();
    close();
  }}>
    <style>{tutorialStyles}</style>
    <header className="tutorial-header">
      <div><BookOpen size={18} aria-hidden="true" /><h2 id={titleId}>Tutorial interactivo</h2></div>
      <button type="button" className="icon-button" aria-label="Cerrar tutorial" onClick={close}><X size={19} aria-hidden="true" /></button>
    </header>
    <div className="tutorial-body">
      <nav className="tutorial-index" aria-label="Pasos de la guía">
        <label>Tema<select value={topic} onChange={(event) => setPosition({ topic: event.target.value as HelpSectionId, step: 0 })}>
          {topics.map((id) => <option key={id} value={id}>{tutorials[id].title}</option>)}
        </select></label>
        <ol>{content.steps.map(({ title }, index) => <li key={title}>
          <button type="button" aria-current={index === step ? 'step' : undefined} onClick={() => goTo(index)}>
            <span aria-hidden="true">{index + 1}</span>{title}
          </button>
        </li>)}</ol>
      </nav>
      <section className="tutorial-step" aria-label="Paso actual">
        <div aria-live="polite" aria-atomic="true">
          <p className="tutorial-step-count">Paso {step + 1} de {content.steps.length}</p>
          <h3>{current.title}</h3>
          <p className="tutorial-instruction">{current.instruction}</p>
        </div>
        <figure className="tutorial-figure">
          {current.screenshot ? <img src={current.screenshot.src} alt={current.screenshot.alt} />
            : <div className="tutorial-preview" role="img" aria-label={`En ${content.title}, busca ${current.controls[0]}.`}>
              <div className="tutorial-preview-title">{content.title}</div>
              <div className="tutorial-preview-controls">{current.controls.map((control, index) => (
                <span key={control} className={index === 0 ? 'tutorial-highlight' : undefined}>{control}</span>
              ))}</div>
            </div>}
          <figcaption>{current.screenshot ? 'Captura de la app' : 'Vista ilustrada del paso'}</figcaption>
        </figure>
      </section>
    </div>
    <footer className="tutorial-footer">
      <progress value={step + 1} max={content.steps.length} aria-label="Avance de la guía" />
      <button type="button" className="ghost-button" disabled={step === 0} onClick={() => goTo(step - 1)}>
        <ChevronLeft size={16} aria-hidden="true" /> Anterior
      </button>
      <button type="button" className="primary-button" onClick={lastStep ? close : () => goTo(step + 1)}>
        {lastStep ? 'Finalizar' : 'Siguiente'}{!lastStep && <ChevronRight size={16} aria-hidden="true" />}
      </button>
    </footer>
  </dialog>;
}

const tutorialStyles = `
.interactive-tutorial {
  width: min(48rem, calc(100% - 1.5rem));
  max-height: calc(100dvh - 1.5rem);
  max-width: none;
  margin: auto;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
  color: var(--text);
  box-shadow: 0 1rem 3rem #0003;
}
.interactive-tutorial[open] { display: flex; flex-direction: column; }
.interactive-tutorial::backdrop { background: #0007; }
.interactive-tutorial :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.tutorial-header, .tutorial-footer {
  display: flex; align-items: center; gap: 0.6rem;
  padding: 0.75rem 1.1rem; background: var(--panel);
}
.tutorial-header { justify-content: space-between; border-bottom: 1px solid var(--line); }
.tutorial-header > div { display: flex; align-items: center; gap: 0.6rem; }
.tutorial-header h2 { margin: 0; font: 700 1.05rem 'Space Grotesk', sans-serif; }
.tutorial-body { display: grid; grid-template-columns: 13rem minmax(0, 1fr); overflow: auto; }
.tutorial-index { min-width: 0; padding: 1rem 0.8rem; border-right: 1px solid var(--line); }
.tutorial-index label { display: grid; gap: 0.3rem; font-size: 0.75rem; font-weight: 600; }
.tutorial-index select {
  width: 100%; min-height: 2.25rem; padding: 0.3rem; border: 1px solid var(--line);
  border-radius: 6px; background: var(--surface); color: var(--text); font: inherit;
}
.tutorial-index ol { list-style: none; display: grid; gap: 0.3rem; margin: 0.8rem 0 0; padding: 0; }
.tutorial-index li button {
  width: 100%; min-height: 2.25rem; display: flex; align-items: center; gap: 0.45rem;
  padding: 0.35rem; text-align: left; border: 1px solid transparent; border-radius: 6px;
  background: transparent; color: var(--text); font-size: 0.75rem;
}
.tutorial-index button span {
  flex: 0 0 1.15rem; display: grid; place-items: center; min-height: 1.15rem;
  border: 1px solid var(--line); border-radius: 50%; font-size: 0.65rem;
}
.tutorial-index button:hover { background: var(--panel); }
.tutorial-index button[aria-current='step'] { background: var(--soft); border-color: var(--line); font-weight: 700; }
.tutorial-step { min-width: 0; padding: clamp(0.95rem, 3vw, 1.5rem); }
.tutorial-step-count { color: var(--muted); margin: 0 0 0.25rem; font-size: 0.75rem; font-weight: 600; }
.tutorial-step h3 { margin: 0; font: 700 clamp(1.2rem, 3vw, 1.55rem)/1.25 'Space Grotesk', sans-serif; }
.tutorial-instruction { margin: 0.55rem 0 0; font-size: 0.9rem; line-height: 1.55; }
.tutorial-figure { margin: 1rem 0 0; }
.tutorial-figure img { display: block; width: 100%; height: auto; border: 1px solid var(--line); border-radius: 8px; }
.tutorial-figure figcaption { padding-top: 0.35rem; color: var(--muted); font-size: 0.7rem; }
.tutorial-preview { border: 1px solid var(--line); border-radius: 9px; overflow: hidden; background: var(--panel); }
.tutorial-preview-title {
  padding: 0.55rem 0.8rem; border-bottom: 1px solid var(--line); background: var(--surface);
  font: 700 0.8rem 'Space Grotesk', sans-serif;
}
.tutorial-preview-controls { display: flex; flex-wrap: wrap; align-content: center; gap: 0.5rem; min-height: 6rem; padding: 0.8rem; }
.tutorial-preview-controls span {
  padding: 0.42rem 0.6rem; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); font-size: 0.75rem;
}
.tutorial-preview-controls .tutorial-highlight {
  border-color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, var(--surface)); font-weight: 700;
}
.tutorial-footer { flex-wrap: wrap; justify-content: flex-end; border-top: 1px solid var(--line); }
.tutorial-footer progress { flex: 1 1 4rem; max-width: 9rem; height: 0.45rem; margin-right: auto; accent-color: var(--accent); }
.tutorial-footer button:disabled { opacity: 0.5; cursor: default; }
@media (max-width: 560px) {
  .tutorial-body { grid-template-columns: minmax(0, 1fr); }
  .tutorial-index { border-right: 0; border-bottom: 1px solid var(--line); }
  .tutorial-index ol { display: flex; overflow-x: auto; padding: 0.15rem; }
  .tutorial-index li { flex: 1 0 7rem; }
  .tutorial-index li button { height: 100%; }
}
`;
