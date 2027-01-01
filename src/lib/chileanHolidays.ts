const dayMs = 86_400_000;
const isoDate = (time: number) => new Date(time).toISOString().slice(0, 10);
const weekday = (time: number) => new Date(time).getUTCDay();

const fixedHolidays = {
  '01-01': 'Año Nuevo',
  '05-01': 'Día del Trabajo',
  '05-21': 'Glorias Navales',
  '07-16': 'Virgen del Carmen',
  '08-15': 'Asunción de la Virgen',
  '09-18': 'Independencia Nacional',
  '09-19': 'Glorias del Ejército',
  '11-01': 'Todos los Santos',
  '12-08': 'Inmaculada Concepción',
  '12-25': 'Navidad',
};

// Published or verified dates for the solstice holiday (Law 21.357).
const indigenousHoliday: Record<number, string> = {
  2021: '06-21', 2022: '06-21', 2023: '06-21', 2024: '06-20',
  2025: '06-20', 2026: '06-21', 2027: '06-21', 2028: '06-20',
  2029: '06-20',
};

// Gregorian Easter computus (Meeus/Jones/Butcher).
function easterSunday(year: number) {
  const goldenNumber = year % 19;
  const century = Math.floor(year / 100);
  const withinCentury = year % 100;
  const lunarCorrection = Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3);
  const epact = (19 * goldenNumber + century - Math.floor(century / 4) - lunarCorrection + 15) % 30;
  const weekdayCorrection = (32 + 2 * (century % 4) + 2 * Math.floor(withinCentury / 4) - epact - withinCentury % 4) % 7;
  const exception = Math.floor((goldenNumber + 11 * epact + 22 * weekdayCorrection) / 451);
  const offset = epact + weekdayCorrection - 7 * exception + 114;
  return Date.UTC(year, Math.floor(offset / 31) - 1, offset % 31 + 1);
}

function observedMonday(time: number) {
  const day = weekday(time);
  if (day >= 2 && day <= 4) return time - (day - 1) * dayMs;
  return day === 5 ? time + 3 * dayMs : time;
}

export function chileanNationalHolidays(year: number) {
  const holidays = new Map(Object.entries(fixedHolidays).map(([date, title]) => [`${year}-${date}`, title]));
  const add = (time: number, title: string) => holidays.set(isoDate(time), title);
  const easter = easterSunday(year);
  add(easter - 2 * dayMs, 'Viernes Santo');
  add(easter - dayMs, 'Sábado Santo');
  add(observedMonday(Date.UTC(year, 5, 29)), 'San Pedro y San Pablo');
  add(observedMonday(Date.UTC(year, 9, 12)), 'Encuentro de Dos Mundos');
  const reformation = Date.UTC(year, 9, 31);
  const day = weekday(reformation);
  add(reformation + (day === 2 ? -4 : day === 3 ? 2 : 0) * dayMs, 'Día de las Iglesias Evangélicas y Protestantes');

  const independence = Date.UTC(year, 8, 18);
  if ([2, 6].includes(weekday(independence))) holidays.set(`${year}-09-17`, 'Feriado adicional de Fiestas Patrias');
  if (weekday(independence) === 3) holidays.set(`${year}-09-20`, 'Feriado adicional de Fiestas Patrias');
  if (weekday(Date.UTC(year, 0, 1)) === 0) holidays.set(`${year}-01-02`, 'Feriado adicional de Año Nuevo');
  if (indigenousHoliday[year]) holidays.set(`${year}-${indigenousHoliday[year]}`, 'Día Nacional de los Pueblos Indígenas');
  return holidays;
}
