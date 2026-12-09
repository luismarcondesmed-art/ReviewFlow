import { AppShell,type StudyTool,type WorkspaceView } from './components/AppShell';
import { validateBackup } from './services/backup';
import { withNextFSRSReview } from './services/fsrsService';
import { updateDifficultyFlags,updateTopicSchedule } from './services/topicEditing';
import { applyAccent } from './utils/accent';
import { WorkspaceActions, type WorkspaceAction, planTopic, viewFromHash } from './services/workspace';
import { safeNotionURL } from './utils/notion';
import { localStore } from './services/localStore';
import { applyBackground,backgroundIsDark,validBackground } from './utils/background';

import {
Activity,
AlertCircle,
ArrowLeft,
Plus,Search,
X
} from 'lucide-react';
import React,{ Suspense,lazy,useCallback,useEffect,useMemo,useRef,useState } from 'react';
import { Toaster,toast } from 'sonner';
import { UserStatsDropdown } from './components';
import { useSync,useVibration } from './hooks';
import { MountWhenOpened } from './components/MountWhenOpened';
import { NotificationService } from './services/notificationService';
import {
AreaType,
ImportanceType,
Simulado,
Topic
} from './types';
import {
OptimizationChange,
calculateNextLoad,
calculateStreak,
generateId,generateSmartSchedule,
getLevelInfo,
getTodayStr,
optimizeSchedule,
triggerConfetti
} from './utils';

// --- Lazy Loaded Views for Performance ---
const EditReviewHistoryModal = lazy(() => import('./modals/EditReviewHistoryModal').then(module => ({ default: module.EditReviewHistoryModal })));
const EditTopicModal = lazy(() => import('./modals/EditTopicModal').then(module => ({ default: module.EditTopicModal })));
const OptimizationInfoModal = lazy(() => import('./modals/OptimizationInfoModal').then(module => ({ default: module.OptimizationInfoModal })));
const OptimizationResultModal = lazy(() => import('./modals/OptimizationResultModal').then(module => ({ default: module.OptimizationResultModal })));
const ReviewModal = lazy(() => import('./modals/ReviewModal').then(module => ({ default: module.ReviewModal })));
const SettingsModal = lazy(() => import('./modals/SettingsModal').then(module => ({ default: module.SettingsModal })));
const SimuladoModal = lazy(() => import('./modals/SimuladoModal').then(module => ({ default: module.SimuladoModal })));
const SupportModal = lazy(() => import('./modals/SupportModal').then(module => ({ default: module.SupportModal })));
const SyncAdModal = lazy(() => import('./modals/SyncAdModal').then(module => ({ default: module.SyncAdModal })));
const TutorialModal = lazy(() => import('./modals/TutorialModal').then(module => ({ default: module.TutorialModal })));
// Warm the dialogs used in daily study once the app is idle.
const preloadDailyModals = () => { void import('./modals/ReviewModal'); void import('./modals/EditTopicModal'); };
const HubView = lazy(() => import('./views/view-hub').then(module => ({ default: module.HubView })));
const CalendarView = lazy(() => import('./views/view-calendar').then(module => ({ default: module.CalendarView })));
const DatabaseView = lazy(() => import('./views/view-database').then(module => ({ default: module.DatabaseView })));
const SimuladosView = lazy(() => import('./views/view-simulados').then(module => ({ default: module.SimuladosView })));
const CronogramaView = lazy(() => import('./views/view-cronograma').then(module => ({ default: module.CronogramaView })));
const StatsView = lazy(() => import('./views/view-stats').then(module => ({ default: module.StatsView })));
const LandingView = lazy(() => import('./views/view-landing').then(module => ({ default: module.LandingView })));

const NotesView = lazy(() => import('./views/view-notes').then(module => ({ default: module.NotesView })));
const AssistantView = lazy(() => import('./views/view-assistant').then(module => ({ default: module.AssistantView })));

// --- Loading Skeleton ---
const LoadingSpinner = () => (
    <div className="flex flex-col h-full w-full items-center justify-center p-10 gap-4 animate-fade-in">
        <div className="relative">
            <div className="w-12 h-12 rounded-full border-4 border-slate-100 dark:border-white/10"></div>
            <div className="absolute top-0 left-0 w-12 h-12 rounded-full border-4 border-slate-500 border-t-transparent animate-spin"></div>
        </div>
        <span className="text-xs font-bold text-slate-400 uppercase tracking-widest animate-pulse">Carregando</span>
    </div>
);

// --- Error Boundary ---
class ErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean, error: Error | null}> {
    constructor(props: {children: React.ReactNode}) {
        super(props);
        this.state = { hasError: false, error: null };
    }
    static getDerivedStateFromError(error: Error) {
        return { hasError: true, error };
    }
    componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
        console.error("Uncaught error:", error, errorInfo);
    }
    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen bg-slate-50 dark:bg-[#141415] flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-900 p-8 rounded-3xl shadow-xl max-w-md w-full text-center border border-red-100 dark:border-red-900/30">
                        <AlertCircle size={48} className="text-red-500 mx-auto mb-4" />
                        <h1 className="text-2xl font-black text-slate-800 dark:text-slate-200 mb-2">Ops, algo deu errado!</h1>
                        <p className="text-slate-500 dark:text-slate-400 mb-6 text-sm">
                            Ocorreu um erro inesperado. Seus dados locais foram mantidos. Tente recarregar ou exporte uma cópia para recuperação.
                        </p>
                        <div className="flex flex-col gap-3">
                            <button 
                                onClick={() => window.location.reload()} 
                                className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700 transition-colors"
                            >
                                Recarregar Página
                            </button>
                            <button 
                                onClick={async () => {
                                    try {
                                        const raw = await localStore.exportAll();
                                        const url = URL.createObjectURL(new Blob([JSON.stringify({ recoveryVersion: 1, raw }, null, 2)], { type: 'application/json' }));
                                        const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'reviewflow-recuperacao.json'; anchor.click(); URL.revokeObjectURL(url);
                                    } catch { window.alert('Não foi possível exportar. Mantenha esta aba aberta para recuperar os dados.'); }
                                }} 
                                className="w-full bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 font-bold py-3 rounded-xl hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors"
                            >
                                Exportar cópia para recuperação
                            </button>
                        </div>
                        {this.state.error && (
                            <div className="mt-6 p-3 bg-slate-100 dark:bg-black/50 rounded-lg text-left overflow-auto max-h-32">
                                <p className="text-xs font-mono text-slate-600 dark:text-slate-400 break-all">
                                    {this.state.error.toString()}
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}

function AppContent() {
    const { topics, setTopics, simulados, setSimulados, config, setConfig, scheduleProgress, setScheduleProgress, dailyNotes, setDailyNotes, loaded, status, syncKey, setSyncKey, syncNow, syncError, userRole, lastSyncAt, syncIntervalMs } = useSync();
    const vibration = useVibration();
    
    // UI State
    const [hasStarted, setHasStarted] = useState(() => localStorage.getItem('reviewflow_has_started') === 'true');
    const [landingView, setLandingView] = useState<'main' | 'privacy' | 'terms'>('main');
    const [view, updateView] = useState<WorkspaceView>(() => viewFromHash(location.hash));
    const [assistantTopicId, setAssistantTopicId] = useState<string>();
    const setView = (next: WorkspaceView) => { updateView(next); if (location.hash !== '#' + next) location.hash = next; };
    useEffect(() => {
        const changed = () => updateView(viewFromHash(location.hash));
        window.addEventListener('hashchange', changed);
        return () => window.removeEventListener('hashchange', changed);
    }, []);
    useEffect(() => {
        const idle = window.requestIdleCallback?.(preloadDailyModals) ?? window.setTimeout(preloadDailyModals, 2000);
        return () => { window.cancelIdleCallback?.(idle); window.clearTimeout(idle); };
    }, []);
    useEffect(() => { document.documentElement.dataset.surface = config.surfaceStyle || 'mica'; }, [config.surfaceStyle]);
    const [themeMode, setThemeMode] = useState<'light' | 'dark' | 'system'>(() => (localStorage.getItem('theme') as any) || 'system');
    const [homeTool, setHomeTool] = useState<{ id: StudyTool; nonce: number } | null>(null);
    
    // Initialize Notification Service
    useEffect(() => {
        if (config) {
            NotificationService.getInstance().startService(config);
        }
        return () => {
            NotificationService.getInstance().stopService();
        };
    }, [config]);

    // PWA Install State
    const [installPrompt, setInstallPrompt] = useState<any>(null);
    
    // Global Search State
    const [searchTerm, setSearchTerm] = useState('');
    const [isSearchActive, setIsSearchActive] = useState(false);
    const searchInputRef = useRef<HTMLInputElement>(null);
    
    // Filter & Sort State for HubView
    const [sortOrder, setSortOrder] = useState<string>('area');
    const [filterArea, setFilterArea] = useState<string>('all');
    

    // Modals
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editTopic, setEditTopic] = useState<Topic | null>(null);
    const [reviewData, setReviewData] = useState<{tId: string, rIdx: number} | null>(null);
    const [historyEditData, setHistoryEditData] = useState<{tId: string, rIdx: number} | null>(null);
    
    const [simuladoModalOpen, setSimuladoModalOpen] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [editingSimulado, setEditingSimulado] = useState<Simulado | null>(null);
    const [optimizationInfoOpen, setOptimizationInfoOpen] = useState(false);
    const [tutorialOpen, setTutorialOpen] = useState(false);
    useEffect(() => { if (hasStarted && !localStorage.getItem('reviewflow_tutorial_seen_v2')) setTutorialOpen(true); }, [hasStarted]);
    const closeTutorial = () => { setTutorialOpen(false); try { localStorage.setItem('reviewflow_tutorial_seen_v2', 'true'); } catch { /* Guide remains available. */ } };
    const [syncAdOpen, setSyncAdOpen] = useState(false);
    const [supportModalOpen, setSupportModalOpen] = useState(false);
    
    const [optimizationResult, setOptimizationResult] = useState<{topics: Topic[], changes: OptimizationChange[]} | null>(null);

    const handleSyncClick = () => {
        void syncNow(true);
    };
    useEffect(() => {
        setSearchTerm(''); setIsSearchActive(false);
        document.querySelector('.rf-main')?.scrollTo({ top: 0 });
    }, [view]);
    const dispatch = (action: WorkspaceAction) => {
        switch (action.type) {
            case 'navigate': setHomeTool(null); setView(action.view); break;
            case 'tool': setView(action.tool === 'notes' ? 'notes' : 'list'); setHomeTool({ id: action.tool, nonce: Date.now() }); break;
            case 'new-topic': setAddModalOpen(true); break;
            case 'new-exam': setEditingSimulado(null); setSimuladoModalOpen(true); break;
            case 'settings': setSettingsOpen(true); break;
            case 'help': setTutorialOpen(true); break;
            case 'search': setIsSearchActive(true); break;
            case 'sync': syncKey ? handleSyncClick() : setSettingsOpen(true); break;
            case 'assistant': setAssistantTopicId(action.topicId); setView('assistant'); break;
            case 'notion': {
                const topic = topics.find(t => t.id === action.topicId && !t.deleted);
                const url = safeNotionURL(topic?.notionLink || topic?.notionEmbedUrl) || safeNotionURL(config.notionHomeUrl) || 'https://www.notion.so/';
                window.open(url, '_blank', 'noopener,noreferrer'); break;
            }
            case 'plan-topic': {
                const topic = topics.find(t => t.id === action.topicId && !t.deleted);
                if (!topic) return;
                setDailyNotes(notes => planTopic(notes, getTodayStr(), topic));
                setView('list'); setHomeTool({ id: 'today', nonce: Date.now() });
                toast.success('Tema incluído no plano de hoje.'); break;
            }
        }
    };

    useEffect(() => {
        const root = window.document.documentElement;
        const isDark = validBackground(config.backgroundColor) ? backgroundIsDark(config.backgroundColor) : themeMode === 'dark' || (themeMode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
        applyBackground(config.backgroundColor);
        if (isDark) root.classList.add('dark'); else root.classList.remove('dark');
        localStorage.setItem('theme', themeMode);
    }, [themeMode, config.backgroundColor]);

    useEffect(() => { applyAccent(); }, []);

    // Focus search when activated
    useEffect(() => {
        if (isSearchActive && searchInputRef.current) {
            searchInputRef.current.focus();
        }
    }, [isSearchActive]);

    // PWA Install Prompt Listener
    useEffect(() => {
        const handler = (e: any) => {
            e.preventDefault();
            setInstallPrompt(e);
        };
        window.addEventListener('beforeinstallprompt', handler);
        return () => window.removeEventListener('beforeinstallprompt', handler);
    }, []);

    // Daily Login Bonus
    useEffect(() => {
        if (!loaded) return;
        const todayStr = getTodayStr();
        const lastLogin = localStorage.getItem('reviewflow_last_login');
        if (lastLogin !== todayStr) {
            localStorage.setItem('reviewflow_last_login', todayStr);
            setConfig(prev => ({ ...prev, bonusXP: (prev.bonusXP || 0) + 50 }));
            setTimeout(() => {
                triggerConfetti();
                toast.success('+50 XP!', { description: 'Bônus de login diário!' });
            }, 1000);
        }
    }, [loaded]);

    // PWA Badges
    useEffect(() => {
        const today = getTodayStr();
        const pending = topics.reduce((acc, t) => {
            if (t.deleted) return acc;
            return acc + t.reviews.filter(r => r.date <= today && !r.done).length;
        }, 0);
        if ('setAppBadge' in navigator) {
            (navigator as any).setAppBadge(pending).catch(() => {});
        }
    }, [topics]);

    // Auto Optimize
    useEffect(() => {
        if (loaded && hasStarted && config.isPremium && config.autoOptimize) {
            const today = getTodayStr();
            if (config.lastAutoOptimization !== today) {
                const result = optimizeSchedule(topics, config);
                if (result.changes.length > 0) {
                    setTopics(result.topics);
                    toast.success("Agenda otimizada automaticamente!", { description: `${result.changes.length} revisões ajustadas.` });
                }
                setConfig(prev => ({ ...prev, lastAutoOptimization: today }));
            }
        }
    }, [loaded, hasStarted, config?.isPremium, config?.autoOptimize, config?.lastAutoOptimization]);

    const handleInstallApp = async () => {
        if (!installPrompt) return;
        installPrompt.prompt();
        const { outcome } = await installPrompt.userChoice;
        if (outcome === 'accepted') {
            setInstallPrompt(null);
        }
    };

    const activeTopics = useMemo(() => topics.filter(t => !t.deleted), [topics]);
    const activeSimulados = useMemo(() => simulados.filter(s => !s.deleted), [simulados]);

    const filteredTopics = useMemo(() => {
        let result = activeTopics;
        
        if (filterArea !== 'all') {
            result = result.filter(t => t.area === filterArea);
        }

        if (searchTerm) {
            const lower = searchTerm.toLowerCase();
            result = result.filter(t => t.title.toLowerCase().includes(lower));
        }

        result.sort((a, b) => {
             if (sortOrder === 'date') return (b.updatedAt || 0) - (a.updatedAt || 0);
             if (sortOrder === 'priority') {
                 const pMap: any = { high: 3, medium: 2, low: 1 };
                 return (pMap[b.importance] || 1) - (pMap[a.importance] || 1);
             }
             if (sortOrder === 'questions') {
                 const getQ = (t: Topic) => t.reviews.filter(r => r.done).reduce((acc, r) => acc + r.total, 0);
                 return getQ(b) - getQ(a);
             }
             return 0;
        });
        
        return result;
    }, [activeTopics, filterArea, searchTerm, sortOrder]);

    const stats = useMemo(() => {
        const totalQ = activeTopics.reduce((acc, t) => acc + t.reviews.filter(r => r.done).reduce((s, r) => s + r.total, 0), 0);
        const totalAnswered = totalQ + activeSimulados.reduce((acc, s) => acc + (s.totalQuestions || 0), 0);
        const streak = calculateStreak(activeTopics, activeSimulados);
        const totalXP = totalAnswered * 10 + streak * 50 + (config.bonusXP || 0);
        return { totalAnswered, totalXP };
    }, [activeTopics, activeSimulados, config.bonusXP]);

    // Level up celebration
    const prevLevelRef = useRef(1);
    const hasLoadedRef = useRef(false);

    useEffect(() => {
        // Reset level tracking when account changes
        hasLoadedRef.current = false;
    }, [syncKey]);

    useEffect(() => {
        if (!loaded) return;

        const currentLevel = getLevelInfo(stats.totalXP).level;
        
        if (!hasLoadedRef.current) {
            prevLevelRef.current = currentLevel;
            hasLoadedRef.current = true;
            return;
        }

        if (currentLevel > prevLevelRef.current) {
            triggerConfetti();
            toast.success(`Nível ${currentLevel} Alcançado!`, {
                description: 'Parabéns pela sua dedicação! Continue assim.',
                icon: '🎉',
            });
            prevLevelRef.current = currentLevel;
        } else if (currentLevel < prevLevelRef.current) {
            // Se o nível caiu (ex: trocou de conta ou limpou dados), atualiza a referência
            prevLevelRef.current = currentLevel;
        }
    }, [stats.totalXP, loaded, syncKey]);

    // --- Actions ---
    const handleDeleteTopic = (id: string) => {
        const deletionTimestamp = Date.now() + 1000;
        setTopics(prev => prev.map(t => t.id === id ? { ...t, deleted: true, deletedAt: null, updatedAt: deletionTimestamp } : t));
        setEditTopic(null);
        vibration.success();
    };

    const handleDeleteSimulado = (id: string) => {
        const deletionTimestamp = Date.now() + 1000;
        setSimulados(prev => prev.map(s => s.id === id ? { ...s, deleted: true, deletedAt: null, updatedAt: deletionTimestamp } : s));
        setTopics(previous => updateDifficultyFlags(previous, simulados.filter(s => s.id !== id)));
        setSimuladoModalOpen(false);
        setEditingSimulado(null);
        vibration.success();
    };

    const handleAddTopic = (t: Topic) => {
        const newTopicId = generateId();
        const customSettings = t.customSettings || (config.customReviewIntervals?.length ? { intervals: config.customReviewIntervals, baseQuestions: t.reviews?.[0]?.targetQ || 25 } : undefined);
        const schedule = generateSmartSchedule(t.studyDate, config.examDate, t.importance, topics, newTopicId, customSettings);
        const reviews = config.useFSRS ? schedule.slice(0, 1) : schedule;
        const newTopic: Topic = { ...t, id: newTopicId, reviews: reviews, deleted: false, updatedAt: Date.now() };
        setTopics(prev => [newTopic, ...prev]);
        setAddModalOpen(false);
        vibration.success();
    };

    const handleCreateAggregatedTopic = useCallback((title: string, area: AreaType, lessons: string[], priority: ImportanceType, baseQuestions?: number, blockId?: string, tags?: string[]) => {
        const existing = topics.find(t => t.title === title && !t.deleted);
        
        if (existing) {
            const hasDifficultLesson = lessons.some(l => activeSimulados.some(s => s.difficultyLessons?.includes(l)));
            const updatedReviews = existing.reviews.map(r => {
                if (r.done) return r;
                // If it wasn't difficult before but is now, we should increase it
                // To be safe, we just recalculate
                let nextTargetQ = calculateNextLoad(existing.importance, null, r.type, null, existing.reviews[0]?.targetQ);
                if (hasDifficultLesson) nextTargetQ = Math.ceil(nextTargetQ * 1.1);
                return { ...r, targetQ: nextTargetQ };
            });

            const updated: Topic = {
                ...existing,
                linkedLessons: lessons,
                hasDifficultLesson,
                source: blockId || existing.source,
                tags: tags || existing.tags,
                reviews: updatedReviews,
                updatedAt: Date.now()
            };
            setTopics(prev => prev.map(t => t.id === existing.id ? updated : t));
            vibration.success();
            toast.success("Matéria atualizada com as novas aulas do bloco!");
        } else {
            const newTopicId = generateId();
            // Pass baseQuestions as overrideBaseQuestions to maintain AI schedule
            let reviews = generateSmartSchedule(getTodayStr(), config.examDate, priority, topics, newTopicId, undefined, baseQuestions);
            if (config.useFSRS) reviews = reviews.slice(0, 1);
            
            const hasDifficultLesson = lessons.some(l => activeSimulados.some(s => s.difficultyLessons?.includes(l)));
            if (hasDifficultLesson) {
                reviews = reviews.map(r => ({ ...r, targetQ: Math.ceil(r.targetQ * 1.1) }));
            }

            const newTopic: Topic = {
                id: newTopicId,
                title,
                area,
                subarea: tags && tags.length > 0 ? tags[0] : 'Cronograma',
                importance: priority,
                studyDate: getTodayStr(),
                reviews,
                linkedLessons: lessons,
                hasDifficultLesson,
                source: blockId,
                tags: tags,
                deleted: false,
                updatedAt: Date.now()
            };
            setTopics(prev => [newTopic, ...prev]);
            triggerConfetti();
            vibration.success();
        }
    }, [topics, config.examDate, config.useFSRS, activeSimulados]);

    const handleUpdateTopic = (updated: Topic) => {
        setTopics(previous => previous.map(topic => topic.id === updated.id ? updateTopicSchedule(topic, updated, config, previous) : topic));
        vibration.success();
    };

    const handleReviewSubmit = (data: { correct: number; total: number; difficulty: string; timeSpent?: number }) => {
        if (!reviewData) return;
        const { correct, total, difficulty, timeSpent } = data;
        if (!Number.isInteger(total) || total <= 0 || !Number.isInteger(correct) || correct < 0 || correct > total) {
            toast.error('Informe um total positivo e acertos entre zero e o total de questões.');
            return;
        }
        setTopics(prev => prev.map(t => {
            if (t.id !== reviewData.tId) return t;
            if (!t.reviews[reviewData.rIdx] || t.reviews[reviewData.rIdx].done) return t;
            const newReviews = [...t.reviews];
            const acc = total > 0 ? Math.round((correct/total)*100) : 0;
            
            newReviews[reviewData.rIdx] = { 
                ...newReviews[reviewData.rIdx], 
                done: true, 
                correct, 
                total, 
                difficulty: difficulty as any, 
                completedAt: new Date().toISOString(),
                timeSpent
            };
            
            if (config.useFSRS) {
                const targetQ = calculateNextLoad(t.importance, difficulty, 'extra', acc / 100, newReviews[0].targetQ);
                return withNextFSRSReview({ ...t, reviews: newReviews, updatedAt: Date.now() }, config, targetQ);
            } else if (reviewData.rIdx + 1 < newReviews.length) {
                const baseQ = t.reviews[0].targetQ;
                const hasDifficultLesson = t.linkedLessons?.some(l => activeSimulados.some(s => s.difficultyLessons?.includes(l)));
                let nextTargetQ = calculateNextLoad(t.importance, difficulty, newReviews[reviewData.rIdx+1].type, acc/100, baseQ);
                if (hasDifficultLesson) nextTargetQ = Math.ceil(nextTargetQ * 1.1);
                newReviews[reviewData.rIdx+1].targetQ = nextTargetQ;
            }
            return { ...t, reviews: newReviews, updatedAt: Date.now() };
        }));
        setReviewData(null);
        vibration.complete();
        triggerConfetti();
        toast.success(`+${total * 10} XP!`, { description: 'Revisão concluída com sucesso!' });
    };

    const handleQuickCompleteReview = (topicId: string, reviewIdx: number) => {
        setTopics(prev => prev.map(t => {
            if (t.id !== topicId) return t;
            const newReviews = [...t.reviews];
            const r = newReviews[reviewIdx];
            if (!r || r.done) return t;
            const targetQ = r.targetQ || 10;
            newReviews[reviewIdx] = {
                ...r,
                done: true,
                correct: targetQ,
                total: targetQ,
                difficulty: 'medium' as any,
                completedAt: new Date().toISOString()
            };
            const updated = { ...t, reviews: newReviews, updatedAt: Date.now() };
            return config.useFSRS ? withNextFSRSReview(updated, config, targetQ) : updated;
        }));
        vibration.success();
        triggerConfetti();
        toast.success("Revisão concluída em 1 clique!", {
            description: "Registrada com aproveitamento integral."
        });
    };

    const handleHistoryEdit = (data: { date: string, correct: number, total: number }) => {
        if (!historyEditData) return;
        if (!Number.isInteger(data.total) || data.total < 1 || !Number.isInteger(data.correct) || data.correct < 0 || data.correct > data.total) { toast.error('Resultado de revisão inválido.'); return; }
        setTopics(prev => prev.map(t => {
            if (t.id !== historyEditData.tId) return t;
            const newReviews = [...t.reviews];
            if (newReviews[historyEditData.rIdx]) {
                newReviews[historyEditData.rIdx] = { ...newReviews[historyEditData.rIdx], date: data.date, correct: data.correct, total: data.total, ...(newReviews[historyEditData.rIdx].done && newReviews[historyEditData.rIdx].date !== data.date ? { completedAt: new Date(data.date + "T12:00:00").toISOString() } : {}) };
            }
            const updated = { ...t, reviews: newReviews, updatedAt: Date.now() };
            return config.useFSRS && newReviews[historyEditData.rIdx]?.done ? withNextFSRSReview(updated, config, newReviews[0]?.targetQ || 20) : updated;
        }));
        setHistoryEditData(null);
        vibration.success();
    };

    const handleSaveSimulado = (newS: Simulado) => {
        const sWithId = { ...newS, id: newS.id || generateId(), updatedAt: Date.now() };
        if (editingSimulado) {
            setSimulados(prev => prev.map(s => s.id === editingSimulado.id ? sWithId : s));
        } else {
            setSimulados(prev => [...prev, sWithId]);
        }

        const updatedExams = [...simulados.filter(s => s.id !== sWithId.id), sWithId];
        setTopics(previous => updateDifficultyFlags(previous, updatedExams));

        setSimuladoModalOpen(false);
        setEditingSimulado(null);
        vibration.success();
        triggerConfetti();
        toast.success(`+${(newS.totalQuestions || 100) * 10} XP!`, { description: 'Simulado salvo com sucesso!' });
    };

    const runOptimization = () => {
        const result = optimizeSchedule(topics, config);
        if (result.changes.length === 0) { alert("Nenhuma otimização necessária."); return; }
        setOptimizationResult(result);
        setSettingsOpen(false);
    };
    
    const applyOptimization = () => {
        if (optimizationResult) {
            setTopics(optimizationResult.topics);
            setOptimizationResult(null);
            vibration.success();
        }
    };

    const handleExport = () => {
        const data = { version: 2, date: new Date().toISOString(), topics, simulados, config, scheduleProgress, dailyNotes };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = `reviewflow-backup-${getTodayStr()}.json`; document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url); vibration.success();
    };

    const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]; if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const data = JSON.parse(ev.target?.result as string);
                validateBackup(data);
                localStore.set('reviewflow_pre_import_backup_' + Date.now(), JSON.stringify({ topics, simulados, config, scheduleProgress, dailyNotes }));
                const importedAt = Math.max(Date.now(), ...topics.map(t => t.updatedAt || 0), ...simulados.map(s => s.updatedAt || 0)) + 1;
                setTopics([...data.topics.map(t => ({ ...t, updatedAt: importedAt })), ...topics.filter(t => !data.topics.some(imported => imported.id === t.id)).map(t => ({ ...t, deleted: true, updatedAt: importedAt }))]);
                if (data.simulados) setSimulados([...data.simulados.map(s => ({ ...s, updatedAt: importedAt })), ...simulados.filter(s => !data.simulados!.some(imported => imported.id === s.id)).map(s => ({ ...s, deleted: true, updatedAt: importedAt }))]);
                if (data.config) setConfig(data.config);
                if (data.scheduleProgress) setScheduleProgress(data.scheduleProgress);
                if (data.dailyNotes) setDailyNotes(data.dailyNotes);
                alert('Importado!'); setSettingsOpen(false); vibration.success();
            } catch (err) { toast.error('Não foi possível importar', { description: err instanceof Error ? err.message : 'Confira o arquivo.' }); vibration.error(); }
        };
        reader.onerror = () => toast.error('Não foi possível ler o arquivo.');
        reader.readAsText(file);
        e.target.value = '';
    };

    if (!loaded) return <div className="flex h-screen w-full items-center justify-center bg-transparent"><Activity size={40} className="animate-spin text-slate-500"/></div>;

    const currentReviewTopic = reviewData ? topics.find(t => t.id === reviewData.tId) || null : null;
    const historyEditTopic = historyEditData ? topics.find(t => t.id === historyEditData.tId) || null : null;




    if (!hasStarted) {
        return (
            <Suspense fallback={<LoadingSpinner />}>
                <LandingView 
                    currentView={landingView}
                    onChangeView={setLandingView}
                    onStart={() => {
                        localStorage.setItem('reviewflow_has_started', 'true');
                        setHasStarted(true);
                    }} 
                />
            </Suspense>
        );
    }

    return (
        <div 
            className="rf-app flex h-[100dvh] bg-slate-50 dark:bg-zinc-950 text-slate-800 dark:text-slate-300 font-sans overflow-hidden touch-manipulation selection:bg-slate-500/30"
        >
            <Toaster position="top-center" richColors />
            
            <WorkspaceActions.Provider value={dispatch}><AppShell
                view={view}
                onNavigate={view => dispatch({type:'navigate',view})}
                onSearch={() => setIsSearchActive(true)}
                onNewTopic={() => setAddModalOpen(true)}
                onNewExam={() => { setEditingSimulado(null); setSimuladoModalOpen(true); }}
                onSettings={() => setSettingsOpen(true)}
                onHelp={() => setTutorialOpen(true)}
                onTool={tool => dispatch({type:'tool',tool})}
                onSync={() => syncKey ? handleSyncClick() : setSettingsOpen(true)}
                status={status} hasSyncKey={Boolean(syncKey)} lastSyncAt={lastSyncAt} syncIntervalMs={syncIntervalMs}
                pendingCount={activeTopics.reduce((count, t) => count + t.reviews.filter(r => !r.done && r.date <= getTodayStr()).length, 0)}
                profile={<UserStatsDropdown totalXP={stats.totalXP} totalQuestions={stats.totalAnswered} topics={topics} simulados={simulados} userRole={userRole} userIcon={config.userIcon} onSelectUserIcon={userIcon => setConfig(prev => ({ ...prev, userIcon }))} dropPosition="down" size="sm" />}
            >
                <main className="rf-main">
                    <div className="rf-page">
                    {syncError && <div className="rf-sync-error" role="status">{syncError}<button className="rf-text-button" onClick={() => setSettingsOpen(true)}>Configurações e backup</button></div>}
                {isSearchActive && <section className="rf-search" role="search" aria-label="Buscar temas e simulados">
                  <div className="rf-search-field"><Search size={20} /><input ref={searchInputRef} aria-label="Buscar temas e simulados" type="search" placeholder="Qual assunto você quer encontrar?" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') { setIsSearchActive(false); setSearchTerm(''); } }} /><button className="rf-icon-button" aria-label="Fechar pesquisa" onClick={() => { setIsSearchActive(false); setSearchTerm(''); }}><X size={18} /></button></div>
                  {searchTerm.trim() && <div className="rf-search-results" aria-live="polite">
                    {activeTopics.filter(t => t.title.toLocaleLowerCase().includes(searchTerm.toLocaleLowerCase())).slice(0, 6).map(t => <button key={t.id} onClick={() => setEditTopic(t)}><span>{t.title}</span><small>Tema de estudo</small><ArrowLeft size={16} className="rotate-180" /></button>)}
                    {activeSimulados.filter(s => s.name.toLocaleLowerCase().includes(searchTerm.toLocaleLowerCase())).slice(0, 3).map(s => <button key={s.id} onClick={() => { setEditingSimulado(s); setSimuladoModalOpen(true); }}><span>{s.name}</span><small>Simulado</small><ArrowLeft size={16} className="rotate-180" /></button>)}
                    {!activeTopics.some(t => t.title.toLocaleLowerCase().includes(searchTerm.toLocaleLowerCase())) && !activeSimulados.some(s => s.name.toLocaleLowerCase().includes(searchTerm.toLocaleLowerCase())) && <p>Nenhum tema ou simulado encontrado. Tente outro nome.</p>}
                  </div>}
                </section>}

                <div className="flex-1 w-full">
                    {view !== 'list' && view !== 'stats' && view !== 'notes' && view !== 'assistant' && <header className="rf-view-heading">
                        <div><p className="journal-eyebrow">{view === 'database' ? 'Tudo o que você vem aprendendo' : view === 'calendar' ? 'Um encontro de cada vez' : view === 'cronograma' ? 'Encontre seu fio condutor' : 'Prática com propósito'}</p>
                            <h1>{view === 'database' ? 'Seu acervo' : view === 'calendar' ? 'Sua agenda' : view === 'cronograma' ? 'Seu cronograma' : 'Seus simulados'}</h1>
                            <p>{view === 'database' ? 'Matérias, materiais e histórico de estudo, reunidos em um só lugar.' : view === 'calendar' ? 'Veja os próximos encontros e organize seu tempo para revisar.' : view === 'cronograma' ? 'Acompanhe suas aulas e transforme cada tema em uma rotina de revisão.' : 'Registre resultados e descubra o que vale a pena retomar.'}</p>
                        </div>
                        <button className="rf-secondary" onClick={() => { if (view === 'simulados') { setEditingSimulado(null); setSimuladoModalOpen(true); } else setAddModalOpen(true); }}><Plus size={16} />{view === 'simulados' ? 'Novo simulado' : 'Novo tema'}</button>
                    </header>}
                    <Suspense fallback={<LoadingSpinner />}>
                        {view === 'list' && (
                            <HubView 
                                toolRequest={homeTool}
                                topics={activeTopics} 
                                simulados={activeSimulados}
                                config={config}
                                completedLessons={Object.values(scheduleProgress).filter(Boolean).length}
                                syncStatus={status}
                                lastSyncAt={lastSyncAt}
                                dailyNotes={dailyNotes}
                                setDailyNotes={setDailyNotes}
                                onReview={(id, idx) => setReviewData({tId: id, rIdx: idx})}
                                onQuickCompleteReview={handleQuickCompleteReview}
                                onEditTopic={(id) => {
                                    const t = topics.find(topic => topic.id === id);
                                    if(t) setEditTopic(t);
                                }}
                                onDeleteTopic={handleDeleteTopic}
                                searchTerm={searchTerm}
                                sortOrder={sortOrder}
                                setSortOrder={setSortOrder}
                                filterArea={filterArea}
                                setFilterArea={setFilterArea}
                                onAddSimulado={() => { setSimuladoModalOpen(true); setEditingSimulado(null); }}
                                onNavigateToView={view => dispatch({type:'navigate',view})}
                                onOpenNewTopic={() => setAddModalOpen(true)}
                                onUpdateTopic={handleUpdateTopic}
                            />
                        )}
                        {view === 'calendar' && <CalendarView topics={activeTopics} simulados={activeSimulados} onOpenReview={(id, idx) => setReviewData({tId: id, rIdx: idx})} config={config} onUpdateTopic={handleUpdateTopic} onEditTopic={(t) => setEditTopic(t)} />}
                        
                        {view === 'database' && (
                            <DatabaseView 
                                topics={activeTopics} 
                                onEdit={(t) => setEditTopic(t)} 
                                onDelete={handleDeleteTopic}
                                onUpdateTopic={handleUpdateTopic}
                                simulados={activeSimulados}
                                onEditSimulado={(s) => { setEditingSimulado(s); setSimuladoModalOpen(true); }}
                                onDeleteSimulado={handleDeleteSimulado}
                                config={config}
                                searchTerm={searchTerm}
                            />
                        )}
                        
                        {view === 'simulados' && <SimuladosView simulados={activeSimulados} topics={activeTopics} config={config} onDelete={handleDeleteSimulado} onEdit={(s) => { setEditingSimulado(s); setSimuladoModalOpen(true); }} searchTerm={searchTerm} />}

                        {view === 'cronograma' && (
                            <CronogramaView 
                                scheduleProgress={scheduleProgress} 
                                setScheduleProgress={setScheduleProgress} 
                                config={config} 
                                searchTerm={searchTerm} 
                                onScheduleChange={(schedule) => {
                                    setConfig(prev => ({ ...prev, activeSchedule: schedule }));
                                    vibration.tick();
                                }}
                                onCreateAggregatedTopic={handleCreateAggregatedTopic}
                                existingTopics={activeTopics}
                                onUpdateTopic={handleUpdateTopic}
                                onEditTopic={(topic) => {
                                    setEditTopic(topic);
                                }}
                            />
                        )}

                        {view === 'notes' && <NotesView topics={topics} config={config} onEditTopic={setEditTopic} onSettings={() => setSettingsOpen(true)} />}
                        {view === 'assistant' && <AssistantView key={assistantTopicId || 'general'} topics={activeTopics} initialTopicId={assistantTopicId} />}
                        {view === 'stats' && <StatsView topics={activeTopics} simulados={activeSimulados} />}
                    </Suspense>
                </div>
                </div>
                </main>
            </AppShell></WorkspaceActions.Provider>

            {/* Modals */}
            <MountWhenOpened open={addModalOpen}><EditTopicModal 
                isOpen={addModalOpen} 
                onClose={() => setAddModalOpen(false)} 
                topic={null} 
                onSave={handleAddTopic}
                config={config} 
            /></MountWhenOpened>

            <MountWhenOpened open={!!editTopic}><EditTopicModal 
                isOpen={!!editTopic} 
                onClose={() => setEditTopic(null)} 
                topic={editTopic} 
                onSave={handleUpdateTopic} 
                onDelete={handleDeleteTopic}
                onEditReview={(rIdx) => editTopic && setHistoryEditData({tId: editTopic.id, rIdx})} 
                config={config} 
            /></MountWhenOpened>

            <MountWhenOpened open={simuladoModalOpen}><SimuladoModal 
                isOpen={simuladoModalOpen} 
                onClose={() => setSimuladoModalOpen(false)} 
                simulado={editingSimulado} 
                onSave={handleSaveSimulado} 
                onDelete={handleDeleteSimulado}
                topics={topics} 
            /></MountWhenOpened>

            <MountWhenOpened open={settingsOpen}><SettingsModal 
                isOpen={settingsOpen} 
                onClose={() => setSettingsOpen(false)} 
                config={config} 
                onSaveConfig={(c) => {
                    if (c.useFSRS && (!config.useFSRS || c.fsrsRetention !== config.fsrsRetention || c.fsrsMaximumInterval !== config.fsrsMaximumInterval)) {
                        setTopics(prev => prev.map(t => t.deleted ? t : t.reviews.some(r => r.done) ? withNextFSRSReview({ ...t, updatedAt: Date.now() }, c, t.reviews.find(r => !r.done)?.targetQ || t.reviews[0]?.targetQ || 20) : { ...t, reviews: t.reviews.slice(0, 1), updatedAt: Date.now() }));
                    }
                    setConfig(c); vibration.success();
                }}
                syncKey={syncKey}
                onSaveKey={setSyncKey}
                onExport={handleExport}
                onImport={handleImport}
                themeMode={themeMode}
                setThemeMode={setThemeMode}
                runOptimization={runOptimization}
                onShowOptimizationInfo={() => setOptimizationInfoOpen(true)}
                status={status}
                installPrompt={installPrompt}
                onInstallApp={handleInstallApp}
                onOpenTutorial={() => { setSettingsOpen(false); setTutorialOpen(true); }}
            /></MountWhenOpened>

            <MountWhenOpened open={!!reviewData}><ReviewModal 
                isOpen={!!reviewData} 
                onClose={() => setReviewData(null)} 
                topic={currentReviewTopic} 
                reviewIdx={reviewData?.rIdx ?? null} 
                onSubmit={handleReviewSubmit}
                targetAccuracy={config.targetAccuracy}
                onEditTopic={() => {
                    setReviewData(null);
                    if (currentReviewTopic) setEditTopic(currentReviewTopic);
                }}
            /></MountWhenOpened>

            <MountWhenOpened open={!!historyEditData}><EditReviewHistoryModal
                isOpen={!!historyEditData}
                onClose={() => setHistoryEditData(null)}
                topic={historyEditTopic}
                reviewIdx={historyEditData?.rIdx ?? null}
                onSave={handleHistoryEdit}
            /></MountWhenOpened>

            <MountWhenOpened open={!!optimizationResult}><OptimizationResultModal 
                isOpen={!!optimizationResult} 
                onClose={() => setOptimizationResult(null)} 
                onConfirm={applyOptimization}
                changes={optimizationResult?.changes || []} 
            /></MountWhenOpened>

            <MountWhenOpened open={optimizationInfoOpen}><OptimizationInfoModal
                isOpen={optimizationInfoOpen}
                onClose={() => setOptimizationInfoOpen(false)}
            /></MountWhenOpened>

            <MountWhenOpened open={supportModalOpen}><SupportModal 
                isOpen={supportModalOpen}
                onClose={() => setSupportModalOpen(false)}
            /></MountWhenOpened>

            <MountWhenOpened open={tutorialOpen}><TutorialModal 
                isOpen={tutorialOpen}
                onClose={closeTutorial}
            /></MountWhenOpened>

            <MountWhenOpened open={syncAdOpen}><SyncAdModal
                isOpen={syncAdOpen}
                onClose={() => setSyncAdOpen(false)}
                onConfirm={() => syncNow(true)}
            /></MountWhenOpened>
        </div>
    );
}

export function App() {
    return (
        <ErrorBoundary>
            <AppContent />
        </ErrorBoundary>
    );
}
