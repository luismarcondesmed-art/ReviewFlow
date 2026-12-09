import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { toast } from 'sonner';
import type { Topic, UserConfig } from '../types';
import { getLevelInfo, getTodayStr, optimizeSchedule, triggerConfetti } from '../utils';
import { applyAccent } from '../utils/accent';
import { applyBackground, backgroundIsDark, validBackground } from '../utils/background';
import { NotificationService } from '../services/notificationService';

export type ThemeMode = 'light' | 'dark' | 'system';

/** Theme, surface style, accent and custom background on <html>. */
export function useTheme(config: UserConfig) {
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => (localStorage.getItem('theme') as ThemeMode) || 'system');
  useEffect(() => {
    const isDark = validBackground(config.backgroundColor)
      ? backgroundIsDark(config.backgroundColor)
      : themeMode === 'dark' || (themeMode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    applyBackground(config.backgroundColor);
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('theme', themeMode);
  }, [themeMode, config.backgroundColor]);
  useEffect(() => { document.documentElement.dataset.surface = config.surfaceStyle || 'mica'; }, [config.surfaceStyle]);
  useEffect(() => { applyAccent(); }, []);
  return [themeMode, setThemeMode] as const;
}

type InstallPromptEvent = Event & { prompt: () => void; userChoice: Promise<{ outcome: string }> };

/** Captures the browser's install prompt so Settings can offer "Install app". */
export function usePwaInstall() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  useEffect(() => {
    const handler = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);
  const install = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') setInstallPrompt(null);
  };
  return { installPrompt, install };
}

/** Pending reviews on the installed app's icon, plus local reminders. */
export function useStudyReminders(topics: Topic[], config: UserConfig) {
  useEffect(() => {
    const today = getTodayStr();
    const pending = topics.reduce((sum, t) => t.deleted ? sum : sum + t.reviews.filter(r => r.date <= today && !r.done).length, 0);
    const nav = navigator as Navigator & { setAppBadge?: (count: number) => Promise<void> };
    nav.setAppBadge?.(pending).catch(() => {});
  }, [topics]);
  useEffect(() => {
    NotificationService.getInstance().startService(config);
    return () => NotificationService.getInstance().stopService();
  }, [config]);
}

/** +50 XP once per calendar day. */
export function useDailyBonus(loaded: boolean, setConfig: Dispatch<SetStateAction<UserConfig>>) {
  useEffect(() => {
    if (!loaded) return;
    const today = getTodayStr();
    if (localStorage.getItem('reviewflow_last_login') === today) return;
    localStorage.setItem('reviewflow_last_login', today);
    setConfig(prev => ({ ...prev, bonusXP: (prev.bonusXP || 0) + 50 }));
    // No cleanup: the localStorage guard already makes this run once per day (also under StrictMode).
    window.setTimeout(() => {
      triggerConfetti();
      toast.success('+50 XP!', { description: 'Bônus de login diário!' });
    }, 1000);
  }, [loaded]);
}

/** Celebrates level ups; level drops (other account, cleared data) only move the baseline. */
export function useLevelUpCelebration(totalXP: number, loaded: boolean, syncKey: string) {
  const previousLevel = useRef(1);
  const baselineSet = useRef(false);
  useEffect(() => { baselineSet.current = false; }, [syncKey]);
  useEffect(() => {
    if (!loaded) return;
    const level = getLevelInfo(totalXP).level;
    if (!baselineSet.current) { previousLevel.current = level; baselineSet.current = true; return; }
    if (level > previousLevel.current) {
      triggerConfetti();
      toast.success(`Nível ${level} Alcançado!`, { description: 'Parabéns pela sua dedicação! Continue assim.', icon: '🎉' });
    }
    previousLevel.current = level;
  }, [totalXP, loaded, syncKey]);
}

/** Premium: rebalances the review agenda once a day. */
export function useAutoOptimize(active: boolean, topics: Topic[], config: UserConfig, setTopics: Dispatch<SetStateAction<Topic[]>>, setConfig: Dispatch<SetStateAction<UserConfig>>) {
  useEffect(() => {
    if (!active || !config.isPremium || !config.autoOptimize) return;
    const today = getTodayStr();
    if (config.lastAutoOptimization === today) return;
    const result = optimizeSchedule(topics, config);
    if (result.changes.length > 0) {
      setTopics(result.topics);
      toast.success('Agenda otimizada automaticamente!', { description: `${result.changes.length} revisões ajustadas.` });
    }
    setConfig(prev => ({ ...prev, lastAutoOptimization: today }));
  }, [active, config.isPremium, config.autoOptimize, config.lastAutoOptimization]);
}
