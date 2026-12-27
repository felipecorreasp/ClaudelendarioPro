export const paesTests = [
  { key: 'lector', label: 'Competencia Lectora', color: '#5888e8' },
  { key: 'm1', label: 'Matemática M1', color: '#259b72' },
  { key: 'm2', label: 'Matemática M2', color: '#a47be5' },
  { key: 'ciencias', label: 'Ciencias', color: '#c88127' },
  { key: 'historia', label: 'Historia', color: '#db6378' },
] as const;

export type PaesTest = typeof paesTests[number]['key'];
export type ScoreMode = 'score' | 'correct' | 'wrong';

export const paesConversionSource = 'https://portaldemre.demre.cl/paes/factores-seleccion/tabla-transformacion-puntajes-paes-invierno-p2027-competencia-lectora';

// DEMRE, PAES de Invierno 2026, Admisión 2027. Cada índice es el número de correctas
// en la tabla de la prueba. El último índice indica el máximo publicado (49 para M2).
export const paesConversion: Record<PaesTest, { total: number; puntajePorCorrectas: readonly number[] }> = {
  lector: {
    total: 65,
    puntajePorCorrectas: [
      100, 149, 172, 193, 214, 234, 253, 269, 284, 298, 313, 330, 347, 361, 373,
      383, 393, 404, 417, 432, 447, 461, 472, 480, 487, 495, 504, 516, 531, 546,
      560, 571, 580, 587, 594, 603, 614, 629, 644, 659, 671, 680, 689, 699, 711,
      725, 741, 758, 772, 786, 799, 814, 832, 852, 871, 892, 913, 936, 963, 991,
      1000,
    ],
  },
  m1: {
    total: 65,
    puntajePorCorrectas: [
      100, 173, 196, 216, 236, 255, 273, 290, 305, 318, 331, 345, 360, 375, 389,
      399, 408, 417, 426, 438, 452, 467, 480, 490, 498, 504, 511, 519, 530, 543,
      558, 571, 582, 590, 597, 603, 611, 622, 635, 650, 664, 676, 685, 694, 704,
      716, 730, 746, 761, 775, 789, 804, 821, 840, 860, 880, 903, 927, 955, 986,
      1000,
    ],
  },
  m2: {
    total: 55,
    puntajePorCorrectas: [
      100, 204, 231, 255, 278, 298, 317, 336, 354, 371, 386, 399, 412, 426, 441,
      456, 470, 481, 491, 501, 512, 525, 540, 553, 565, 574, 583, 592, 603, 616,
      630, 644, 656, 666, 676, 687, 699, 714, 729, 744, 757, 770, 785, 801, 819,
      837, 856, 876, 898, 1000,
    ],
  },
  ciencias: {
    total: 80,
    puntajePorCorrectas: [
      100, 127, 144, 165, 185, 204, 221, 236, 250, 264, 278, 293, 306, 318, 327,
      335, 345, 355, 368, 381, 393, 402, 409, 415, 420, 426, 435, 445, 458, 470,
      481, 489, 494, 499, 503, 507, 513, 521, 533, 545, 558, 568, 575, 581, 585,
      589, 593, 600, 610, 621, 634, 646, 656, 663, 669, 674, 681, 690, 701, 714,
      728, 739, 749, 759, 769, 780, 795, 810, 825, 840, 856, 874, 893, 915, 938,
      1000,
    ],
  },
  historia: {
    total: 65,
    puntajePorCorrectas: [
      100, 132, 158, 181, 203, 224, 244, 263, 279, 294, 308, 324, 341, 357, 372,
      383, 393, 402, 413, 426, 441, 457, 471, 482, 490, 497, 504, 513, 525, 539,
      555, 569, 581, 590, 597, 604, 612, 623, 637, 653, 668, 681, 692, 701, 711,
      722, 736, 753, 770, 785, 799, 814, 829, 848, 868, 888, 910, 932, 957, 985,
      1000,
    ],
  },
};

export const getScoredQuestions = (test: PaesTest) => paesConversion[test].puntajePorCorrectas.length - 1;

export function convertPaesScore(test: PaesTest, mode: ScoreMode, value: number, omitted = 0): number | null {
  if (!Number.isInteger(value)) return null;
  if (mode === 'score') return value >= 100 && value <= 1000 ? value : null;

  const total = getScoredQuestions(test);
  if (value < 0 || value > total) return null;
  if (mode === 'correct') return paesConversion[test].puntajePorCorrectas[value];
  if (!Number.isInteger(omitted) || omitted < 0 || value + omitted > total) return null;

  return paesConversion[test].puntajePorCorrectas[total - value - omitted];
}

// Los ensayos guardados con el conversor anterior usaban el total del cuadernillo.
export function legacyWrongScore(test: PaesTest, wrong: number) {
  const { total } = paesConversion[test];
  return wrong >= 0 && wrong <= total ? Math.round(1000 - 900 * wrong / total) : null;
}

