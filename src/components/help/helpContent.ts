export type HelpSectionId =
  | 'general'
  | 'calendario'
  | 'notas_escolares'
  | 'horario_escolar'
  | 'paes'
  | 'notas_universitarias'
  | 'malla'
  | 'horarios'
  | 'progreso'
  | 'amigos'
  | 'ajustes';

interface HelpTutorial {
  title: string;
  steps: readonly string[];
}

export const helpContent: Readonly<Record<HelpSectionId, HelpTutorial>> = {
  general: {
    title: 'Tutorial General',
    steps: [
      'Elige Escolar o Universitario en la barra superior. Académico muestra las vistas de ese modo en la barra lateral.',
      'Abre Calendario y entra en Hoy / Semana para consultar tu agenda. Usa Nuevo evento para registrar una actividad.',
      'Abre Progreso para consultar tu racha, el tiempo estudiado y tus logros. Con Google, Amigos te permite enviar solicitudes y ver el ranking semanal de tus amistades.',
      'Tus eventos, notas, sesiones y ajustes se guardan en este navegador. Vuelve al mismo perfil del navegador para encontrarlos. Si borras los datos del sitio, se perderá el guardado local.',
    ],
  },
  calendario: {
    title: 'Calendario',
    steps: [
      'Abre Hoy / Semana y elige la vista Día, Semana o Mes. Usa las flechas para cambiar de período o pulsa Hoy para volver a la fecha actual.',
      'Pulsa Nuevo evento, indica el título, la fecha y el horario, elige una categoría y pulsa Guardar.',
      'Usa Buscar para encontrar un evento. Selecciónalo para ver sus detalles o editarlo si es un evento propio.',
    ],
  },
  notas_escolares: {
    title: 'Notas escolares',
    steps: [
      'Elige Escolar y abre Notas Escolares en la barra lateral. Selecciona tu curso o créalo con Agregar curso.',
      'Elige el semestre, añade las asignaturas que falten con Asignatura y registra tus notas en la tabla.',
      'Cambia a la vista anual para revisar el promedio del curso. Consulta NEM estimado en el resumen.',
    ],
  },
  horario_escolar: {
    title: 'Horario escolar',
    steps: [
      'Abre Notas Escolares y elige la pestaña Horario escolar.',
      'Selecciona un curso y un día para ajustar sus bloques de clases.',
      'Pulsa Marcar como curso actual para que sus bloques aparezcan en Calendario.',
    ],
  },
  paes: {
    title: 'PAES y NEM',
    steps: [
      'Elige Escolar y abre Simulador PAES en la barra lateral.',
      'En Simulador de puntajes, ingresa tus puntajes y revisa el NEM y el ranking usados para la proyección.',
      'En Cortes de admisión, busca una carrera y elige la universidad y el año para comparar tu ponderado con el corte de referencia.',
      'Si quieres seguir tus resultados, abre Nuevo ensayo en Mis Ensayos PAES e ingresa los datos del ensayo.',
    ],
  },
  notas_universitarias: {
    title: 'Notas universitarias',
    steps: [
      'Elige Universitario, abre Notas Universitarias en la barra lateral y selecciona el semestre.',
      'Busca la ficha del ramo o usa Agregar ramo. Ingresa las notas y ponderaciones de las evaluaciones en su tabla.',
      'Revisa el promedio semestral, los créditos y el PGA estimado en el resumen.',
    ],
  },
  malla: {
    title: 'Malla curricular',
    steps: [
      'Elige Universitario y abre Malla Curricular en la barra lateral.',
      'Usa Vista Tabla para buscar por sigla o nombre y editar el estado, la nota o el semestre. Pulsa Agregar ramo para registrar uno nuevo.',
      'Cambia a Vista Semestres para consultar los ramos por período o a Imagen de Referencia para subir una copia de tu malla.',
    ],
  },
  horarios: {
    title: 'Generador de horarios',
    steps: [
      'Elige Universitario y abre Horarios en la barra lateral.',
      'Agrega los ramos por sigla y carga sus secciones. Puedes ingresar los módulos a mano con Agregar sección.',
      'Ajusta las restricciones que necesites y recorre las combinaciones disponibles con las flechas de Horario semanal.',
      'Para llevar una combinación a tu agenda, indica el rango de fechas y pulsa Enviar al Calendario.',
    ],
  },
  progreso: {
    title: 'Progreso de estudio',
    steps: [
      'En Calendario, pulsa Estudiar ahora y luego Iniciar estudio.',
      'Al terminar, pulsa Sí, registrar cuando el temporizador te pida confirmar la sesión.',
      'Abre Progreso en la barra lateral para revisar tu racha, los minutos de la semana, el cumplimiento del plan y tus logros.',
    ],
  },
  amigos: {
    title: 'Amigos',
    steps: [
      'Inicia sesión con Google y abre Amigos para ver y copiar tu código de amigo.',
      'Ingresa el código de otra persona para enviarle una solicitud. Acepta o rechaza las solicitudes recibidas.',
      'Con una solicitud aceptada, verás el ranking semanal con el nombre, avatar, rachas y horas estudiadas de tus amistades.',
      'Sin iniciar sesión, tus datos de estudio siguen funcionando en modo local, pero no puedes agregar amigos ni compartir tu racha.',
    ],
  },
  ajustes: {
    title: 'Ajustes',
    steps: [
      'Elige un tema y una paleta para personalizar la app.',
      'Puedes iniciar sesión con Google para respaldar y sincronizar tus datos si la conexión está configurada.',
    ],
  },
};
