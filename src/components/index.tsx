import { EvolutionChart } from './StudyCharts';
export { EvolutionChart, HeatmapWidget, FutureLoadWidget, RetentionWidget } from './StudyCharts';

import { Activity,AlertCircle,Award,BarChart2,BookOpen,BrainCircuit,Calendar,ChevronDown,ChevronLeft,ChevronRight,ClipboardList,Clock,Crown,Edit,Flame,Flower2,GraduationCap,Medal,Microscope,Play,Plus,Shield,Sparkles,Star,Stethoscope,Target,Trash2,TrendingUp,Trophy,User,Zap } from 'lucide-react';
import React,{ useEffect,useMemo,useRef,useState } from 'react';
import { createPortal } from 'react-dom';
import { AreaType,Simulado,Topic } from '../types';
import { APP_VERSION,AREAS,calculateDetailedStats,formatDate,getAreaTheme,getImportanceWeight,getLevelInfo,getPerformanceColor,getPriorityInfo,getTodayStr } from '../utils';

export const getAreaIcon = (area: AreaType) => {
    switch (area) {
        case 'geral': return BookOpen;
        case 'tecnico': return Activity;
        case 'idiomas': return Flower2;
        case 'exatas': return Zap;
        case 'humanas': return Microscope;
        default: return BookOpen;
    }
};

export const Tooltip = ({ children, content, className = "relative inline-flex items-center justify-center" }: { children: React.ReactNode, content: React.ReactNode, className?: string }) => {
    const [rect, setRect] = useState<DOMRect | null>(null);

    return (
        <div 
            className={className}
            onMouseEnter={(e) => setRect(e.currentTarget.getBoundingClientRect())}
            onMouseLeave={() => setRect(null)}
        >
            {children}
            {rect && createPortal(
                <div 
                    className="fixed z-[9999] pointer-events-none animate-fade-in"
                    style={{
                        top: rect.top - 8,
                        left: rect.left + rect.width / 2,
                        transform: 'translate(-50%, -100%)'
                    }}
                >
                    {content}
                </div>,
                document.body
            )}
        </div>
    );
};

// --- Helper: Get Rank Name ---
const getRankInfo = (level: number) => {
    if (level < 10) return { label: 'Iniciante', icon: BookOpen, color: 'text-slate-400', bg: 'from-slate-700 to-slate-900' };
    if (level < 20) return { label: 'Aprendiz', icon: Microscope, color: 'text-indigo-400', bg: 'from-indigo-600 to-indigo-900' };
    if (level < 30) return { label: 'Estudante', icon: Activity, color: 'text-cyan-400', bg: 'from-cyan-600 to-cyan-900' };
    if (level < 40) return { label: 'Aplicado', icon: Target, color: 'text-teal-400', bg: 'from-teal-600 to-teal-900' };
    if (level < 50) return { label: 'Focado', icon: Star, color: 'text-amber-400', bg: 'from-amber-600 to-amber-900' };
    if (level < 60) return { label: 'Constante', icon: Medal, color: 'text-orange-400', bg: 'from-orange-600 to-orange-900' };
    if (level < 70) return { label: 'Avançado', icon: Award, color: 'text-rose-400', bg: 'from-rose-600 to-rose-900' };
    if (level < 80) return { label: 'Especialista', icon: Trophy, color: 'text-emerald-400', bg: 'from-emerald-600 to-emerald-900' };
    if (level < 90) return { label: 'Mestre', icon: Crown, color: 'text-fuchsia-400', bg: 'from-fuchsia-600 to-fuchsia-900' };
    if (level < 100) return { label: 'Grão-Mestre', icon: Zap, color: 'text-purple-400', bg: 'from-purple-600 to-purple-900' };
    return { label: 'Lenda', icon: Crown, color: 'text-violet-400', bg: 'from-violet-600 to-violet-900' };
};

// --- Compact Level System (Sidebar) ---
import { calculateStreak } from '../utils';

export const USER_AVATAR_ICONS: Record<string, { label: string; icon: any }> = {
    user: { label: 'Padrão', icon: User },
    stethoscope: { label: 'Médico', icon: Stethoscope },
    graduation: { label: 'Residência', icon: GraduationCap },
    brain: { label: 'Cérebro', icon: BrainCircuit },
    trophy: { label: 'Troféu', icon: Trophy },
    flame: { label: 'Foco', icon: Flame },
    sparkles: { label: 'Brilho', icon: Sparkles },
    target: { label: 'Alvo', icon: Target },
    book: { label: 'Estudo', icon: BookOpen },
    award: { label: 'Mérito', icon: Award },
    zap: { label: 'Agilidade', icon: Zap },
    shield: { label: 'Proteção', icon: Shield },
    microscope: { label: 'Ciência', icon: Microscope },
    activity: { label: 'Vitalidade', icon: Activity },
};

export const UserStatsDropdown = React.memo(({ 
    totalXP, 
    totalQuestions, 
    topics, 
    simulados, 
    userRole,
    userIcon = 'user',
    onSelectUserIcon,
    dropPosition = 'up',
    size = 'md'
}: { 
    totalXP: number; 
    totalQuestions: number; 
    topics: Topic[]; 
    simulados: Simulado[]; 
    userRole: string;
    userIcon?: string;
    onSelectUserIcon?: (icon: string) => void;
    dropPosition?: 'up' | 'down';
    size?: 'sm' | 'md';
}) => {
    const { level, currentXP, nextLevelXP, progress } = getLevelInfo(totalXP);
    const rank = getRankInfo(level);
    const RankIcon = rank.icon;
    const [isOpen, setIsOpen] = useState(false);
    const [showIconPicker, setShowIconPicker] = useState(false);
    const [selectedIconKey, setSelectedIconKey] = useState<string>(() => {
        return userIcon || 'user';
    });
    const streak = calculateStreak(topics, simulados);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => setSelectedIconKey(userIcon || 'user'), [userIcon]);

    const CurrentAvatarIcon = USER_AVATAR_ICONS[selectedIconKey]?.icon || User;

    const handleSelectIcon = (key: string) => {
        setSelectedIconKey(key);
        if (onSelectUserIcon) onSelectUserIcon(key);
    };

    // Fechar ao clicar fora
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
                setShowIconPicker(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative flex justify-end" ref={dropdownRef}>
            {/* Trigger Button */}
            <button 
                onClick={() => setIsOpen(!isOpen)}
                aria-label="Perfil do Usuário"
                title="Meu Perfil e Estatísticas"
                className={`flex items-center justify-center ${size === 'sm' ? 'w-8 h-8' : 'w-10 h-10'} rounded-full transition-all duration-300 border ${isOpen ? 'bg-white/10 border-white/10 ring-2 ring-blue-500/30' : 'bg-slate-50 dark:bg-slate-200/5 border-slate-200 dark:border-white/5 hover:bg-slate-100 dark:hover:bg-white/10'}`}
            >
                <div className={`${size === 'sm' ? 'w-7 h-7' : 'w-8 h-8'} rounded-full bg-gradient-to-br ${rank.bg} flex items-center justify-center text-slate-100 shadow-sm relative`}>
                    <CurrentAvatarIcon size={size === 'sm' ? 14 : 16} fill="currentColor" className="opacity-95"/>
                </div>
            </button>

            {/* Popover / Dropdown */}
            {isOpen && (
                <>
                    <div className="fixed inset-0 z-[95]" onClick={() => { setIsOpen(false); setShowIconPicker(false); }} />
                    <div className={`absolute ${dropPosition === 'down' ? 'top-full right-0 mt-2 origin-top-right' : 'bottom-full left-0 mb-2 origin-bottom-left'} w-72 p-4 bg-white dark:bg-[#1c1c1e] border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl animate-scale-in z-[100]`}>
                    <div className="flex items-center gap-3 mb-4">
                        <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${rank.bg} flex items-center justify-center text-white shadow-md relative`}>
                            <CurrentAvatarIcon size={24} fill="currentColor" className="opacity-95"/>
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">{rank.label}</div>
                            <div className="text-lg font-black text-slate-800 dark:text-slate-200 truncate">Nível {level}</div>
                            <div className="text-[10px] font-bold text-blue-500 uppercase tracking-widest mt-0.5">{userRole === 'admin' ? 'Administrador' : userRole === 'colaborador' ? 'Colaborador' : 'Estudante'}</div>
                        </div>
                    </div>

                    {/* Choose Avatar Icon Section */}
                    <div className="mb-4 bg-slate-50 dark:bg-white/5 p-2.5 rounded-xl border border-slate-100 dark:border-white/5">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Ícone do Perfil</span>
                            <button 
                                onClick={() => setShowIconPicker(!showIconPicker)}
                                className="text-[10px] font-bold text-blue-500 hover:text-blue-600 transition-colors uppercase tracking-wider"
                            >
                                {showIconPicker ? 'Fechar' : 'Alterar'}
                            </button>
                        </div>
                        {showIconPicker && (
                            <div className="grid grid-cols-7 gap-1.5 pt-1 border-t border-slate-200/50 dark:border-white/5 animate-fade-in">
                                {Object.entries(USER_AVATAR_ICONS).map(([key, item]) => {
                                    const IconComponent = item.icon;
                                    const isSelected = selectedIconKey === key;
                                    return (
                                        <button
                                            key={key}
                                            onClick={() => handleSelectIcon(key)}
                                            title={item.label}
                                            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
                                                isSelected 
                                                    ? 'bg-blue-600 text-white shadow-sm scale-110' 
                                                    : 'bg-white dark:bg-zinc-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-zinc-700'
                                            }`}
                                        >
                                            <IconComponent size={13} />
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                    
                    <div className="space-y-2 mb-4">
                        <div className="flex justify-between items-center p-2 bg-slate-50 dark:bg-white/5 rounded-lg">
                            <span className="text-xs font-bold text-slate-500">Questões Realizadas</span>
                            <span className="text-sm font-black text-slate-800 dark:text-white">{totalQuestions}</span>
                        </div>
                        <div className="flex justify-between items-center p-2 bg-slate-50 dark:bg-white/5 rounded-lg">
                            <span className="text-xs font-bold text-slate-500">Ofensiva de Estudos</span>
                            <span className="text-sm font-black text-orange-500 flex items-center gap-1">
                                <Flame size={14} className="fill-orange-500"/> {streak} {streak === 1 ? 'dia' : 'dias'}
                            </span>
                        </div>
                    </div>

                    <div className="mb-3">
                        <div className="flex justify-between items-center mb-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Próximo Nível</span>
                            <span className="text-[10px] font-black text-slate-800 dark:text-white">{level + 1}</span>
                        </div>
                        <div className="h-1.5 bg-slate-200 dark:bg-black/20 rounded-full overflow-hidden mb-1">
                            <div className={`h-full bg-gradient-to-r ${rank.bg}`} style={{width: `${progress}%`}}></div>
                        </div>
                        <div className="text-right text-[9px] font-bold text-slate-500">
                            {Math.round(nextLevelXP - currentXP).toLocaleString()} XP restantes
                        </div>
                    </div>
                    
                    <div className="pt-3 border-t border-slate-100 dark:border-white/5 text-center">
                        <span className="text-[10px] font-bold text-slate-300 dark:text-slate-600">v{APP_VERSION}</span>
                    </div>
                </div>
                </>
            )}
        </div>
    );
});

// --- Level System (Full Widget - for Dashboard) ---

// --- Detailed Stats Widget ---

// --- Area Stats Widget ---

export const SmartSuggestions = React.memo(({ topics, onReview }: { topics: Topic[], onReview: (id: string, idx: number) => void }) => {
    const today = getTodayStr();
    const suggestions = useMemo(() => topics
        .filter(t => !t.deleted)
        .flatMap(t => t.reviews.map((r, idx) => ({ ...r, topic: t, idx })))
        .filter(r => !r.done && r.date <= today)
        .sort((a,b) => {
            if (a.date !== b.date) return a.date.localeCompare(b.date);
            return getImportanceWeight(b.topic.importance) - getImportanceWeight(a.topic.importance);
        })
        .slice(0, 3), [topics, today]);

    if (suggestions.length === 0) return (
        <div className="p-4 bg-slate-50 dark:bg-white/5 rounded-[20px] border border-dashed border-slate-200 dark:border-white/10 text-center">
            <p className="text-xs font-bold text-slate-400">Nenhuma sugestão imediata.</p>
        </div>
    );

    return (
        <div className="space-y-3">
            {suggestions.map((item) => {
                const theme = getAreaTheme(item.topic.area);
                const isOverdue = item.date < today;
                const priority = getPriorityInfo(item.topic.importance);
                return (
                    <div key={`${item.topic.id}-${item.idx}`} className="bg-white dark:bg-zinc-900/50 backdrop-blur-sm p-4 rounded-[20px] border border-black/5 dark:border-white/5 shadow-sm flex items-center justify-between group hover:border-slate-500/30 transition-all">
                        <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-lg shadow-sm ${theme.bg} ${theme.text}`}>
                                {isOverdue ? <AlertCircle size={20}/> : <Calendar size={20}/>}
                            </div>
                            <div>
                                <h4 className="font-bold text-sm text-slate-800 dark:text-white line-clamp-1">{item.topic.title}</h4>
                                <div className="flex flex-col gap-1.5 mt-0.5">
                                    <div className="flex items-center gap-2">
                                        <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${isOverdue ? 'bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400' : 'bg-slate-100 text-slate-500 dark:bg-white/10'}`}>
                                            {isOverdue ? 'Atrasado' : 'Hoje'}
                                        </span>
                                        <div className="flex items-center gap-1">
                                            <div className={`w-1.5 h-1.5 rounded-full ${priority.dot}`}></div>
                                            <span className="text-[10px] text-slate-400 font-bold">{item.label.split(':')[0]}</span>
                                        </div>
                                    </div>
                                    {/* Timeline Dots */}
                                    <div className="flex items-center gap-1">
                                        {item.topic.reviews.map((r, i) => {
                                            const isDone = r.done;
                                            const isToday = r.date === today;
                                            const isNext = !isDone && i === item.idx;
                                            
                                            let dotColor = 'bg-slate-200 dark:bg-zinc-700'; // Future
                                            if (isDone) dotColor = 'bg-emerald-500';
                                            else if (isToday || isNext) dotColor = 'bg-slate-500';

                                            return (
                                                <Tooltip 
                                                    key={i}
                                                    content={
                                                        <div className="bg-blue-600 text-white text-[9px] font-bold px-2 py-1 rounded whitespace-nowrap shadow-xl border border-white/10">
                                                            {r.label} ({formatDate(r.date)})
                                                            <div className="text-[8px] text-slate-400 font-normal mt-0.5">
                                                                {r.done ? `${r.correct}/${r.total} acertos (${r.total > 0 ? Math.round((r.correct/r.total)*100) : 0}%)` : `${r.targetQ} questões`}
                                                            </div>
                                                        </div>
                                                    }
                                                >
                                                    <div className="flex items-center">
                                                        <div className={`w-1.5 h-1.5 rounded-full ${dotColor} ${isNext ? 'ring-2 ring-slate-500/30' : ''}`} />
                                                        {i < item.topic.reviews.length - 1 && (
                                                            <div className={`w-2 h-px ${isDone ? 'bg-emerald-500/50' : 'bg-slate-200 dark:bg-zinc-700'}`} />
                                                        )}
                                                    </div>
                                                </Tooltip>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>
                        <button onClick={() => onReview(item.topic.id, item.idx)} className="p-2 bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 rounded-xl hover:bg-blue-600 hover:text-white dark:hover:bg-blue-500 dark:hover:text-white transition-all">
                            <ChevronRight size={18}/>
                        </button>
                    </div>
                )
            })}
        </div>
    )
});

// --- Topic Card ---

// --- Simulados Mini Widget with Actions ---

export const SimuladosMiniWidget = React.memo(({ simulados, targetAccuracy, onAdd }: { simulados: Simulado[], targetAccuracy: number, onAdd: () => void }) => (
    <section className="rf-exam-chart">
        <div className="rf-chart-toolbar"><h3>Seus últimos simulados</h3><button className="rf-secondary" onClick={onAdd}><Plus size={16}/> Registrar simulado</button></div>
        <EvolutionChart simulados={simulados} targetAccuracy={targetAccuracy} limit={10} />
    </section>
));