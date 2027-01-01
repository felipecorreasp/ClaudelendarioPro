import { createContext } from 'react';
import type { HelpSectionId } from './HelpButton';

export const TutorialSession = createContext<{
  topic: HelpSectionId | null;
  open: (topic: HelpSectionId, trigger: HTMLButtonElement) => void;
} | null>(null);
