export const comparisonYears = [2023, 2024, 2025, 2026, 2027] as const;
export type ComparisonYear = typeof comparisonYears[number];
export type FuenteTipo = 'oficial' | 'referencia';
type Prueba = 'nem' | 'ranking' | 'lectora' | 'm1' | 'm2' | 'ciencias' | 'historia';
export type Ponderaciones = Record<Prueba | 'electiva', number | null>;

export interface Admision2027 {
  carrera: string;
  codigoDemre: string | null;
  ponderaciones: Omit<Ponderaciones, 'electiva'>;
  electivaHistoriaOCiencias: boolean | null;
  exigeM2: boolean | null;
  vacantes: number | null;
  puntajeMinimoPostulacion: number | null;
  fuenteUrl: string | null;
  nota?: string;
}

interface ReferenciaSecundaria {
  codigo?: string;
  ponderaciones?: string;
  vacantes?: number;
  minimo?: string;
  corte?: string;
  fuente: string;
  nota?: string;
}

interface CorteExterno {
  puntaje: number;
  fuente: string;
  metrica?: string;
}

export interface ResultadoAdmision {
  fuente: string;
  vacantes?: number;
  tipoVacantes?: 'ocupadas' | 'DEMRE';
  vacantesComplementarias?: number;
  puntajeMinimoPostulacion?: number;
  ultimoSeleccionado?: number;
  ultimoMatriculado?: number;
  primerMatriculado?: number;
  primerSeleccionado?: number;
  maximoSeleccion?: number;
  minimoSeleccion?: number;
  cortePonderado?: number;
  promedioPonderado?: number;
  promedioLectoraM1?: number;
  convocados?: number;
}

export interface AdmissionReference {
  admision2027?: Admision2027;
  referenciaPdf?: ReferenciaSecundaria;
  soloAdmision2027?: boolean;
  universidad: string;
  sigla: string;
  carrera: string;
  sede: string;
  codigoDemre: string | null;
  ponderaciones: Omit<Ponderaciones, 'electiva'>;
  cortes: Partial<Record<ComparisonYear, number | null>>;
  fuente: string | null;
  fuenteTipo: FuenteTipo;
  resultados?: Partial<Record<ComparisonYear, ResultadoAdmision>>;
  facultad?: string;
  exigeM2?: boolean;
  exigePruebaEspecial?: boolean;
  fuenteRequisitos?: string;
  clavePonderaciones?: string;
  cortesExternos?: Partial<Record<ComparisonYear, CorteExterno>>;
  ponderacionesExternas?: { valores: Ponderaciones; fuente: string; anio: ComparisonYear };
}

// Registros del PDF «Cortes y Ponderaciones PAES Chile». Los valores externos
// se conservan por separado para distinguir su procedencia en cada año.
const previousReferences: AdmissionReference[] = [
  {
    universidad: "Pontificia Universidad Católica de Chile", sigla: "UC", carrera: "Ingeniería", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "referencia",
    cortesExternos: {"2026": {"puntaje": 898.1, "fuente": "https://calculadorachile.cl/puntajes-de-corte/pontificia-universidad-catolica-de-chile", "metrica": "Último matriculado"}},
    ponderacionesExternas: {"valores": {"nem": 20, "ranking": 20, "lectora": 10, "m1": 25, "m2": 10, "ciencias": 15, "historia": 0, "electiva": 0}, "fuente": "https://calculadorachile.cl/puntajes-de-corte/pontificia-universidad-catolica-de-chile", "anio": 2026},
  },
  {
    universidad: "Pontificia Universidad Católica de Chile", sigla: "UC", carrera: "Medicina", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "referencia",
    cortesExternos: {"2024": {"puntaje": 949.6, "fuente": "https://www.prouniversitas.cl/puntajes-de-corte/medicina/pontificia-universidad-catolica-de-chile", "metrica": "Último seleccionado"}, "2025": {"puntaje": 955.2, "fuente": "https://www.prouniversitas.cl/puntajes-de-corte/medicina/pontificia-universidad-catolica-de-chile", "metrica": "Último seleccionado"}, "2026": {"puntaje": 958.4, "fuente": "https://www.prouniversitas.cl/puntajes-de-corte/medicina/pontificia-universidad-catolica-de-chile", "metrica": "Último seleccionado"}},
    ponderacionesExternas: {"valores": {"nem": 20, "ranking": 20, "lectora": 15, "m1": 20, "m2": 0, "ciencias": 25, "historia": 0, "electiva": 0}, "fuente": "https://calculadorachile.cl/puntajes-de-corte/pontificia-universidad-catolica-de-chile", "anio": 2026},
  },
  {
    universidad: "Pontificia Universidad Católica de Chile", sigla: "UC", carrera: "Derecho", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "referencia",
    cortesExternos: {"2024": {"puntaje": 858.1, "fuente": "https://www.calculadorapaes.cl/puntaje-corte-derecho-puc.html", "metrica": "Último seleccionado"}, "2025": {"puntaje": 869.4, "fuente": "https://www.calculadorapaes.cl/puntaje-corte-derecho-puc.html", "metrica": "Último seleccionado"}, "2026": {"puntaje": 872.4, "fuente": "https://www.calculadorapaes.cl/puntaje-corte-derecho-puc.html", "metrica": "Último seleccionado"}},
    ponderacionesExternas: {"valores": {"nem": 20, "ranking": 20, "lectora": 25, "m1": 10, "m2": 0, "ciencias": 0, "historia": 25, "electiva": 0}, "fuente": "https://www.calculadorapaes.cl/puntaje-corte-derecho-puc.html", "anio": 2026},
  },
  {
    universidad: "Pontificia Universidad Católica de Chile", sigla: "UC", carrera: "Ingeniería Comercial", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": 870.1}, fuente: "https://economiayadministracion.uc.cl/noticia/nueva-generacion-de-ingenieria-comercial-uc-bate-record-en-participacion-de-mujeres/", fuenteTipo: "oficial",
    ponderacionesExternas: {"valores": {"nem": 20, "ranking": 20, "lectora": 10, "m1": 30, "m2": 10, "ciencias": 0, "historia": 0, "electiva": 10}, "fuente": "https://calculadorachile.cl/puntajes-de-corte/pontificia-universidad-catolica-de-chile", "anio": 2026},
  },
  {
    universidad: "Pontificia Universidad Católica de Chile", sigla: "UC", carrera: "Arquitectura", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "referencia",
    cortesExternos: {"2026": {"puntaje": 855.2, "fuente": "https://calculadorachile.cl/puntajes-de-corte/pontificia-universidad-catolica-de-chile", "metrica": "Último matriculado"}},
    ponderacionesExternas: {"valores": {"nem": 20, "ranking": 20, "lectora": 15, "m1": 35, "m2": 0, "ciencias": 0, "historia": 0, "electiva": 10}, "fuente": "https://calculadorachile.cl/puntajes-de-corte/pontificia-universidad-catolica-de-chile", "anio": 2026},
  },
  {
    universidad: "Pontificia Universidad Católica de Chile", sigla: "UC", carrera: "Psicología", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "referencia",
    cortesExternos: {"2024": {"puntaje": 884.3, "fuente": "https://www.prouniversitas.cl/puntajes-de-corte/psicologia/pontificia-universidad-catolica-de-chile", "metrica": "Último seleccionado"}, "2025": {"puntaje": 881.2, "fuente": "https://www.prouniversitas.cl/puntajes-de-corte/psicologia/pontificia-universidad-catolica-de-chile", "metrica": "Último seleccionado"}, "2026": {"puntaje": 874.3, "fuente": "https://www.prouniversitas.cl/puntajes-de-corte/psicologia/pontificia-universidad-catolica-de-chile", "metrica": "Último seleccionado"}},
    ponderacionesExternas: {"valores": {"nem": 25, "ranking": 25, "lectora": 10, "m1": 20, "m2": 0, "ciencias": 0, "historia": 0, "electiva": 20}, "fuente": "https://calculadorachile.cl/puntajes-de-corte/pontificia-universidad-catolica-de-chile", "anio": 2026},
  },
  {
    universidad: "Pontificia Universidad Católica de Chile", sigla: "UC", carrera: "Enfermería", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "referencia",
    cortesExternos: {"2026": {"puntaje": 831.25, "fuente": "https://calculadorachile.cl/puntajes-de-corte/pontificia-universidad-catolica-de-chile", "metrica": "Último matriculado"}},
    ponderacionesExternas: {"valores": {"nem": 20, "ranking": 25, "lectora": 10, "m1": 20, "m2": 0, "ciencias": 25, "historia": 0, "electiva": 0}, "fuente": "https://calculadorachile.cl/puntajes-de-corte/pontificia-universidad-catolica-de-chile", "anio": 2026},
  },
  {
    universidad: "Pontificia Universidad Católica de Chile", sigla: "UC", carrera: "Odontología", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "referencia",
    cortesExternos: {"2026": {"puntaje": 867, "fuente": "https://blog.filadd.cl/puntajes-de-corte-puc-2026-todas-las-carreras-de-la-pontificia-universidad-catolica-de-chile/", "metrica": "Cifra redondeada"}},
  },
  {
    universidad: "Universidad de Chile", sigla: "UChile", carrera: "Ingeniería Civil (Plan Común / especialidades)", sede: "Santiago", codigoDemre: "11045",
    ponderaciones: {"nem": 10, "ranking": 25, "lectora": 10, "m1": 20, "m2": 20, "ciencias": null, "historia": null},
    cortes: {"2024": 828.6, "2025": 836.65, "2026": 833.85}, fuente: "https://ingenieria.uchile.cl/admision/puntaje-de-ingreso | https://admisionuchile.cl/career/ingenieria-civil/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Chile", sigla: "UChile", carrera: "Medicina", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": 931.15}, fuente: "https://admisionuchile.cl/career/medicina/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Chile", sigla: "UChile", carrera: "Derecho", sede: "Santiago", codigoDemre: "11055",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://recursos.admisionuchile.cl/descargables/recursos/guia_admision_uchile.pdf", fuenteTipo: "referencia",
    cortesExternos: {"2026": {"puntaje": 851.2, "fuente": "https://www.calculadorapaes.cl/puntaje-corte-derecho-puc.html"}},
  },
  {
    universidad: "Universidad de Chile", sigla: "UChile", carrera: "Ingeniería Comercial", sede: "Santiago", codigoDemre: "11042",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": 829.6}, fuente: "https://admisionuchile.cl/career/ingenieria-comercial/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Chile", sigla: "UChile", carrera: "Arquitectura", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": 741.0}, fuente: "https://admisionuchile.cl/career/arquitectura/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Chile", sigla: "UChile", carrera: "Psicología", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "referencia",
    cortesExternos: {"2026": {"puntaje": 866.6, "fuente": "https://www.prouniversitas.cl/puntajes-de-corte/psicologia/pontificia-universidad-catolica-de-chile"}},
  },
  {
    universidad: "Universidad de Chile", sigla: "UChile", carrera: "Enfermería", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Chile", sigla: "UChile", carrera: "Odontología", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": 10, "ranking": 20, "lectora": 15, "m1": 20, "m2": 0, "ciencias": 35, "historia": 0},
    cortes: {"2024": null, "2025": null, "2026": 810.7}, fuente: "https://odontologia.uchile.cl/admision/admision-de-pregrado/admision-regular/ingreso-a-la-carrera", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Técnica Federico Santa María", sigla: "USM", carrera: "Ingeniería Civil (Plan Común)", sede: "Valparaíso / Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Técnica Federico Santa María", sigla: "USM", carrera: "Ingeniería Civil Industrial", sede: "Valparaíso / Santiago", codigoDemre: null,
    ponderaciones: {"nem": 15, "ranking": 20, "lectora": null, "m1": 35, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://www.industrias.usm.cl/2024/08/20/admision-ingenieria-civil-industrial-usm/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Técnica Federico Santa María", sigla: "USM", carrera: "Arquitectura", sede: "Valparaíso (Casa Central)", codigoDemre: null,
    ponderaciones: {"nem": 15, "ranking": 25, "lectora": 10, "m1": 40, "m2": 0, "ciencias": 10, "historia": 10},
    cortes: {"2024": null, "2025": 705.95, "2026": null}, fuente: "https://arquitectura.usm.cl/admision-pregrado/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Técnica Federico Santa María", sigla: "USM", carrera: "Arquitectura", sede: "Santiago (San Joaquín)", codigoDemre: "15380",
    ponderaciones: {"nem": 15, "ranking": 25, "lectora": 10, "m1": 40, "m2": 0, "ciencias": 10, "historia": 10},
    cortes: {"2024": null, "2025": 748.25, "2026": null}, fuente: "https://arquitectura.usm.cl/admision-pregrado/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Técnica Federico Santa María", sigla: "USM", carrera: "Ingeniería Comercial", sede: "Valparaíso / Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Santiago de Chile", sigla: "USACH", carrera: "Ingeniería Civil en Industria", sede: "Santiago", codigoDemre: "16003",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://vra.usach.cl/puntaje-ponderado-menor-exigido", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Santiago de Chile", sigla: "USACH", carrera: "Ingeniería Civil en Informática", sede: "Santiago", codigoDemre: "16004",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://vra.usach.cl/puntaje-ponderado-menor-exigido", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Santiago de Chile", sigla: "USACH", carrera: "Ingeniería Civil en Mecánica", sede: "Santiago", codigoDemre: "16005",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://vra.usach.cl/puntaje-ponderado-menor-exigido", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Santiago de Chile", sigla: "USACH", carrera: "Medicina", sede: "Santiago", codigoDemre: "16091",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://vra.usach.cl/puntaje-ponderado-menor-exigido | https://www.admision.usach.cl/carreras/medicina", fuenteTipo: "referencia",
    cortesExternos: {"2026": {"puntaje": 939.4, "fuente": "https://www.prouniversitas.cl/puntajes-de-corte/medicina/pontificia-universidad-catolica-de-chile"}},
  },
  {
    universidad: "Universidad de Santiago de Chile", sigla: "USACH", carrera: "Derecho", sede: "Santiago", codigoDemre: "16100",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://vra.usach.cl/puntaje-ponderado-menor-exigido", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Santiago de Chile", sigla: "USACH", carrera: "Ingeniería Comercial", sede: "Santiago", codigoDemre: "16035",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://vra.usach.cl/puntaje-ponderado-menor-exigido", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Santiago de Chile", sigla: "USACH", carrera: "Arquitectura", sede: "Santiago", codigoDemre: "16070",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://vra.usach.cl/puntaje-ponderado-menor-exigido", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Santiago de Chile", sigla: "USACH", carrera: "Psicología", sede: "Santiago", codigoDemre: "16060",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://vra.usach.cl/puntaje-ponderado-menor-exigido", fuenteTipo: "referencia",
    cortesExternos: {"2026": {"puntaje": 811.6, "fuente": "https://www.prouniversitas.cl/puntajes-de-corte/psicologia/pontificia-universidad-catolica-de-chile"}},
  },
  {
    universidad: "Universidad de Santiago de Chile", sigla: "USACH", carrera: "Enfermería", sede: "Santiago", codigoDemre: "16092",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://vra.usach.cl/puntaje-ponderado-menor-exigido", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Adolfo Ibáñez", sigla: "UAI", carrera: "Ingeniería Civil (plan común) - 7 especialidades", sede: "Santiago (Peñalolén)", codigoDemre: null,
    ponderaciones: {"nem": 10, "ranking": 25, "lectora": 10, "m1": 40, "m2": 5, "ciencias": 10, "historia": 10},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://www.uai.cl/admision/ponderaciones-y-puntajes/ponderaciones", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Adolfo Ibáñez", sigla: "UAI", carrera: "Doble Título Arquitectura + Ingeniería Civil Industrial", sede: "Santiago (Peñalolén)", codigoDemre: null,
    ponderaciones: {"nem": 10, "ranking": 25, "lectora": 10, "m1": 40, "m2": 5, "ciencias": 10, "historia": 10},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://www.uai.cl/admision/ponderaciones-y-puntajes/ponderaciones", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Adolfo Ibáñez", sigla: "UAI", carrera: "Derecho", sede: "No especificada en fuente de ponderaciones (Viña del Mar confirmada)", codigoDemre: null,
    ponderaciones: {"nem": 10, "ranking": 30, "lectora": 40, "m1": 10, "m2": 0, "ciencias": 10, "historia": 10},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://www.uai.cl/admision/ponderaciones-y-puntajes/ponderaciones", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Adolfo Ibáñez", sigla: "UAI", carrera: "Ingeniería Comercial", sede: "No especificada en fuente de ponderaciones", codigoDemre: null,
    ponderaciones: {"nem": 10, "ranking": 25, "lectora": 10, "m1": 45, "m2": 0, "ciencias": 10, "historia": 10},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://www.uai.cl/admision/ponderaciones-y-puntajes/ponderaciones", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Adolfo Ibáñez", sigla: "UAI", carrera: "Psicología", sede: "No especificada en fuente de ponderaciones (Viña del Mar confirmada)", codigoDemre: null,
    ponderaciones: {"nem": 10, "ranking": 30, "lectora": 30, "m1": 20, "m2": 0, "ciencias": 10, "historia": 10},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://www.uai.cl/admision/ponderaciones-y-puntajes/ponderaciones", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de los Andes", sigla: "UAndes", carrera: "Ingeniería Civil", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": 812.4}, fuente: "https://admision.uandes.cl/puntajes-de-corte/area-ingenieria-y-administracion", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de los Andes", sigla: "UAndes", carrera: "Medicina", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": 10, "ranking": null, "lectora": 20, "m1": 35, "m2": null, "ciencias": 20, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": 944.0}, fuente: "https://admision.uandes.cl/puntajes-de-corte/area-salud | https://admision.uandes.cl/carreras/area-salud/medicina", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de los Andes", sigla: "UAndes", carrera: "Derecho", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": 10, "ranking": null, "lectora": 30, "m1": 20, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": 790.4}, fuente: "https://admision.uandes.cl/puntajes-de-corte/area-humanidades | https://admision.uandes.cl/carreras/area-humanidades/derecho", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de los Andes", sigla: "UAndes", carrera: "Ingeniería Comercial", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": 797.4}, fuente: "https://admision.uandes.cl/puntajes-de-corte/area-ingenieria-y-administracion", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de los Andes", sigla: "UAndes", carrera: "Psicología", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": 793.15}, fuente: "https://admision.uandes.cl/puntajes-de-corte/area-salud", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de los Andes", sigla: "UAndes", carrera: "Enfermería", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": 750.5}, fuente: "https://admision.uandes.cl/puntajes-de-corte/area-salud", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de los Andes", sigla: "UAndes", carrera: "Odontología", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": 824.85}, fuente: "https://admision.uandes.cl/puntajes-de-corte/area-salud", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Diego Portales", sigla: "UDP", carrera: "Ingeniería Civil en Obras Civiles", sede: "Santiago", codigoDemre: "38176",
    ponderaciones: {"nem": 10, "ranking": 30, "lectora": 10, "m1": 35, "m2": 5, "ciencias": 10, "historia": 10},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://admision.udp.cl/carrera/ingenieria-civil-en-obras-civiles/ | https://admision.udp.cl/vias-de-admision/admision-regular/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Diego Portales", sigla: "UDP", carrera: "Ingeniería Civil en Informática y Telecomunicaciones", sede: "Santiago", codigoDemre: "38175",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://admision.udp.cl/vias-de-admision/admision-regular/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Diego Portales", sigla: "UDP", carrera: "Ingeniería Civil en Ciencia de Datos e Inteligencia Artificial", sede: "Santiago", codigoDemre: "38346",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://admision.udp.cl/vias-de-admision/admision-regular/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Diego Portales", sigla: "UDP", carrera: "Medicina", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "referencia",
    cortesExternos: {"2026": {"puntaje": 930.9, "fuente": "https://www.prouniversitas.cl/puntajes-de-corte/medicina/pontificia-universidad-catolica-de-chile"}},
  },
  {
    universidad: "Universidad Diego Portales", sigla: "UDP", carrera: "Derecho", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": 10, "ranking": 20, "lectora": 40, "m1": 20, "m2": 0, "ciencias": 10, "historia": 10},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://admision.udp.cl/carrera/derecho/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Diego Portales", sigla: "UDP", carrera: "Ingeniería Comercial", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": 10, "ranking": null, "lectora": null, "m1": 35, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://admision.udp.cl/vias-de-admision/admision-regular/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Diego Portales", sigla: "UDP", carrera: "Arquitectura", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": 10, "ranking": 30, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://admision.udp.cl/vias-de-admision/admision-regular/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Diego Portales", sigla: "UDP", carrera: "Psicología", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": 10, "ranking": 20, "lectora": 35, "m1": 25, "m2": 0, "ciencias": 10, "historia": 10},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://admision.udp.cl/carrera/psicologia/", fuenteTipo: "referencia",
    cortesExternos: {"2026": {"puntaje": 772.2, "fuente": "https://www.prouniversitas.cl/puntajes-de-corte/psicologia/pontificia-universidad-catolica-de-chile"}},
  },
  {
    universidad: "Universidad Diego Portales", sigla: "UDP", carrera: "Enfermería", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad Diego Portales", sigla: "UDP", carrera: "Odontología", sede: "Santiago", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Concepción", sigla: "UdeC", carrera: "Ingeniería Civil", sede: "Concepción", codigoDemre: "13069",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": 699.25, "2025": 723.1, "2026": 721.45}, fuente: "https://admision.udec.cl/ingenieria-civil/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Concepción", sigla: "UdeC", carrera: "Ingeniería Civil Industrial", sede: "Concepción", codigoDemre: "13072",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": 787.85, "2025": 804.55, "2026": 800.1}, fuente: "https://admision.udec.cl/ingenieria-civil-industrial/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Concepción", sigla: "UdeC", carrera: "Medicina", sede: "Concepción", codigoDemre: "13086",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": 944.3, "2025": 948.35, "2026": 952.15}, fuente: "https://admision.udec.cl/medicina/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Concepción", sigla: "UdeC", carrera: "Derecho", sede: "Concepción", codigoDemre: "13024",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": 798.25, "2025": 798.2, "2026": 803.15}, fuente: "https://admision.udec.cl/derecho/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Concepción", sigla: "UdeC", carrera: "Derecho", sede: "Chillán", codigoDemre: "13029",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": 747.6, "2025": 753.85, "2026": 754.55}, fuente: "https://admision.udec.cl/derecho/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Concepción", sigla: "UdeC", carrera: "Ingeniería Comercial", sede: "Concepción", codigoDemre: "13019",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": 10, "historia": 10},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://admision.udec.cl/ingenieria-comercial/ | https://admision.udec.cl/ingresos-especiales/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Concepción", sigla: "UdeC", carrera: "Ingeniería Comercial", sede: "Chillán", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": 10, "historia": 10},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://admision.udec.cl/ingenieria-comercial-chillan/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Concepción", sigla: "UdeC", carrera: "Ingeniería Comercial", sede: "Los Ángeles", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": 10, "historia": 10},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://admision.udec.cl/ingenieria-comercial-los-angeles/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Concepción", sigla: "UdeC", carrera: "Arquitectura", sede: "Concepción", codigoDemre: "13080",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://admision.udec.cl/ingresos-especiales/", fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Concepción", sigla: "UdeC", carrera: "Psicología", sede: "Concepción", codigoDemre: "13067",
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: "https://admision.udec.cl/ingresos-especiales/", fuenteTipo: "referencia",
    cortesExternos: {"2026": {"puntaje": 787.7, "fuente": "https://www.prouniversitas.cl/puntajes-de-corte/psicologia/pontificia-universidad-catolica-de-chile"}},
  },
  {
    universidad: "Universidad de Concepción", sigla: "UdeC", carrera: "Enfermería", sede: "Concepción", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Concepción", sigla: "UdeC", carrera: "Enfermería", sede: "Chillán", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "oficial",
  },
  {
    universidad: "Universidad de Concepción", sigla: "UdeC", carrera: "Odontología", sede: "Concepción", codigoDemre: null,
    ponderaciones: {"nem": null, "ranking": null, "lectora": null, "m1": null, "m2": null, "ciencias": null, "historia": null},
    cortes: {"2024": null, "2025": null, "2026": null}, fuente: null, fuenteTipo: "oficial",
  },
];


// Columnas de los dos PDF y las dos tablas de Admisión 2026.
const ucRows: readonly [carrera: string, ocupadas2026: number, matriculado2026: number, ocupadas2025: number, matriculado2025: number,
  ocupadas2024: number, matriculado2024: number, ocupadas2023: number, matriculado2023: number][] = [
  ["Actuación", 45, 793.12, 45, 792.18, 46, 783.14, 45, 802.79],
  ["Administración Pública", 90, 782.9, 79, 779.9, 69, 758.7, 60, 709.3],
  ["Agronomía e Ingeniería Forestal", 210, 745.6, 212, 723.2, 212, 713.6, 213, 670.1],
  ["Antropología – Arqueología", 70, 760, 72, 780.55, 74, 758.8, 56, 749.9],
  ["Arquitectura", 136, 855.2, 137, 871.2, 137, 862.95, 139, 843.55],
  ["Arte", 87, 681.65, 86, 718.45, 88, 748.25, 88, 752.75],
  ["Astronomía", 28, 892.3, 30, 908.4, 29, 898.5, 30, 875.6],
  ["Biología", 65, 802.6, 60, 789.65, 66, 784.5, 61, 747.25],
  ["Biología Marina", 30, 791.1, 35, 783.35, 39, 768.45, 29, 731.6],
  ["Bioquímica", 40, 887.2, 40, 886.9, 41, 882.9, 40, 864.9],
  ["Ciencia Política", 35, 846.8, 36, 837.3, 34, 855.95, 39, 831.5],
  ["College Artes y Humanidades", 60, 709.1, 59, 742.25, 60, 752.45, 60, 733.15],
  ["College Ciencias Naturales y Matemáticas", 350, 862.65, 400, 859.65, 398, 824.65, 398, 763.2],
  ["College Ciencias Sociales", 370, 769.7, 355, 762.5, 357, 742.1, 345, 707.05],
  ["Construcción Civil", 205, 749.3, 212, 711.1, 212, 673.1, 206, 645.4],
  ["Derecho", 325, 871.9, 325, 869.35, 325, 856.95, 330, 849.3],
  ["Diseño", 178, 775, 179, 798.15, 179, 805.15, 177, 785.6],
  ["Enfermería", 120, 831.25, 117, 840.25, 120, 827.55, 118, 818.7],
  ["Estadística", 40, 809.25, 45, 785.55, 39, 736.35, 43, 702.85],
  ["Filosofía", 25, 615.6, 27, 673.95, 30, 674.85, 33, 662.35],
  ["Física", 31, 883.95, 31, 884.15, 32, 881.5, 33, 868.75],
  ["Fonoaudiología", 64, 699.25, 54, 697.45, 61, 704.1, 61, 677.35],
  ["Geografía", 50, 675.25, 52, 658.4, 61, 678.75, 65, 615.1],
  ["Historia", 60, 731.65, 64, 736.15, 62, 725.35, 59, 706.1],
  ["Ingeniería", 650, 898.1, 651, 899.95, 650, 894.2, 645, 884.75],
  ["Ingeniería en Recursos Naturales", 85, 679, 88, 677.25, 80, 695, 81, 696.2],
  ["Ingeniería Comercial", 418, 870.1, 415, 880.4, 418, 872.9, 419, 851.8],
  ["Kinesiología", 80, 806.35, 73, 801.95, 80, 806.05, 74, 791.75],
  ["Letras Hispánicas", 60, 702.2, 60, 714.55, 60, 716, 62, 731],
  ["Letras Inglesas", 38, 709.5, 38, 733.75, 38, 750.15, 35, 803.4],
  ["Licenciatura en Ingeniería en Ciencia de Datos", 80, 791, 86, 798.9, 85, 767.7, 65, 718],
  ["Licenciatura en Ingeniería en Ciencia de la Computación", 100, 807.05, 103, 810.9, 81, 818.85, 63, 811.25],
  ["Licenciatura en Interpretación Musical", 16, 720.96, 17, 768.8, 20, 720.44, 21, 683.66],
  ["Matemática", 40, 783.65, 42, 827.9, 38, 789.5, 38, 781.5],
  ["Medicina", 82, 958.35, 82, 954.45, 82, 949.3, 82, 945.1],
  ["Medicina Veterinaria", 115, 826.8, 110, 825.5, 129, 803.65, 80, 808.1],
  ["Música", 25, 664.08, 25, 659.24, 11, 757.46, 23, 691.79],
  ["Nutrición y Dietética", 65, 741.7, 60, 760.15, 63, 767.25, 62, 757.75],
  ["Odontología", 62, 860.1, 60, 865.4, 62, 863.05, 61, 845.05],
  ["Pedagogía en Educación Especial", 60, 662.6, 41, 725.6, 42, 716, 44, 674.8],
  ["Pedagogía en Educación Física y Salud", 60, 754.8, 60, 741.6, 65, 725.5, 79, 681.9],
  ["Pedagogía en Educación Media en Ciencias Naturales y Biología", 25, 746.8, 26, 765.6, 32, 691.6, 22, 655.8],
  ["Pedagogía en Educación Media en Física", 10, 782.7, 10, 729.9, 10, 766.2, 11, 630.6],
  ["Pedagogía en Educación Media en Matemática", 40, 803.15, 40, 808.35, 41, 794.85, 42, 781.9],
  ["Pedagogía en Educación Media en Química", 20, 624, 35, 649.7, 21, 544.8, 17, 478.4],
  ["Pedagogía en Educación Parvularia (Santiago)", 80, 715.2, 92, 721.75, 87, 710.8, 115, 663.7],
  ["Pedagogía en Educación Parvularia (Campus Villarrica)", 35, 534.5, 33, 474.5, 29, 438.8, 31, 488.3],
  ["Pedagogía en Inglés", 50, 772.2, 50, 760.3, 53, 771.3, 50, 775.6],
  ["Pedagogía General Básica (Santiago)", 150, 702.75, 151, 690, 157, 693.75, 216, 558.4],
  ["Pedagogía General Básica (Campus Villarrica)", 35, 487, 38, 510.4, 50, 492.4, 38, 504.3],
  ["Periodismo – Dirección Audiovisual – Publicidad", 125, 816.3, 133, 811.5, 125, 822.8, 131, 807.85],
  ["Psicología", 125, 871.65, 125, 880.9, 121, 884.25, 120, 874.15],
  ["Química", 35, 833.5, 34, 847.4, 37, 790.5, 35, 746.7],
  ["Química y Farmacia", 70, 905.1, 70, 905.3, 70, 888.25, 73, 848.75],
  ["Sociología", 76, 720.85, 75, 703.4, 71, 688.75, 74, 717.95],
  ["Teología", 10, 512.05, 8, 546, 5, 549.25, 6, 536.3],
  ["Terapia Ocupacional", 77, 736.8, 75, 746.8, 80, 734.6, 69, 719.4],
  ["Trabajo Social", 70, 705.55, 79, 690.4, 69, 710.95, 69, 703.5],
];

const usmRows: readonly [carrera: string, codigoDemre: string, sede: string, minimoPostulacion: number,
  maximoSeleccion: number, minimoSeleccion: number, vacantes: number, vacantesComplementarias: number][] = [
  ["Arquitectura", "15180", "Valparaíso (Casa Central)", 550, 904.25, 705.95, 80, 0],
  ["Arquitectura", "15380", "Santiago (San Joaquín)", 550, 919.35, 748.25, 70, 0],
  ["Construcción Civil", "15110", "Valparaíso (Casa Central)", 550, 852.65, 662.5, 35, 4],
  ["Ingeniería Civil", "15111", "Valparaíso (Casa Central)", 600, 933.6, 749.2, 60, 6],
  ["Ingeniería Civil", "15311", "Santiago (San Joaquín)", 600, 905.4, 811.15, 75, 6],
  ["Ingeniería Civil Ambiental", "15151", "Valparaíso (Casa Central)", 600, 894.75, 695.85, 30, 3],
  ["Ingeniería Civil de Minas", "15312", "Santiago (San Joaquín)", 600, 909.9, 805.7, 100, 8],
  ["Ingeniería Civil Eléctrica", "15130", "Valparaíso (Casa Central)", 600, 970.1, 781.25, 60, 6],
  ["Ingeniería Civil Eléctrica", "15330", "Santiago (San Joaquín)", 600, 939.45, 822.5, 60, 6],
  ["Ingeniería Civil Electrónica", "15131", "Valparaíso (Casa Central)", 600, 925.9, 747.45, 70, 6],
  ["Ingeniería Civil en Biotecnología", "15186", "Valparaíso (Casa Central)", 600, 930.9, 783.15, 50, 6],
  ["Ingeniería Civil Física", "15184", "Valparaíso (Casa Central)", 600, 950.05, 728.7, 30, 3],
  ["Ingeniería Civil Física", "15384", "Santiago (San Joaquín)", 600, 965.4, 783.85, 35, 3],
  ["Ingeniería Civil Industrial", "15170", "Valparaíso (Casa Central)", 600, 934.7, 804.8, 140, 8],
  ["Ingeniería Civil Industrial", "15270", "Santiago (Vitacura)", 600, 929.0, 837.4, 140, 8],
  ["Ingeniería Civil Informática", "15160", "Valparaíso (Casa Central)", 600, 944.8, 771.75, 120, 24],
  ["Ingeniería Civil Informática", "15360", "Santiago (San Joaquín)", 600, 930.9, 820.05, 135, 24],
  ["Ingeniería Civil Matemática", "15301", "Santiago (San Joaquín)", 600, 984.6, 805.2, 25, 3],
  ["Ingeniería Civil Matemática", "15101", "Valparaíso (Casa Central)", 600, 938.85, 805.25, 35, 3],
  ["Ingeniería Civil Mecánica", "15140", "Valparaíso (Casa Central)", 600, 940.0, 790.1, 70, 6],
  ["Ingeniería Civil Mecánica", "15340", "Santiago (San Joaquín)", 600, 910.1, 822.6, 75, 6],
  ["Ingeniería Civil Metalúrgica", "15141", "Valparaíso (Casa Central)", 600, 911.65, 749.35, 40, 6],
  ["Ingeniería Civil Plan Común", "15100", "Valparaíso (Casa Central)", 600, 921.85, 764.4, 110, 20],
  ["Ingeniería Civil Plan Común", "15300", "Santiago (San Joaquín)", 600, 913.25, 825.6, 130, 20],
  ["Ingeniería Civil Química", "15150", "Valparaíso (Casa Central)", 600, 927.45, 772.35, 40, 6],
  ["Ingeniería Civil Química", "15350", "Santiago (San Joaquín)", 600, 921.55, 815.4, 50, 6],
  ["Ingeniería Civil Telemática", "15161", "Valparaíso (Casa Central)", 600, 899.75, 697.4, 35, 6],
  ["Ingeniería Civil Telemática", "15361", "Santiago (San Joaquín)", 600, 882.0, 763.3, 60, 6],
  ["Ingeniería Comercial", "15171", "Valparaíso (Casa Central)", 550, 939.4, 739.0, 120, 0],
  ["Ingeniería Comercial", "15271", "Santiago (Vitacura)", 550, 892.75, 799.55, 200, 0],
  ["Ingeniería en Aviación Comercial", "15220", "Santiago (Vitacura)", 550, 878.05, 722.7, 40, 3],
  ["Ingeniería en Biotecnología", "15485", "Viña del Mar", 500, 782.25, 644.25, 30, 6],
  ["Ingeniería en Biotecnología", "15585", "Concepción", 500, 822.45, 618.85, 15, 3],
  ["Ingeniería en Diseño de Productos", "15181", "Valparaíso (Casa Central)", 550, 839.95, 637.1, 20, 4],
  ["Ingeniería en Diseño de Productos", "15381", "Santiago (San Joaquín)", 550, 907.55, 677.2, 25, 4],
  ["Ingeniería en Fabricación y Diseño Industrial", "15441", "Viña del Mar", 500, 836.65, 533.95, 20, 4],
  ["Ingeniería en Informática", "15462", "Viña del Mar", 500, 863.05, 651.8, 70, 14],
  ["Ingeniería en Informática", "15562", "Concepción", 500, 834.25, 549.05, 50, 10],
  ["Ingeniería en Mantenimiento Industrial", "15440", "Viña del Mar", 500, 798.9, 623.75, 35, 7],
  ["Ingeniería en Mantenimiento Industrial", "15540", "Concepción", 500, 766.85, 633.5, 15, 3],
  ["Ingeniería en Prevención de Riesgos Laborales y Ambientales", "15474", "Viña del Mar", 500, 773.9, 601.85, 15, 3],
  ["Ingeniería en Prevención de Riesgos Laborales y Ambientales", "15574", "Concepción", 500, 719.55, 507.9, 15, 3],
  ["Licenciatura en Astrofísica", "15103", "Valparaíso (Casa Central)", 600, 928.7, 723.45, 25, 3],
  ["Licenciatura en Astrofísica", "15303", "Santiago (San Joaquín)", 600, 953.75, 748.55, 30, 3],
  ["Licenciatura en Física", "15102", "Valparaíso (Casa Central)", 600, 827.65, 683.8, 15, 3],
  ["Licenciatura en Física", "15302", "Santiago (San Joaquín)", 600, 864.15, 715.65, 15, 3],
];

const uchileRows: readonly [codigoDemre: string, facultad: string, carrera: string, primerMatriculado: number,
  ultimoSeleccionado: number, ultimoMatriculado: number, requisito?: "M2" | "Especial"][] = [
  ["11001", "Arquitectura y Urbanismo", "Arquitectura", 905.0, 741.0, 741.0, "M2"],
  ["11005", "Arquitectura y Urbanismo", "Diseño", 871.15, 714.8, 714.8],
  ["11062", "Arquitectura y Urbanismo", "Geografía", 909.4, 647.25, 646.38],
  ["11003", "Artes", "Actuación Teatral", 875.5, 556.35, 551.0, "Especial"],
  ["11011", "Artes", "Artes Visuales", 949.0, 653.55, 647.05],
  ["11508", "Artes", "Danza", 904.6, 751.4, 747.9, "Especial"],
  ["11004", "Artes", "Diseño Teatral", 887.4, 644.1, 545.95],
  ["11524", "Artes", "Ingeniería en Sonido", 892.3, 799.4, 799.4, "M2"],
  ["11017", "Artes", "Teoría de la Música", 874.3, 696.95, 614.85],
  ["11097", "Artes", "Composición", 879.9, 679.1, 679.1],
  ["11016", "Artes", "Teoría e Historia del Arte", 814.15, 582.25, 513.6],
  ["11029", "Ciencias", "Biología con mención en Medio Ambiente", 847.05, 680.85, 680.85, "M2"],
  ["11039", "Ciencias", "Ingeniería en Biotecnología Molecular", 901.1, 805.55, 802.0, "M2"],
  ["11032", "Ciencias", "Lic. en Ciencias mención Biología", 842.05, 672.35, 672.35, "M2"],
  ["11033", "Ciencias", "Lic. en Ciencias mención Física", 872.8, 717.4, 680.5, "M2"],
  ["11034", "Ciencias", "Lic. en Ciencias mención Matemáticas", 831.1, 612.5, 609.2, "M2"],
  ["11036", "Ciencias", "Lic. en Ciencias mención Química", 722.05, 575.15, 550.05, "M2"],
  ["11521", "Ciencias", "Ped. en Ed. Media en Biología y Química", 788.5, 503.55, 503.55, "M2"],
  ["11028", "Ciencias", "Ped. en Ed. Media en Matemáticas y Física", 886.95, 660.85, 656.55, "M2"],
  ["11038", "Ciencias", "Química Ambiental", 803.15, 588.6, 588.6, "M2"],
  ["11020", "Ciencias Agronómicas y Ambientales", "Ingeniería Agronómica", 941.7, 687.0, 687.0],
  ["11024", "Ciencias Agronómicas y Ambientales", "Ing. en Recursos Naturales Renovables", 867.55, 608.4, 608.4, "M2"],
  ["11045", "Ciencias Físicas y Matemáticas", "Ingeniería y Ciencias Plan Común", 966.35, 833.85, 832.4, "M2"],
  ["11527", "Ciencias Forestales", "Ingeniería en Recursos Hídricos", 842.1, 509.0, 509.0, "M2"],
  ["11021", "Ciencias Forestales", "Ingeniería Forestal", 811.6, 484.45, 489.35],
  ["11030", "Ciencias Químicas y Farmacéuticas", "Bioquímica", 881.7, 800.2, 798.6, "M2"],
  ["11031", "Ciencias Químicas y Farmacéuticas", "Ingeniería en Alimentos", 845.4, 650.9, 650.9, "M2"],
  ["11035", "Ciencias Químicas y Farmacéuticas", "Química", 909.0, 717.4, 717.4, "M2"],
  ["11037", "Ciencias Químicas y Farmacéuticas", "Química y Farmacia", 909.7, 809.1, 807.6, "M2"],
  ["11060", "Ciencias Sociales", "Antropología – Arqueología", 944.75, 764.8, 760.1],
  ["11522", "Ciencias Sociales", "Pedagogía en Educación Parvularia", 818.45, 681.5, 674.95],
  ["11069", "Ciencias Sociales", "Psicología", 932.75, 866.55, 865.55],
  ["11070", "Ciencias Sociales", "Sociología", 942.2, 725.65, 713.8],
  ["11520", "Ciencias Sociales", "Trabajo Social", 858.85, 690.25, 662.7],
  ["11528", "Ciencias Sociales", "Pedagogía en Educación Física", 858.35, 685.15, 675.65],
  ["11529", "Ciencias Sociales", "Pedagogía en Educación Especial", 821.6, 633.8, 618.8],
  ["11022", "Ciencias Veterinarias y Pecuarias", "Medicina Veterinaria", 909.7, 775.3, 770.95],
  ["11090", "Comunicación e Imagen", "Cine y Televisión", 925.1, 760.65, 760.65],
  ["11068", "Comunicación e Imagen", "Periodismo", 948.45, 762.75, 762.75],
  ["11055", "Derecho", "Derecho", 982.75, 851.2, 851.2],
  ["11026", "Economía y Negocios", "Contador Auditor", 894.35, 775.55, 775.55, "M2"],
  ["11027", "Economía y Negocios", "Ing. en Información y Control de Gestión", 912.75, 786.35, 786.35, "M2"],
  ["11042", "Economía y Negocios", "Ingeniería Comercial", 961.7, 829.6, 829.6, "M2"],
  ["11525", "Filosofía y Humanidades", "Estudios Internacionales", 940.55, 869.15, 869.15],
  ["11061", "Filosofía y Humanidades", "Filosofía", 896.45, 491.25, 494.4],
  ["11063", "Filosofía y Humanidades", "Historia", 931.5, 701.7, 694.1],
  ["11072", "Filosofía y Humanidades", "Lingüística y Literatura", 923.3, 625.2, 625.2],
  ["11065", "Filosofía y Humanidades", "Lingüística y Literatura Inglesas", 910.2, 564.9, 512.55],
  ["11523", "Filosofía y Humanidades", "Pedagogía en Educación Básica", 847.4, 709.45, 709.45],
  ["11040", "Gobierno", "Administración Pública", 935.7, 774.2, 772.4],
  ["11526", "Gobierno", "Ciencia Política", 914.3, 816.4, 815.4],
  ["11080", "Medicina", "Enfermería", 893.2, 781.4, 772.85],
  ["11081", "Medicina", "Fonoaudiología", 865.75, 639.3, 640.35],
  ["11082", "Medicina", "Kinesiología", 895.0, 766.0, 762.65],
  ["11083", "Medicina", "Medicina", 979.6, 931.15, 930.4],
  ["11084", "Medicina", "Nutrición y Dietética", 877.1, 700.3, 684.5],
  ["11085", "Medicina", "Obstetricia y Puericultura", 850.75, 758.35, 724.85],
  ["11086", "Medicina", "Tecnología Médica", 917.55, 794.35, 787.6],
  ["11087", "Medicina", "Terapia Ocupacional", 836.4, 693.8, 693.8],
  ["11095", "Odontología", "Odontología", 878.75, 810.7, 806.65],
  ["11078", "Bachillerato", "Programa Académico de Bachillerato", 954.15, 836.1, 833.35],
];

const uaiRows: readonly [carrera: string, primerSeleccionado: number, promedioPonderado: number,
  promedioLectoraM1: number, cortePonderado: number, convocados: number][] = [
  ["Ingeniería Comercial", 938.8, 850.7, 834.7, 811.4, 465],
  ["Bachillerato de Ingeniería Comercial", 824.9, 786.1, 785.7, 768.0, 130],
  ["International Management", 968.2, 920.7, 882.4, 892.5, 25],
  ["Ingeniería en Negocios y Tecnología", 938.8, 829.4, 820.1, 794.9, 32],
  ["Doble Título Ingeniería Comercial + Sociología", 895.6, 813.2, 810.3, 778.4, 35],
  ["Doble Título Arquitectura + Ingeniería Civil Industrial", 961.3, 849.1, 846.8, 800.7, 35],
  ["Ingeniería Civil (Plan Común)", 952.55, 857.9, 855.6, 815.0, 422],
  ["Bachillerato de Ingeniería Civil", 921.5, 815.9, 813.6, 792.1, 75],
  ["Ingeniería en Computer Science", 876.5, 788.5, 815.1, 756.8, 35],
  ["Derecho", 881.5, 803.6, 762.4, 768.7, 154],
  ["Doble Grado Derecho + Ingeniería Comercial", 936.2, 870.2, 864.4, 842.6, 30],
  ["Psicología", 914.05, 787.3, 776.1, 746.0, 103],
  ["Comunicación Estratégica + Periodismo", 876.4, 752.0, 729.8, 697.9, 38],
];

const ucSource = 'https://admision.uc.cl/htdocs/content/uploads/2021/12/Puntajes-Ultimos-Matriculados-2026.pdf';
const ucRequirements = 'https://admision.uc.cl/vias-de-admision/via-de-admision-centralizada/admision-centralizada-requisitos-de-postulacion/';
const usmSource = 'https://usm.cl/admision/admision-centralizada-paes-3/';
const usmRequirements = 'https://usm.cl/admision/admision-centralizada-paes/';
const uchileSource = 'https://uchile.cl/u225809';
const uaiSource = 'https://www.uai.cl/admision/ponderaciones-y-puntajes/puntajes';
const universityNames = {
  UC: 'Pontificia Universidad Católica de Chile',
  USM: 'Universidad Técnica Federico Santa María',
  UChile: 'Universidad de Chile',
  UAI: 'Universidad Adolfo Ibáñez',
};
const ucM2 = new Set([
  'Astronomía', 'College Ciencias Naturales y Matemáticas', 'Estadística', 'Física', 'Ingeniería',
  'Ingeniería Comercial', 'Ingeniería en Recursos Naturales', 'Licenciatura en Ingeniería en Ciencia de Datos',
  'Licenciatura en Ingeniería en Ciencia de la Computación', 'Matemática', 'Pedagogía en Educación Media en Matemática',
]);
const ucSpecialExam = new Set(['Actuación', 'Música', 'Licenciatura en Interpretación Musical']);
const legacyUsmNames: Record<string, string> = {
  'Ingeniería Civil Plan Común': 'Ingeniería Civil (Plan Común)',
  'Ingeniería Civil Industrial': 'Ingeniería Civil Industrial',
  'Ingeniería Comercial': 'Ingeniería Comercial',
};

type OfficialProgram = Pick<AdmissionReference, 'carrera' | 'sede' | 'codigoDemre' | 'resultados'
  | 'facultad' | 'exigeM2' | 'exigePruebaEspecial' | 'fuenteRequisitos'>;

function mergeOfficial(sigla: keyof typeof universityNames, program: OfficialProgram, previous?: AdmissionReference): AdmissionReference {
  return {
    ponderaciones: { nem: null, ranking: null, lectora: null, m1: null, m2: null, ciencias: null, historia: null },
    cortes: {},
    fuente: null,
    ...previous,
    ...program,
    universidad: universityNames[sigla],
    sigla,
    fuenteTipo: 'oficial',
    clavePonderaciones: previous && [sigla, previous.carrera, previous.sede].join('|'),
  };
}

function ucResult(vacantes: number, ultimoMatriculado: number): ResultadoAdmision {
  return { fuente: ucSource, vacantes, tipoVacantes: 'ocupadas', ultimoMatriculado };
}

const ucReferences = ucRows.map(([carrera, vac26, mat26, vac25, mat25, vac24, mat24, vac23, mat23]) =>
  mergeOfficial('UC', {
    carrera, sede: carrera.includes('Villarrica') ? 'Villarrica' : 'Santiago', codigoDemre: null,
    exigeM2: ucM2.has(carrera), exigePruebaEspecial: ucSpecialExam.has(carrera), fuenteRequisitos: ucRequirements,
    resultados: {
      2023: ucResult(vac23, mat23),
      2024: ucResult(vac24, mat24),
      2025: ucResult(vac25, mat25),
      2026: ucResult(vac26, mat26),
    },
  }, previousReferences.find((item) => item.sigla === 'UC' && item.carrera === carrera))
);

const usmReferences = usmRows.map(([carrera, codigoDemre, sede, puntajeMinimoPostulacion, maximoSeleccion, minimoSeleccion, vacantes, vacantesComplementarias]) =>
  mergeOfficial('USM', {
    carrera, codigoDemre, sede,
    exigeM2: /^(Ingeniería|Licenciatura)/.test(carrera) && carrera !== 'Ingeniería Comercial',
    fuenteRequisitos: usmRequirements,
    resultados: { 2026: {
      fuente: usmSource, puntajeMinimoPostulacion, maximoSeleccion, minimoSeleccion,
      vacantes, vacantesComplementarias, tipoVacantes: 'DEMRE',
    } },
  }, previousReferences.find((item) => item.sigla === 'USM' && (
    (item.carrera === carrera && item.sede === sede) || item.carrera === legacyUsmNames[carrera]
  )))
);

const uchileReferences = uchileRows.map(([codigoDemre, facultad, carrera, primerMatriculado, ultimoSeleccionado, ultimoMatriculado, requisito]) =>
  mergeOfficial('UChile', {
    carrera, codigoDemre, facultad, sede: 'Santiago',
    exigeM2: requisito === 'M2', exigePruebaEspecial: requisito === 'Especial', fuenteRequisitos: uchileSource,
    resultados: { 2026: { fuente: uchileSource, primerMatriculado, ultimoSeleccionado, ultimoMatriculado } },
  }, previousReferences.find((item) => item.sigla === 'UChile' && (
    item.codigoDemre === codigoDemre || item.carrera === carrera
  )))
);

const uaiReferences = uaiRows.map(([carrera, primerSeleccionado, promedioPonderado, promedioLectoraM1, cortePonderado, convocados]) =>
  mergeOfficial('UAI', {
    carrera, sede: '', codigoDemre: null,
    resultados: { 2026: { fuente: uaiSource, primerSeleccionado, promedioPonderado, promedioLectoraM1, cortePonderado, convocados } },
  }, previousReferences.find((item) => item.sigla === 'UAI' && (
    item.carrera === carrera || (carrera === 'Ingeniería Civil (Plan Común)' && item.carrera.startsWith('Ingeniería Civil (plan común)'))
  )))
);


const nominaPreliminar2027 = 'https://demre.cl/publicaciones/pdf/2027-26-06-01-nomina-preliminar-carreras-p2027.pdf';
const ofertaDefinitiva2027 = 'https://demre.cl/publicaciones/pdf/2027-26-09-24-oferta-definitiva-carreras-p2027.pdf';
const fcfm2027 = 'https://ingenieria.uchile.cl/admision/requisitos-de-postulacion';
const derechoUchile2027 = 'https://admision.derecho.uchile.cl/';
const novedades2027 = 'https://demre.cl/noticias/2026-09-29-novedades-oferta-carreras-p2027';
const ponderacionesUai2027 = 'https://www.uai.cl/admision/ponderaciones-y-puntajes/ponderaciones';
const obrasCivilesUai = 'https://www.uai.cl/admision/carreras/ingenieria-civil-obras-civiles';
const medicinaUAndes = 'https://admision.uandes.cl/carreras/area-salud/medicina';
const admisionRegularUdp = 'https://admision.udp.cl/vias-de-admision/admision-regular/';
const psicologiaUdp = 'https://admision.udp.cl/carrera/psicologia/';

const universityNames2027 = {
  ...universityNames,
  USACH: 'Universidad de Santiago de Chile',
  UAndes: 'Universidad de los Andes',
  UDP: 'Universidad Diego Portales',
  UdeC: 'Universidad de Concepción',
};

type Admission2027Input = Partial<Omit<Admision2027, 'ponderaciones' | 'carrera'>> & {
  pesos?: readonly [nem: number | null, ranking: number | null, lectora: number | null,
    m1: number | null, m2: number | null, ciencias: number | null, historia: number | null];
};

// Arreglo del PDF «Admisión PAES Universidades Chilenas». Los campos ausentes se conservan como null.
const officialRows2027: readonly [keyof typeof universityNames2027, string, Admission2027Input?][] = [
  ['UC', 'Ingeniería Civil (Plan Común / Ingeniería)'],
  ['UC', 'Medicina', { pesos: [null, null, null, null, 0, null, 0], codigoDemre: "12058", electivaHistoriaOCiencias: false, exigeM2: false, fuenteUrl: nominaPreliminar2027, nota: 'Requisitos tomados de la Nómina Preliminar 2027.' }],
  ['UC', 'Derecho'],
  ['UC', 'Ingeniería Comercial', { pesos: [20, 20, 10, 30, 10, 10, 10], codigoDemre: "12014", electivaHistoriaOCiencias: true, exigeM2: true, puntajeMinimoPostulacion: 485, fuenteUrl: ofertaDefinitiva2027 }],
  ['UC', 'Arquitectura'],
  ['UC', 'Psicología'],
  ['UC', 'Enfermería'],
  ['UC', 'Odontología'],
  ['UChile', 'Ingeniería Civil (Plan Común)', { pesos: [10, 25, 10, 20, 20, 15, 0], codigoDemre: "11045", electivaHistoriaOCiencias: false, exigeM2: true, vacantes: 710, fuenteUrl: fcfm2027 }],
  ['UChile', 'Medicina'],
  ['UChile', 'Derecho', { pesos: [20, 20, 25, 10, 0, 0, 25], electivaHistoriaOCiencias: false, exigeM2: false, vacantes: 400, fuenteUrl: derechoUchile2027 }],
  ['UChile', 'Ingeniería Comercial'],
  ['UChile', 'Arquitectura'],
  ['UChile', 'Psicología'],
  ['UChile', 'Enfermería'],
  ['UChile', 'Odontología'],
  ['USM', 'Ingeniería Civil (Plan Común / especialidades principales)'],
  ['USM', 'Medicina'],
  ['USM', 'Derecho'],
  ['USM', 'Ingeniería Comercial'],
  ['USM', 'Arquitectura'],
  ['USM', 'Psicología'],
  ['USM', 'Enfermería'],
  ['USM', 'Odontología'],
  ['USACH', 'Ingeniería Civil (Plan Común / especialidades principales)'],
  ['USACH', 'Ingeniería Civil Informática Plan Común', { fuenteUrl: novedades2027 }],
  ['USACH', 'Medicina'],
  ['USACH', 'Derecho'],
  ['USACH', 'Ingeniería Comercial'],
  ['USACH', 'Arquitectura'],
  ['USACH', 'Psicología'],
  ['USACH', 'Enfermería'],
  ['USACH', 'Odontología'],
  ['UAI', 'Ingeniería Civil (Plan Común - 7 especialidades)', { pesos: [10, 25, 10, 40, 5, 10, 10], electivaHistoriaOCiencias: true, exigeM2: true, fuenteUrl: ponderacionesUai2027 }],
  ['UAI', 'Ingeniería Civil Industrial', { pesos: [10, 25, 10, 40, 5, 10, 10], electivaHistoriaOCiencias: true, exigeM2: true, fuenteUrl: ponderacionesUai2027 }],
  ['UAI', 'Ingeniería Civil en Obras Civiles', { pesos: [10, 25, 10, 40, 5, 10, 10], electivaHistoriaOCiencias: true, exigeM2: true, fuenteUrl: obrasCivilesUai }],
  ['UAI', 'Medicina'],
  ['UAI', 'Derecho', { pesos: [10, 30, 40, 10, 0, 10, 10], electivaHistoriaOCiencias: true, exigeM2: false, fuenteUrl: ponderacionesUai2027 }],
  ['UAI', 'Ingeniería Comercial', { pesos: [10, 25, 10, 45, 0, 10, 10], electivaHistoriaOCiencias: true, exigeM2: false, fuenteUrl: ponderacionesUai2027 }],
  ['UAI', 'Arquitectura'],
  ['UAI', 'Doble Título Arquitectura + Ingeniería Civil Industrial', { pesos: [10, 25, 10, 40, 5, 10, 10], electivaHistoriaOCiencias: true, exigeM2: true, fuenteUrl: ponderacionesUai2027 }],
  ['UAI', 'Psicología', { pesos: [10, 30, 30, 20, 0, 10, 10], electivaHistoriaOCiencias: true, exigeM2: false, fuenteUrl: ponderacionesUai2027 }],
  ['UAI', 'Enfermería'],
  ['UAI', 'Odontología'],
  ['UAndes', 'Ingeniería Civil (Plan Común / especialidades principales)'],
  ['UAndes', 'Medicina', { pesos: [10, 15, 20, 35, 0, 20, 0], electivaHistoriaOCiencias: false, exigeM2: false, fuenteUrl: medicinaUAndes, nota: 'La ficha oficial citada no identifica el año de las ponderaciones.' }],
  ['UAndes', 'Derecho'],
  ['UAndes', 'Ingeniería Comercial'],
  ['UAndes', 'Arquitectura'],
  ['UAndes', 'Psicología'],
  ['UAndes', 'Enfermería'],
  ['UAndes', 'Odontología'],
  ['UDP', 'Ingeniería Civil (Plan Común / especialidades principales)', { puntajeMinimoPostulacion: 500, fuenteUrl: admisionRegularUdp }],
  ['UDP', 'Medicina', { puntajeMinimoPostulacion: 650, fuenteUrl: admisionRegularUdp }],
  ['UDP', 'Derecho', { puntajeMinimoPostulacion: 600, fuenteUrl: admisionRegularUdp }],
  ['UDP', 'Ingeniería Comercial', { pesos: [10, null, 10, null, null, null, null], puntajeMinimoPostulacion: 530, fuenteUrl: admisionRegularUdp }],
  ['UDP', 'Arquitectura', { pesos: [10, null, 20, null, null, null, null], puntajeMinimoPostulacion: 500, fuenteUrl: admisionRegularUdp }],
  ['UDP', 'Psicología', { pesos: [null, 35, 25, 10, null, null, null], electivaHistoriaOCiencias: true, puntajeMinimoPostulacion: 600, fuenteUrl: psicologiaUdp }],
  ['UDP', 'Enfermería', { puntajeMinimoPostulacion: 500, fuenteUrl: admisionRegularUdp }],
  ['UDP', 'Odontología', { puntajeMinimoPostulacion: 550, fuenteUrl: admisionRegularUdp }],
  ['UdeC', 'Ingeniería Civil (Plan Común / especialidades principales)'],
  ['UdeC', 'Medicina'],
  ['UdeC', 'Derecho'],
  ['UdeC', 'Ingeniería Comercial'],
  ['UdeC', 'Arquitectura'],
  ['UdeC', 'Psicología'],
  ['UdeC', 'Enfermería'],
  ['UdeC', 'Odontología'],
];

const secondaryRows: readonly [string, string, ReferenciaSecundaria][] = [
  ['UC', 'Medicina', { codigo: '12058', ponderaciones: 'NEM 20 %, Ranking 20 %, Lectora 15 %, M1 20 %, Ciencias 25 %', vacantes: 95, minimo: '485 (Admisión 2024)', corte: '958,4 / 958,4', fuente: 'Preu Filadd, PRO Universitas y Oferta Definitiva 2024', nota: 'La Oferta Definitiva 2024 registraba 82 vacantes.' }],
  ['UC', 'Enfermería', { codigo: '12057', ponderaciones: 'NEM 20 %, Ranking 25 %, Lectora 10 %, M1 20 %, Ciencias 25 %', fuente: 'Preu Filadd y PocketNote' }],
  ['UC', 'Arquitectura', { ponderaciones: 'NEM 20 %, Ranking 20 %, Lectora 15 %, M1 35 %, Historia o Ciencias 10 %', vacantes: 60, minimo: '485', corte: '855,2 / 855,2', fuente: 'PRO Universitas y Oferta Definitiva 2024', nota: 'La oferta de 2024 consignaba estas mismas ponderaciones, mínimo 485 y columnas de vacantes 66 / 70.' }],
  ['UC', 'Ingeniería', { codigo: '12039', corte: '— / 898,10', fuente: 'PocketNote y Preu M30M' }],
  ['UC', 'Derecho', { codigo: '12021', corte: '872,35 (año sin confirmar)', fuente: 'PocketNote y Preu Filadd', nota: 'Filadd lo titula «2027». El PDF advierte que la selección 2027 todavía estaba pendiente.' }],
  ['UChile', 'Medicina', { codigo: '11083', ponderaciones: 'NEM 10 %, Ranking 20 %', vacantes: 190, corte: '931,2 / 930,4', fuente: 'PocketNote y PRO Universitas' }],
  ['UChile', 'Ingeniería Civil (Plan Común)', { codigo: '11045', corte: '833,85 / 832,40', fuente: 'Preu M30M' }],
  ['UChile', 'Arquitectura', { corte: '741,0', fuente: 'PRO Universitas' }],
  ['USM', 'Arquitectura', { corte: '748,3 (sede sin especificar)', fuente: 'PRO Universitas' }],
  ['USACH', 'Medicina', { ponderaciones: 'NEM 10 %, Ranking 40 %', vacantes: 40, corte: '939,4 / 937,8', fuente: 'PRO Universitas' }],
  ['USACH', 'Arquitectura', { corte: '731,7', fuente: 'PRO Universitas' }],
  ['UAndes', 'Medicina', { ponderaciones: 'NEM 10 %, Ranking 15 %', vacantes: 72, corte: '944,0 / 943,8', fuente: 'PRO Universitas', nota: 'Para Bachillerato de Medicina, la misma fuente cita 100 vacantes, NEM 10 %, Ranking 15 % y corte 905,6.' }],
  ['UDP', 'Medicina', { ponderaciones: 'NEM 10 %, Ranking 20 %', vacantes: 65, corte: '930,9 / 930,9', fuente: 'PRO Universitas' }],
  ['UdeC', 'Medicina', { ponderaciones: 'NEM 15 %, Ranking 25 %', vacantes: 100, corte: '953,2 / 952,2', fuente: 'PRO Universitas' }],
  ['UdeC', 'Arquitectura', { corte: '747,9', fuente: 'PRO Universitas' }],
];

const existingNames2027: Record<string, string> = {
  'UC|Ingeniería Civil (Plan Común / Ingeniería)': 'Ingeniería',
  'UAI|Ingeniería Civil (Plan Común - 7 especialidades)': 'Ingeniería Civil (Plan Común)',
};

const historicalReferences: AdmissionReference[] = [
  ...ucReferences,
  ...uchileReferences,
  ...usmReferences,
  ...uaiReferences,
  ...previousReferences.filter((item) => !(item.sigla in universityNames)),
];

const additions2027: AdmissionReference[] = [];
const updates2027 = new Map<AdmissionReference, AdmissionReference>();

for (const [sigla, nombrePdf, record = {}] of officialRows2027) {
  const carrera = existingNames2027[`${sigla}|${nombrePdf}`] ?? nombrePdf;
  const matches = historicalReferences.filter((item) => item.sigla === sigla &&
    ((record.codigoDemre && item.codigoDemre === record.codigoDemre) || item.carrera === carrera));
  const previous = matches.length === 1 ? matches[0] : undefined;
  const [nem = null, ranking = null, lectora = null, m1 = null, m2 = null, ciencias = null, historia = null] = record.pesos ?? [];
  const ponderaciones = { nem, ranking, lectora, m1, m2, ciencias, historia };
  const item: AdmissionReference = {
    ...(previous ?? {
      sigla, universidad: universityNames2027[sigla], carrera, sede: '', codigoDemre: null,
      ponderaciones: { nem: null, ranking: null, lectora: null, m1: null, m2: null, ciencias: null, historia: null },
      cortes: {}, fuente: null, fuenteTipo: 'referencia', soloAdmision2027: true,
    }),
    admision2027: {
      carrera: nombrePdf, codigoDemre: record.codigoDemre ?? null, ponderaciones,
      electivaHistoriaOCiencias: record.electivaHistoriaOCiencias ?? null,
      exigeM2: record.exigeM2 ?? null, vacantes: record.vacantes ?? null,
      puntajeMinimoPostulacion: record.puntajeMinimoPostulacion ?? null,
      fuenteUrl: record.fuenteUrl ?? null, nota: record.nota,
    },
    referenciaPdf: secondaryRows.find(([university, program]) => university === sigla && program === carrera)?.[2],
  };
  if (previous) updates2027.set(previous, item);
  else additions2027.push(item);
}

export const admissionReferences: AdmissionReference[] = [
  ...historicalReferences.map((item) => updates2027.get(item) ?? item),
  ...additions2027,
];
