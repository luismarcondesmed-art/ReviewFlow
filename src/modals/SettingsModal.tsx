import { Bell, Check, ChevronDown, ChevronRight, Cloud, Download, HelpCircle, Info, Moon, Settings, Smartphone, Sparkles, Star, Sun, Target, Upload, Zap } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { BackgroundPicker } from '../components/BackgroundPicker';
import { SurfacePicker } from '../components/SurfacePicker';
import { validSyncCode } from '../services/syncPolicy';
import { UserConfig } from '../types';
import { getTodayStr } from '../utils';
import { notionURL } from '../utils/notion';
import { Modal } from './Modal';

export const SettingsModal = ({
  isOpen,
  onClose,
  config,
  onSaveConfig,
  syncKey,
  onSaveKey,
  onExport,
  onImport,
  themeMode,
  setThemeMode,
  runOptimization,
  onShowOptimizationInfo,
  status,
  installPrompt,
  onInstallApp,
  onOpenTutorial,
}: any) => {
  const [tempKey, setTempKey] = useState(syncKey);
  const [tempConfig, setTempConfig] = useState<UserConfig>(
    config || {
      examDate: getTodayStr(),
      targetAccuracy: 80,
      activeSchedule: "MEDCOF",
    },
  );
  const [activeTab, setActiveTab] = useState<
    "geral" | "algoritmo" | "premium" | "dados"
  >("geral");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTempKey(syncKey);
  }, [syncKey]);

  // Only update tempConfig when the modal opens to prevent overwriting user changes during sync
  useEffect(() => {
    if (isOpen && config) {
      setTempConfig({
        ...config,
        notifications: config.notifications || {
          enabled: false,
          time: "08:00",
          showModules: true,
          showQuestionCount: true,
          showNextTasks: false,
        },
      });
      setActiveTab("geral");
    }
  }, [isOpen]);

  const handleNotificationToggle = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const isEnabled = e.target.checked;

    if (isEnabled) {
      if (!("Notification" in window)) {
        alert("Este navegador não suporta notificações desktop.");
        return;
      }

      try {
        const permission = await Notification.requestPermission();
        if (permission === "granted") {
          setTempConfig((prev) => ({
            ...prev,
            notifications: { ...prev.notifications!, enabled: true },
          }));
        } else {
          alert(
            "Você precisa permitir as notificações no navegador para ativar este recurso.",
          );
          // Force update to unchecked if it was checked visually
          setTempConfig((prev) => ({
            ...prev,
            notifications: { ...prev.notifications!, enabled: false },
          }));
        }
      } catch (error) {
        console.error("Error requesting notification permission:", error);
        alert("Erro ao solicitar permissão de notificação.");
      }
    } else {
      setTempConfig((prev) => ({
        ...prev,
        notifications: { ...prev.notifications!, enabled: false },
      }));
    }
  };

  const handleSave = () => {
    const key = tempKey.trim();
    if (key && key !== syncKey && !validSyncCode(key)) {
      toast.error('Use até 128 letras, números, hífens ou sublinhados. Códigos curtos são aceitos.');
      return;
    }
    if (status === 'syncing' && key !== syncKey) { toast.error('Aguarde a sincronização terminar.'); return; }
    let savedConfig: UserConfig;
    try { savedConfig = { ...tempConfig, notionHomeUrl: notionURL(tempConfig.notionHomeUrl || ''), notionHomeEmbedUrl: notionURL(tempConfig.notionHomeEmbedUrl || '') }; }
    catch (error) { toast.error((error as Error).message); return; }
    onSaveKey(tempKey);
    if (!syncKey || !key || key === syncKey) onSaveConfig(savedConfig);
    onClose();
  };

  const statusContent = (
    <div className="flex items-center gap-2 bg-slate-100 dark:bg-white/5 px-2 py-1 rounded-full border border-black/5 dark:border-white/5">
      {status === "online" && (
        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_5px_rgba(16,185,129,0.5)]"></div>
      )}
      {status === "offline" && (
        <div className="w-2 h-2 rounded-full bg-slate-400"></div>
      )}
      {status === "syncing" && (
        <div className="w-2 h-2 rounded-full bg-slate-500 animate-bounce"></div>
      )}
      {status === "error" && (
        <div className="w-2 h-2 rounded-full bg-red-500"></div>
      )}
      <span className="text-[10px] font-bold text-slate-500 uppercase">
        {status}
      </span>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Ajustes"
      headerContent={statusContent}
    >
      <div className="flex flex-col h-[75vh] sm:h-[600px]">
        {/* Tabs Header */}
        <div className="flex px-4 pt-2 -mb-px overflow-x-auto hide-scrollbar border-b border-slate-100 dark:border-white/5 shrink-0 gap-4">
          <button
            onClick={() => setActiveTab("geral")}
            className={`pb-3 text-xs font-bold uppercase tracking-wider whitespace-nowrap border-b-2 transition-colors ${activeTab === "geral" ? "border-blue-500 text-blue-600 dark:text-blue-400" : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"}`}
          >
            Geral
          </button>
          <button
            onClick={() => setActiveTab("algoritmo")}
            className={`pb-3 text-xs font-bold uppercase tracking-wider whitespace-nowrap border-b-2 transition-colors ${activeTab === "algoritmo" ? "border-blue-500 text-blue-600 dark:text-blue-400" : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"}`}
          >
            Algoritmo
          </button>
          <button
            onClick={() => setActiveTab("premium")}
            className={`pb-3 text-xs font-bold uppercase tracking-wider whitespace-nowrap border-b-2 transition-colors ${activeTab === "premium" ? "border-amber-500 text-amber-600 dark:text-amber-400" : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"}`}
          >
            🌟 Foco Auto
          </button>
          <button
            onClick={() => setActiveTab("dados")}
            className={`pb-3 text-xs font-bold uppercase tracking-wider whitespace-nowrap border-b-2 transition-colors ${activeTab === "dados" ? "border-blue-500 text-blue-600 dark:text-blue-400" : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"}`}
          >
            Dados
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 custom-scrollbar">
          {/* --------- GERAL --------- */}
          {activeTab === "geral" && (
            <div className="space-y-6 animate-fade-in">
              <button
                onClick={onOpenTutorial}
                className="w-full p-4 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-2xl flex items-center justify-between gap-3 shadow-lg shadow-emerald-500/20 active:scale-[0.98] transition-transform group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white/20 rounded-xl">
                    <HelpCircle size={20} />
                  </div>
                  <div className="text-left">
                    <div className="text-xs font-bold opacity-80 uppercase">
                      Novo aqui?
                    </div>
                    <div className="font-black text-sm">Como usar o App</div>
                  </div>
                </div>
                <ChevronRight
                  size={20}
                  className="opacity-60 group-hover:translate-x-1 transition-transform"
                />
              </button>
              {installPrompt && (
                <button
                  onClick={onInstallApp}
                  className="w-full p-4 bg-blue-600 dark:bg-blue-500 text-white rounded-2xl flex items-center justify-center gap-3 shadow-lg shadow-black/10 active:scale-[0.98] transition-transform animate-scale-in"
                >
                  <div className="p-2 bg-white/20 rounded-xl">
                    <Smartphone size={20} />
                  </div>
                  <div className="text-left">
                    <div className="text-xs font-bold opacity-80 uppercase">
                      Disponível
                    </div>
                    <div className="font-black text-sm">
                      Instalar Aplicativo
                    </div>
                  </div>
                </button>
              )}

              <div className="p-5 bg-white dark:bg-white/5 rounded-[24px] space-y-5 border border-slate-100 dark:border-white/5 shadow-sm">
                <h4 className="font-bold text-sm text-slate-800 dark:text-white flex items-center gap-2">
                  <Settings size={18} className="text-slate-500" />{" "}
                  Configurações Básicas
                </h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">
                      Aprov. Alvo (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={tempConfig.targetAccuracy}
                      onChange={(e) =>
                        setTempConfig((p: any) => ({
                          ...p,
                          targetAccuracy: Number(e.target.value),
                        }))
                      }
                      className="w-full p-3 rounded-xl bg-slate-50 dark:bg-black/20 text-xs font-bold outline-none border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white appearance-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">
                      Data da Prova
                    </label>
                    <input
                      type="date"
                      value={tempConfig.examDate}
                      onChange={(e) =>
                        setTempConfig((p: any) => ({
                          ...p,
                          examDate: e.target.value,
                        }))
                      }
                      className="w-full p-3 rounded-xl bg-slate-50 dark:bg-black/20 text-xs font-bold outline-none border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white appearance-none min-h-[44px]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">
                      Cronograma (Aulas)
                    </label>
                    <select
                      value={tempConfig.activeSchedule || 'MEDCOF'}
                      onChange={(e) =>
                        setTempConfig((p: any) => ({
                          ...p,
                          activeSchedule: e.target.value,
                        }))
                      }
                      className="w-full p-3 rounded-xl bg-slate-50 dark:bg-black/20 text-xs font-bold outline-none border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white appearance-none min-h-[44px]"
                    >
                      <option value="MEDCOF">Extensivo Medcof</option>
                      <option value="ESTRATEGIA">Extensivo Estratégia</option>
                      <option value="MEDREVIEW">Extensivo MedReview</option>
                      <option value="FAFIPA">Concurso Público - FAFIPA</option>
                    </select>
                  </div>
                  <div className="space-y-1.5 col-span-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">
                      Link da Plataforma de Estudos (Curssinho)
                    </label>
                    <input
                      type="url"
                      placeholder="https://app.medcof.com.br"
                      value={tempConfig.studyLink || ""}
                      onChange={(e) =>
                        setTempConfig((p: any) => ({
                          ...p,
                          studyLink: e.target.value,
                        }))
                      }
                      className="w-full p-3 rounded-xl bg-slate-50 dark:bg-black/20 text-xs font-bold outline-none border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white appearance-none min-h-[44px]"
                    />
                  </div>
                </div>

                <details className="rf-form-section"><summary>Caderno inicial do Notion <span>Opcional</span><ChevronDown size={16} /></summary><div className="rf-section-fields">
                  <label className="rf-field">Link do caderno<input value={tempConfig.notionHomeUrl || ''} onChange={e => setTempConfig(prev => ({ ...prev, notionHomeUrl: e.target.value }))} placeholder="https://…notion.site/…" /></label>
                  <label className="rf-field">Código de incorporação<textarea rows={2} value={tempConfig.notionHomeEmbedUrl || ''} onChange={e => setTempConfig(prev => ({ ...prev, notionHomeEmbedUrl: e.target.value }))} placeholder="Cole o código de Incorporar esta página" /></label>
                  <p className="rf-field-hint">Cada matéria pode ter um caderno diferente. Configure na edição da matéria → Anotações no Notion.</p>
                </div></details>
                <BackgroundPicker value={tempConfig.backgroundColor} onChange={backgroundColor => setTempConfig(prev => ({ ...prev, backgroundColor }))} />
                <SurfacePicker value={tempConfig.surfaceStyle} onChange={surfaceStyle => setTempConfig(prev => ({ ...prev, surfaceStyle }))} />

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/5">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    Modo Escuro
                  </span>
                  <button
                    aria-label={themeMode === "light" ? "Ativar modo escuro" : "Ativar modo claro"}
                    onClick={() =>
                      setThemeMode(themeMode === "light" ? "dark" : "light")
                    }
                    className="p-2 bg-slate-100 dark:bg-zinc-800 rounded-lg shadow-sm border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 transition-colors"
                  >
                    {themeMode === "light" ? (
                      <Moon size={18} className="text-slate-500" />
                    ) : (
                      <Sun size={18} className="text-amber-500" />
                    )}
                  </button>
                </div>
              </div>

              <div className="p-5 bg-white dark:bg-white/5 rounded-[24px] space-y-4 border border-slate-100 dark:border-white/5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-slate-800 dark:text-white flex items-center gap-2">
                    <Bell size={18} className="text-yellow-500" /> Alertas
                    Matinais
                  </h4>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={tempConfig.notifications?.enabled || false}
                      onChange={handleNotificationToggle}
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-zinc-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-yellow-500"></div>
                  </label>
                </div>
                {tempConfig.notifications?.enabled && (
                  <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-white/5 animate-scale-in">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">
                        Horário do Alerta
                      </span>
                      <input
                        type="time"
                        value={tempConfig.notifications?.time || "08:00"}
                        onChange={(e) =>
                          setTempConfig((prev) => ({
                            ...prev,
                            notifications: {
                              ...prev.notifications!,
                              time: e.target.value,
                            },
                          }))
                        }
                        className="w-24 p-2 rounded-xl bg-slate-50 dark:bg-black/20 text-xs font-bold outline-none border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white appearance-none text-center"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* --------- ALGORITMO --------- */}
          {activeTab === "algoritmo" && (
            <div className="space-y-6 animate-fade-in">
              <div className="p-5 bg-white dark:bg-white/5 rounded-[24px] space-y-4 border border-slate-100 dark:border-white/5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-slate-800 dark:text-white flex items-center gap-2">
                    <Zap size={18} className="text-amber-500" /> Revisão adaptativa · FSRS-7
                  </h4>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={tempConfig.useFSRS || false}
                      onChange={(e) =>
                        setTempConfig((prev: any) => ({
                          ...prev,
                          useFSRS: e.target.checked,
                        }))
                      }
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-zinc-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
                  </label>
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Usa seu histórico de conclusões, acertos e dificuldade para calcular a próxima revisão. Mantém uma revisão futura por tema, por tantos anos quanto você continuar estudando.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="text-sm text-slate-600 dark:text-slate-300">Retenção desejada (%)
                    <input aria-label="Retenção desejada (%)" type="number" min="80" max="97" step="1" value={Math.round((tempConfig.fsrsRetention ?? 0.9) * 100)} onChange={e => setTempConfig(p => ({ ...p, fsrsRetention: Math.min(97, Math.max(80, Number(e.target.value) || 90)) / 100 }))} className="mt-2 w-full rounded-xl border p-3 bg-slate-50 dark:bg-zinc-900" />
                  </label>
                  <label className="text-sm text-slate-600 dark:text-slate-300">Intervalo máximo (dias)
                    <input aria-label="Intervalo máximo (dias)" type="number" min="1" max="36500" value={tempConfig.fsrsMaximumInterval ?? 730} onChange={e => setTempConfig(p => ({ ...p, fsrsMaximumInterval: Math.min(36500, Math.max(1, Number(e.target.value) || 730)) }))} className="mt-2 w-full rounded-xl border p-3 bg-slate-50 dark:bg-zinc-900" />
                  </label>
                </div>
                <p className="text-xs text-slate-500">Mais retenção significa revisões mais frequentes. Acertos em questões são uma estimativa de lembrança, não uma medição direta de memória. Intervalos personalizados abaixo se aplicam ao modo fixo.</p>

                <div className="space-y-1.5 pt-4 border-t border-slate-100 dark:border-white/5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Intervalos Padrão (em dias, separados por vírgula)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 1, 7, 30, 90"
                    value={tempConfig.customReviewIntervals?.join(", ") || ""}
                    onChange={(e) => {
                      const intervals = e.target.value.split(",").map(Function.prototype.call, String.prototype.trim).map(Number).filter(n => !isNaN(n) && n > 0);
                      setTempConfig((prev: any) => ({
                        ...prev,
                        customReviewIntervals: intervals.length > 0 ? intervals : undefined,
                      }));
                    }}
                    className="w-full p-3 rounded-xl bg-slate-50 dark:bg-black/20 text-xs font-bold outline-none border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  />
                  <p className="text-[10px] text-slate-500">Substitui o padrão de 5 revisões se o FSRS não estiver ativo ou se quiser começar matérias com outra base.</p>
                </div>
              </div>

              <div className="p-5 bg-white dark:bg-white/5 rounded-[24px] space-y-4 border border-slate-100 dark:border-white/5 shadow-sm">
                <h4 className="font-bold text-sm text-slate-800 dark:text-white flex items-center gap-2">
                  <Target size={18} className="text-blue-500" /> Limites de
                  Agendamento
                </h4>
                <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-white/5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Questões Máximas por Dia
                  </label>
                  <input
                    type="number"
                    value={tempConfig.dailyQuestionLimit || 150}
                    onChange={(e) =>
                      setTempConfig((prev: any) => ({
                        ...prev,
                        dailyQuestionLimit: Number(e.target.value),
                      }))
                    }
                    className="w-full p-3 rounded-xl bg-slate-50 dark:bg-black/20 text-xs font-bold outline-none border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white appearance-none"
                  />
                </div>
              </div>

              <div className="p-5 bg-white dark:bg-white/5 rounded-[24px] space-y-4 border border-slate-100 dark:border-white/5 shadow-sm">
                <div>
                  <h4 className="font-bold text-sm text-slate-800 dark:text-white flex items-center justify-between">
                    Otimização Manual{" "}
                    <button
                      onClick={onShowOptimizationInfo}
                      className="p-1 text-slate-400 hover:text-blue-500"
                    >
                      <Info size={16} />
                    </button>
                  </h4>
                  <p className="text-[10px] text-slate-500 mb-4 mt-1">
                    Reorganiza todo o seu histórico e agenda manualmente.
                  </p>
                </div>
                <button
                  onClick={runOptimization}
                  className="w-full p-4 bg-gradient-to-br from-cyan-500 to-blue-600 text-white rounded-2xl flex items-center justify-center gap-2 active:scale-95 shadow-lg shadow-blue-500/30 hover:scale-[1.02] transition-all"
                >
                  <Zap size={18} className="text-white" />{" "}
                  <span className="font-bold uppercase tracking-wide text-xs">
                    Otimizar Cronograma
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* --------- PREMIUM --------- */}
          {activeTab === "premium" && (
            <div className="space-y-6 animate-fade-in relative min-h-[300px]">
              {/* Premium Lock Overlay (If not premium) */}
              {!tempConfig.isPremium && (
                <div className="absolute inset-0 z-10 bg-white/70 dark:bg-black/70 backdrop-blur-md rounded-3xl flex flex-col items-center justify-center p-6 text-center shadow-[0_0_50px_rgba(251,191,36,0.1)]">
                  <div className="w-16 h-16 bg-gradient-to-br from-amber-400 to-amber-600 text-white rounded-full flex items-center justify-center mb-4 shadow-xl shadow-amber-500/30">
                    <Star size={32} className="fill-white" />
                  </div>
                  <h3 className="text-xl font-black text-slate-800 dark:text-white mb-2">
                    Foco Automático
                  </h3>
                  <p className="text-sm font-medium text-slate-500 mb-6 max-w-[280px]">
                    Desaloque-se do gerenciamento. O sistema molda seu dia
                    ativamente baseado no método FSRS, limitando o acúmulo de
                    revisões.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setTempConfig((p: any) => ({ ...p, isPremium: true }))
                    }
                    className="px-8 py-4 bg-gradient-to-r from-slate-900 to-slate-800 dark:from-white dark:to-slate-200 text-white dark:text-slate-900 font-black rounded-xl shadow-xl transition-transform active:scale-95 uppercase tracking-widest text-xs"
                  >
                    Ativar Modo Pro (Dev)
                  </button>
                </div>
              )}

              <div className="p-6 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/10 dark:to-orange-900/10 rounded-[32px] space-y-6 border border-amber-200 dark:border-amber-500/20">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-lg text-amber-800 dark:text-amber-400 flex items-center gap-2">
                      <Sparkles size={20} className="fill-amber-500" />{" "}
                      Otimização Dinâmica
                    </h4>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        className="sr-only peer"
                        checked={tempConfig.autoOptimize || false}
                        onChange={(e) =>
                          setTempConfig((prev) => ({
                            ...prev,
                            autoOptimize: e.target.checked,
                          }))
                        }
                        disabled={!tempConfig.isPremium}
                      />
                      <div className="w-12 h-7 bg-amber-200/50 peer-focus:outline-none rounded-full peer dark:bg-zinc-800 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all dark:border-gray-600 peer-checked:bg-amber-500"></div>
                    </label>
                  </div>
                  <p className="text-xs text-amber-700/80 dark:text-amber-400/80 leading-relaxed font-medium">
                    Todos os dias, o agendamento local recalcula a prioridade das suas
                    revisões, impedindo que os números de "tarefas do dia" saiam
                    de controle, priorizando sempre as essenciais para o seu
                    aproveitamento.
                  </p>
                </div>
                <div className="p-4 bg-white/60 dark:bg-black/30 rounded-2xl flex items-center justify-between shadow-sm">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wide">
                      Teto Diário
                    </span>
                    <span className="text-[10px] text-amber-700/60 dark:text-amber-400/60">
                      Máx. permitida por dia
                    </span>
                  </div>
                  <input
                    type="number"
                    min="10"
                    max="500"
                    disabled={!tempConfig.isPremium}
                    value={tempConfig.dailyQuestionLimit || 200}
                    onChange={(e) =>
                      setTempConfig({
                        ...tempConfig,
                        dailyQuestionLimit: parseInt(e.target.value) || 200,
                      })
                    }
                    className="w-20 p-2.5 text-center rounded-xl bg-white dark:bg-black/50 border border-amber-200 dark:border-amber-500/20 text-sm font-black text-amber-900 dark:text-amber-300 outline-none focus:border-amber-500 shadow-inner"
                  />
                </div>
              </div>
            </div>
          )}

          {/* --------- DADOS --------- */}
          {activeTab === "dados" && (
            <div className="space-y-6 animate-fade-in">
              <div className="p-5 bg-white dark:bg-white/5 rounded-[24px] border border-slate-100 dark:border-white/10 space-y-4 shadow-sm">
                <div>
                  <h4 className="font-bold text-sm text-slate-800 dark:text-white flex items-center gap-2">
                    <Cloud size={18} className="text-blue-500" /> Backup em
                    Nuvem
                  </h4>
                  <p className="text-[10px] text-slate-500 mt-1 mb-4">
                    Use um código simples para acessar seus estudos nos seus
                    seus dispositivos.
                  </p>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">
                    Código de sincronização
                  </label>
                  <input
                    type="password"
                    value={tempKey}
                    onChange={(e) => setTempKey(e.target.value)}
                    placeholder="Ex.: estudante-ana"
                    className="w-full bg-slate-50 dark:bg-black/20 text-slate-900 dark:text-white p-3.5 rounded-xl text-sm font-bold border border-slate-200 dark:border-white/5 outline-none focus:border-blue-500/50"
                  />
                  <button type="button" onClick={() => setTempKey(crypto.randomUUID().replaceAll('-', ''))} className="mt-2 rounded-lg bg-blue-600 text-white px-4 py-3 text-sm">Gerar chave segura</button>
                  <p className="text-xs text-slate-500 mt-2">Use o mesmo código nos seus dispositivos. Quem conhece o código pode acessar os dados vinculados. Salvamos no aparelho imediatamente; o envio automático é agrupado a cada 10 minutos com alterações. O perfil prioritário usa 30 segundos. O botão de sincronizar permite antecipar o envio, com intervalo mínimo de 1 minuto.</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onExport}
                  className="p-4 bg-slate-100 dark:bg-zinc-800 rounded-2xl flex flex-col items-center gap-3 text-slate-700 dark:text-slate-300 font-bold active:scale-95 transition-all outline-none border border-black/5 dark:border-white/5 hover:bg-slate-200 dark:hover:bg-zinc-700"
                >
                  <Download size={24} />
                  <span className="text-[10px] uppercase tracking-wide">
                    Exportar Backup
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-4 bg-slate-100 dark:bg-zinc-800 rounded-2xl flex flex-col items-center gap-3 text-slate-700 dark:text-slate-300 font-bold active:scale-95 transition-all outline-none border border-black/5 dark:border-white/5 hover:bg-slate-200 dark:hover:bg-zinc-700"
                >
                  <Upload size={24} />
                  <span className="text-[10px] uppercase tracking-wide">
                    Importar Backup
                  </span>
                </button>
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept=".json"
                  onChange={onImport}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer Action */}
        <div className="p-4 border-t border-slate-100 dark:border-white/5 bg-white/80 dark:bg-[#121214]/80 backdrop-blur-xl z-20 shrink-0">
          <button
            onClick={handleSave}
            className="w-full py-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-blue-600 dark:hover:bg-blue-500 font-black rounded-[20px] shadow-xl active:scale-[0.98] transition-all uppercase tracking-widest text-xs flex justify-center items-center gap-2"
          >
            <Check size={16} strokeWidth={3} /> Salvar Alterações
          </button>
          <button
            onClick={onClose}
            className="w-full mt-3 py-2 text-slate-500 dark:text-slate-400 font-bold rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 active:scale-95 transition-all text-xs"
          >
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
};
