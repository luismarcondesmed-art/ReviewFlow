import { lazy } from 'react';

// --- Lazy Loaded Views for Performance ---
export const EditReviewHistoryModal = lazy(() => import('../modals/EditReviewHistoryModal').then(module => ({ default: module.EditReviewHistoryModal })));
export const EditTopicModal = lazy(() => import('../modals/EditTopicModal').then(module => ({ default: module.EditTopicModal })));
export const OptimizationInfoModal = lazy(() => import('../modals/OptimizationInfoModal').then(module => ({ default: module.OptimizationInfoModal })));
export const OptimizationResultModal = lazy(() => import('../modals/OptimizationResultModal').then(module => ({ default: module.OptimizationResultModal })));
export const ReviewModal = lazy(() => import('../modals/ReviewModal').then(module => ({ default: module.ReviewModal })));
export const SettingsModal = lazy(() => import('../modals/SettingsModal').then(module => ({ default: module.SettingsModal })));
export const SimuladoModal = lazy(() => import('../modals/SimuladoModal').then(module => ({ default: module.SimuladoModal })));
export const SupportModal = lazy(() => import('../modals/SupportModal').then(module => ({ default: module.SupportModal })));
export const SyncAdModal = lazy(() => import('../modals/SyncAdModal').then(module => ({ default: module.SyncAdModal })));
export const TutorialModal = lazy(() => import('../modals/TutorialModal').then(module => ({ default: module.TutorialModal })));
// Warm the dialogs used in daily study once the app is idle.
export const preloadDailyModals = () => { void import('../modals/ReviewModal'); void import('../modals/EditTopicModal'); };
export const HubView = lazy(() => import('../views/view-hub').then(module => ({ default: module.HubView })));
export const CalendarView = lazy(() => import('../views/view-calendar').then(module => ({ default: module.CalendarView })));
export const DatabaseView = lazy(() => import('../views/view-database').then(module => ({ default: module.DatabaseView })));
export const SimuladosView = lazy(() => import('../views/view-simulados').then(module => ({ default: module.SimuladosView })));
export const CronogramaView = lazy(() => import('../views/view-cronograma').then(module => ({ default: module.CronogramaView })));
export const StatsView = lazy(() => import('../views/view-stats').then(module => ({ default: module.StatsView })));
export const LandingView = lazy(() => import('../views/view-landing').then(module => ({ default: module.LandingView })));

export const NotesView = lazy(() => import('../views/view-notes').then(module => ({ default: module.NotesView })));
export const AssistantView = lazy(() => import('../views/view-assistant').then(module => ({ default: module.AssistantView })));
