import { createContext, use } from 'react';
import type { LogPrefill } from './LogSheet';
import type { TreinoTarget } from './Treino';

// The app-wide panels any screen can open. Kept apart from overlays.tsx so the panels themselves can
// open each other (lesson → topic → review → flashcard) without importing in circles.

export interface CardPrefill { topicId?: string; subjectId?: string; front?: string; back?: string }

export interface Overlays {
  openLesson: (id: string) => void;
  openTopic: (id: string) => void;
  openReview: (topicId: string) => void;
  openCard: (prefill: CardPrefill) => void;
  openSearch: () => void;
  openLog: (prefill?: LogPrefill) => void;
  openTreino: (target: TreinoTarget) => void;
}

const nothing = () => {};
export const OverlayContext = createContext<Overlays>({
  openLesson: nothing, openTopic: nothing, openReview: nothing, openCard: nothing, openSearch: nothing, openLog: nothing, openTreino: nothing,
});
export const useOverlays = () => use(OverlayContext);
