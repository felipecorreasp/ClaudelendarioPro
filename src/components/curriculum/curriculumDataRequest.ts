import { createContext } from 'react';

export type CurriculumDataAction = 'import' | 'export';
export const CurriculumDataRequest = createContext<CurriculumDataAction | null>(null);
