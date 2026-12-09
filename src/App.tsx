import { AppShell,type StudyTool,type WorkspaceView } from './components/AppShell';
import { applyBackup, buildBackup, validateBackup } from './services/backup';
import { updateDifficultyFlags,updateTopicSchedule } from './services/topicEditing';
import { WorkspaceActions, type WorkspaceAction, planTopic, viewFromHash } from './services/workspace';
import { safeNotionURL } from './utils/notion';
import { localStore } from './services/localStore';
import {
completeReview,
createTopic,
editReviewHistory,
fsrsSettingsChanged,
quickCompleteReview,
rescheduleForFSRS,
saveSimulado,
softDelete,
upsertAggregatedTopic,
validHistoryEdit,
validReviewResult,
type HistoryEdit,
type ReviewResult
} from './services/studyActions';

import {
Activity,
ArrowLeft,
Plus,Search,
X
} from 'lucide-react';
import React,{ Suspense,useCallback,useEffect,useMemo,useRef,useState } from 'react';
import { Toaster,toast } from 'sonner';
import { UserStatsDropdown } from './components';
import { useSync,useVibration } from './hooks';
import { useAutoOptimize, useDailyBonus, useLevelUpCelebration, usePwaInstall, useStudyReminders, useTheme } from './hooks/useAppEnvironment';
import { MountWhenOpened } from './components/MountWhenOpened';
import { ErrorBoundary, LoadingSpinner } from './app/ErrorBoundary';
import {
AssistantView,
CalendarView,
CronogramaView,
DatabaseView,
EditReviewHistoryModal,
EditTopicModal,
HubView,
LandingView,
NotesView,
OptimizationInfoModal,
OptimizationResultModal,
ReviewModal,
SettingsModal,
SimuladoModal,
SimuladosView,
StatsView,
SupportModal,
SyncAdModal,
TutorialModal
} from './app/screens';
import {
AreaType,
ImportanceType,
Simulado,
Topic
} from './types';
import {
OptimizationChange,
calculateStreak,
getTodayStr,
optimizeSchedule,
triggerConfetti
} from './utils';

// Warm the dialogs used in daily study once the app is idle.
const preloadDailyModals = () => { void import('./modals/ReviewModal'); void import('./modals/EditTopicModal'); };

const downloadJSON = (data: unknown, filename: string) => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename;
    document.body.appendChild(anchor); anchor.click(); document.body.removeChild(anchor); URL.revokeObjectURL(url);
};

function AppContent() {
    const { topics, setTopics, simulados, setSimulados, config, setConfig, scheduleProgress, setScheduleProgress, dailyNotes, setDailyNotes, loaded, status, syncKey, setSyncKey, syncNow, syncError, userRole, lastSyncAt, syncIntervalMs } = useSync();
    const vibration = useVibration();

    // Navigation
    const [hasStarted, setHasStarted] = useState(() => localStorage.getItem('reviewflow_has_started') === 'true');
    const [landingView, setLandingView] = useState<'main' | 'privacy' | 'terms'>('main');
    const [view, updateView] = useState<WorkspaceView>(() => viewFromHash(location.hash));
    const [assistantTopicId, setAssistantTopicId] = useState<string>();
    const [homeTool, setHomeTool] = useState<{ id: StudyTool; nonce: number } | null>(null);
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

    // Environment: theme, install prompt, badge/reminders, gamification
    const [themeMode, setThemeMode] = useTheme(config);
    const { installPrompt, install: handleInstallApp } = usePwaInstall();
    useStudyReminders(topics, config);
    useDailyBonus(loaded, setConfig);
    useAutoOptimize(loaded && hasStarted, topics, config, setTopics, setConfig);

    // Global search
    const [searchTerm, setSearchTerm] = useState('');
    const [isSearchActive, setIsSearchActive] = useState(false);
    const searchInputRef = useRef<HTMLInputElement>(null);
    useEffect(() => { if (isSearchActive) searchInputRef.current?.focus(); }, [isSearchActive]);

    // Hub filters
    const [sortOrder, setSortOrder] = useState<string>('area');
    const [filterArea, setFilterArea] = useState<string>('all');

    // Dialogs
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

    const activeTopics = useMemo(() => topics.filter(t => !t.deleted), [topics]);
    const activeSimulados = useMemo(() => simulados.filter(s => !s.deleted), [simulados]);

    const filteredTopics = useMemo(() => {
        let result = activeTopics;
        if (filterArea !== 'all') result = result.filter(t => t.area === filterArea);
        if (searchTerm) {
            const lower = searchTerm.toLowerCase();
            result = result.filter(t => t.title.toLowerCase().includes(lower));
        }
        const priority: Record<string, number> = { high: 3, medium: 2, low: 1 };
        const answered = (t: Topic) => t.reviews.filter(r => r.done).reduce((acc, r) => acc + r.total, 0);
        // Sort a copy: activeTopics is memoised and shared with other views.
        return [...result].sort((a, b) => {
            if (sortOrder === 'date') return (b.updatedAt || 0) - (a.updatedAt || 0);
            if (sortOrder === 'priority') return (priority[b.importance] || 1) - (priority[a.importance] || 1);
            if (sortOrder === 'questions') return answered(b) - answered(a);
            return 0;
        });
    }, [activeTopics, filterArea, searchTerm, sortOrder]);

    const stats = useMemo(() => {
        const totalQ = activeTopics.reduce((acc, t) => acc + t.reviews.filter(r => r.done).reduce((s, r) => s + r.total, 0), 0);
        const totalAnswered = totalQ + activeSimulados.reduce((acc, s) => acc + (s.totalQuestions || 0), 0);
        const streak = calculateStreak(activeTopics, activeSimulados);
        const totalXP = totalAnswered * 10 + streak * 50 + (config.bonusXP || 0);
        return { totalAnswered, totalXP };
    }, [activeTopics, activeSimulados, config.bonusXP]);
    useLevelUpCelebration(stats.totalXP, loaded, syncKey);

    // --- Actions ---
    const handleDeleteTopic = (id: string) => {
        setTopics(prev => softDelete(prev, id));
        setEditTopic(null);
        vibration.success();
    };

    const handleDeleteSimulado = (id: string) => {
        setSimulados(prev => softDelete(prev, id));
        setTopics(previous => updateDifficultyFlags(previous, simulados.filter(s => s.id !== id)));
        setSimuladoModalOpen(false);
        setEditingSimulado(null);
        vibration.success();
    };

    const handleAddTopic = (t: Topic) => {
        const newTopic = createTopic(t, topics, config);
        setTopics(prev => [newTopic, ...prev]);
        setAddModalOpen(false);
        vibration.success();
    };

    const handleCreateAggregatedTopic = useCallback((title: string, area: AreaType, lessons: string[], priority: ImportanceType, baseQuestions?: number, blockId?: string, tags?: string[]) => {
        const result = upsertAggregatedTopic(topics, activeSimulados, config, { title, area, lessons, priority, baseQuestions, blockId, tags });
        setTopics(result.topics);
        vibration.success();
        if (result.created) triggerConfetti();
        else toast.success("Matéria atualizada com as novas aulas do bloco!");
    }, [topics, config, activeSimulados]);

    const handleUpdateTopic = (updated: Topic) => {
        setTopics(previous => previous.map(topic => topic.id === updated.id ? updateTopicSchedule(topic, updated, config, previous) : topic));
        vibration.success();
    };

    const handleReviewSubmit = (data: ReviewResult) => {
        if (!reviewData) return;
        if (!validReviewResult(data)) {
            toast.error('Informe um total positivo e acertos entre zero e o total de questões.');
            return;
        }
        setTopics(prev => prev.map(t => t.id === reviewData.tId ? completeReview(t, reviewData.rIdx, data, config, activeSimulados) : t));
        setReviewData(null);
        vibration.complete();
        triggerConfetti();
        toast.success(`+${data.total * 10} XP!`, { description: 'Revisão concluída com sucesso!' });
    };

    const handleQuickCompleteReview = (topicId: string, reviewIdx: number) => {
        setTopics(prev => prev.map(t => t.id === topicId ? quickCompleteReview(t, reviewIdx, config) : t));
        vibration.success();
        triggerConfetti();
        toast.success("Revisão concluída em 1 clique!", {
            description: "Registrada com aproveitamento integral."
        });
    };

    const handleHistoryEdit = (data: HistoryEdit) => {
        if (!historyEditData) return;
        if (!validHistoryEdit(data)) { toast.error('Resultado de revisão inválido.'); return; }
        setTopics(prev => prev.map(t => t.id === historyEditData.tId ? editReviewHistory(t, historyEditData.rIdx, data, config) : t));
        setHistoryEditData(null);
        vibration.success();
    };

    const handleSaveSimulado = (newS: Simulado) => {
        const { exams } = saveSimulado(simulados, newS, editingSimulado?.id ?? null);
        setSimulados(exams);
        setTopics(previous => updateDifficultyFlags(previous, exams));
        setSimuladoModalOpen(false);
        setEditingSimulado(null);
        vibration.success();
        triggerConfetti();
        toast.success(`+${(newS.totalQuestions || 100) * 10} XP!`, { description: 'Simulado salvo com sucesso!' });
    };

    const handleSaveConfig = (next: typeof config) => {
        if (fsrsSettingsChanged(config, next)) setTopics(prev => rescheduleForFSRS(prev, next));
        setConfig(next); vibration.success();
    };

    const runOptimization = () => {
        const result = optimizeSchedule(topics, config);
        if (result.changes.length === 0) { toast.info("Nenhuma otimização necessária."); return; }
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
        downloadJSON(buildBackup({ topics, simulados, config, scheduleProgress, dailyNotes }), `reviewflow-backup-${getTodayStr()}.json`);
        vibration.success();
    };

    const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]; if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const data = JSON.parse(ev.target?.result as string);
                validateBackup(data);
                const current = { topics, simulados, config, scheduleProgress, dailyNotes };
                localStore.set('reviewflow_pre_import_backup_' + Date.now(), JSON.stringify(current));
                const next = applyBackup(current, data);
                setTopics(next.topics); setSimulados(next.simulados); setConfig(next.config);
                setScheduleProgress(next.scheduleProgress); setDailyNotes(next.dailyNotes);
                toast.success('Backup importado.'); setSettingsOpen(false); vibration.success();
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
                onSaveConfig={handleSaveConfig}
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
