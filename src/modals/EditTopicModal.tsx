import { ArrowRight, ChevronDown, Edit2, History, LayoutList, Plus, Trash2, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AreaType, ImportanceType, Topic, UserConfig } from '../types';
import { AREAS, formatDate, generateSmartSchedule, getPerformanceColor, getTodayStr, IMPORTANCE_LEVELS } from '../utils';
import { notionURL } from '../utils/notion';
import { Modal } from './Modal';

export const EditTopicModal = ({
  isOpen,
  onClose,
  topic,
  onSave,
  onDelete,
  onEditReview,
  config,
}: {
  isOpen: boolean;
  onClose: () => void;
  topic: Topic | null;
  onSave: (t: Topic) => void;
  onDelete?: (id: string) => void;
  onEditReview?: (idx: number) => void;
  config?: UserConfig;
}) => {
  const [activeTab, setActiveTab] = useState<"details" | "history">("details");

  // Custom settings state
  const [intervalsStr, setIntervalsStr] = useState("");
  const [baseQuestions, setBaseQuestions] = useState<number | "">("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Linked Lessons State
  const [linkedLessons, setLinkedLessons] = useState<string[]>([]);
  const [newLessonInput, setNewLessonInput] = useState("");

  // Tags State
  const [tags, setTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState("");

  useEffect(() => {
    if (isOpen) {
      setActiveTab("details");
      if (topic) {
        if (topic.customSettings) {
          setIntervalsStr(topic.customSettings.intervals.join(", "));
          setBaseQuestions(topic.customSettings.baseQuestions);
          setShowAdvanced(true);
        } else {
          setIntervalsStr("");
          setBaseQuestions("");
          setShowAdvanced(false);
        }
        setLinkedLessons(topic.linkedLessons || []);
        setTags(topic.tags || []);
      } else {
        setIntervalsStr("");
        setBaseQuestions("");
        setShowAdvanced(false);
        setLinkedLessons([]);
        setTags([]);
      }
      setNewLessonInput("");
      setNewTagInput("");
    }
  }, [isOpen, topic]);

  if (!isOpen) return null;

  const safeTopic = topic || ({} as Topic);
  const isNew = !safeTopic.id;

  const handleAddLesson = (lesson: string) => {
    if (lesson && !linkedLessons.includes(lesson)) {
      setLinkedLessons([...linkedLessons, lesson]);
      setNewLessonInput("");
    }
  };

  const handleRemoveLesson = (index: number) => {
    setLinkedLessons(linkedLessons.filter((_, i) => i !== index));
  };

  const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (newTagInput.trim()) {
        const newTag = newTagInput.trim();
        if (!tags.includes(newTag)) {
          setTags([...tags, newTag]);
        }
        setNewTagInput("");
      }
    }
  };

  const handleRemoveTag = (index: number) => {
    setTags(tags.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);

    const title = (fd.get("title") as string).trim();
    if (!title) { toast.error("Informe o nome da matéria."); return; }
    const subarea = fd.get("subarea") as string;
    const area = fd.get("area") as AreaType;
    const importance = fd.get("importance") as ImportanceType;
    const studyDate = fd.get("date") as string;

    let notionLink = '', notionEmbedUrl = '';
    try { notionLink = notionURL(String(fd.get('notionLink') || '')); notionEmbedUrl = notionURL(String(fd.get('notionEmbedUrl') || '')); }
    catch (error) { toast.error((error as Error).message); return; }
    let customSettings = undefined;
    if (showAdvanced && intervalsStr.trim()) {
      const intervals = intervalsStr.split(",").map(s => Number(s.trim()));
      if (intervals.some(n => !Number.isInteger(n) || n < 1 || n > 730)) {
        toast.error("Use intervalos inteiros entre 1 e 730 dias, separados por vírgula."); return;
      }
      const baseQ =
        typeof baseQuestions === "number"
          ? baseQuestions
          : IMPORTANCE_LEVELS.find((i) => i.id === importance)?.baseQ || 20;
      if (intervals.length > 0) {
        customSettings = { intervals, baseQuestions: baseQ };
      }
    }

    const reviews = isNew ? generateSmartSchedule(studyDate, config?.examDate, importance, [], undefined, customSettings) : safeTopic.reviews;

    const updated = {
      ...safeTopic,
      title,
      subarea: subarea || "",
      tags: [...new Set([...tags, ...(newTagInput.trim() ? [newTagInput.trim()] : [])])],
      area,
      importance,
      status: (fd.get("topicStatus") || "backlog") as Topic["status"],
      studyDate,
      reviews,
      linkedLessons, notionLink, notionEmbedUrl,
      customSettings,
      updatedAt: Date.now(),
    };
    onSave(updated);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isNew ? "Nova matéria" : "Editar matéria"}
      creator
    >
      <div className="rf-editor-body">
        {!isNew && (
          <div className="flex p-2 bg-slate-50/50 dark:bg-white/5 border-b border-black/5 dark:border-white/5 backdrop-blur-sm">
            <button
              onClick={() => setActiveTab("details")}
              className={`flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-2 transition-all ${activeTab === "details" ? "bg-white dark:bg-white/10 shadow-sm text-blue-600 dark:text-blue-400" : "text-slate-400 hover:text-slate-600 dark:text-slate-500"}`}
            >
              <LayoutList size={14} /> Detalhes
            </button>
            <button
              onClick={() => setActiveTab("history")}
              className={`flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-2 transition-all ${activeTab === "history" ? "bg-white dark:bg-white/10 shadow-sm text-blue-600 dark:text-blue-400" : "text-slate-400 hover:text-slate-600 dark:text-slate-500"}`}
            >
              <History size={14} /> Histórico
            </button>
          </div>
        )}

        {activeTab === "details" ? (
          <form onSubmit={handleSubmit} className="rf-creator-form">
            <div className="rf-creator-scroll">
              <p className="rf-form-intro">Defina o que você vai estudar. O ReviewFlow organiza as próximas revisões.</p>
              <label className="rf-field">Nome da matéria
                <input name="title" defaultValue={safeTopic.title || ""} autoFocus required maxLength={200} placeholder="Ex.: Diabetes ou Direito constitucional" />
              </label>
              <div className="rf-form-grid">
                <label className="rf-field">Área do conhecimento
                  <select name="area" defaultValue={safeTopic.area || "geral"}>
                    {AREAS.map(a => <option key={a.id} value={a.id}>{a.full}</option>)}
                  </select>
                </label>
                <label className="rf-field">Data de início
                  <input name="date" type="date" required defaultValue={safeTopic.studyDate || getTodayStr()} />
                </label>
              </div>
              <fieldset className="rf-priority">
                <legend>Prioridade</legend>
                <div className="rf-priority-options">
                  {(["optional", "low", "medium", "high", "extreme"] as const).map(lvl => <label key={lvl}>
                    <input type="radio" name="importance" value={lvl} defaultChecked={(safeTopic.importance || "medium") === lvl} />
                    <span>{IMPORTANCE_LEVELS.find(level => level.id === lvl)?.label}</span>
                  </label>)}
                </div>
                <p className="rf-field-hint">Define o volume de questões sugerido para as revisões.</p>
              </fieldset>
              <details className="rf-form-section">
                <summary>Anotações no Notion <span>Por matéria</span><ChevronDown size={16} /></summary>
                <div className="rf-section-fields">
                  <label className="rf-field">Link da página<input name="notionLink" defaultValue={safeTopic.notionLink || ""} placeholder="https://…notion.site/cardiologia…" /></label>
                  <label className="rf-field">Incorporar dentro do app (opcional)<textarea name="notionEmbedUrl" defaultValue={safeTopic.notionEmbedUrl || ""} placeholder="Cole o código de Incorporar esta página ou o endereço src do iframe" rows={2} /></label>
                  <p className="rf-field-hint">No Notion publicado, use Incorporar esta página e copie o código. Páginas privadas continuam acessíveis pelo botão Abrir no Notion.</p>
                </div>
              </details>
              <details className="rf-form-section">
                <summary>Organização <span>Opcional</span><ChevronDown size={16} /></summary>
                <div className="rf-section-fields">
                  <label className="rf-field">Etapa no quadro Kanban<select name="topicStatus" defaultValue={safeTopic.status || 'backlog'}><option value="backlog">A fazer</option><option value="studying">Estudando</option><option value="reviewing">Revisando</option><option value="mastered">Dominado</option></select></label>
                  <label className="rf-field">Tópico específico
                    <input name="subarea" defaultValue={safeTopic.subarea || ""} placeholder="Ex.: Endocrinologia" />
                  </label>
                  <label className="rf-field">Tags
                    <input value={newTagInput} onChange={e => setNewTagInput(e.target.value)} onKeyDown={handleAddTag} placeholder="Digite e pressione Enter" />
                  </label>
                  {!!tags.length && <div className="rf-chips">{tags.map((tag, idx) => <span key={tag}>{tag}<button type="button" aria-label={`Remover tag ${tag}`} onClick={() => handleRemoveTag(idx)}><X size={13} /></button></span>)}</div>}
                  <label className="rf-field">Aulas vinculadas
                    <div className="rf-inline-field"><input value={newLessonInput} onChange={e => setNewLessonInput(e.target.value)} placeholder="Nome da aula" onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAddLesson(newLessonInput.trim()); } }} /><button type="button" aria-label="Adicionar aula" onClick={() => handleAddLesson(newLessonInput.trim())}><Plus size={18} /></button></div>
                  </label>
                  {!!linkedLessons.length && <div className="rf-chips">{linkedLessons.map((lesson, idx) => <span key={lesson}>{lesson}<button type="button" aria-label={`Remover aula ${lesson}`} onClick={() => handleRemoveLesson(idx)}><X size={13} /></button></span>)}</div>}
                </div>
              </details>
              <div className="rf-form-section">
                <button type="button" className="rf-section-toggle" aria-expanded={showAdvanced} onClick={() => setShowAdvanced(!showAdvanced)}>Personalizar revisões <span>Avançado</span><ChevronDown size={16} /></button>
                {showAdvanced && <div className="rf-section-fields">
                  <p className="rf-field-hint">Deixe os intervalos vazios para usar o algoritmo definido nas configurações.</p>
                  <label className="rf-field">Intervalos em dias<input value={intervalsStr} onChange={e => setIntervalsStr(e.target.value)} placeholder="1, 7, 15, 30" /></label>
                  <label className="rf-field">Meta de questões por revisão<input type="number" min="1" step="1" value={baseQuestions} onChange={e => setBaseQuestions(e.target.value === "" ? "" : Number(e.target.value))} placeholder="Ex.: 20" /></label>
                </div>}
              </div>
            </div>
            <div className="rf-form-footer">
              {onDelete && !isNew && <button className="rf-delete" type="button" onClick={() => { if (window.confirm("Tem certeza que deseja excluir esta matéria?")) { onDelete(safeTopic.id); onClose(); } }}><Trash2 size={16} />Excluir</button>}
              <button className="rf-cancel" type="button" onClick={onClose}>Cancelar</button>
              <button className="rf-save" type="submit">{isNew ? "Criar matéria" : "Salvar alterações"}<ArrowRight size={16} /></button>
            </div>
          </form>
        ) : (
          // ... (Keep existing history tab) ...
          <div className="p-4 space-y-3">
            <div className="text-xs text-slate-400 font-bold uppercase tracking-wide text-center mb-2">
              Cronograma de Revisões
            </div>
            {safeTopic.reviews.map((r, i) => {
              const isDone = r.done;
              const isLate = !isDone && r.date < getTodayStr();
              const acc =
                r.total > 0 ? Math.round((r.correct / r.total) * 100) : 0;
              return (
                <div
                  key={i}
                  className={`p-4 rounded-2xl border ${isDone ? "bg-white dark:bg-white/5 border-slate-100 dark:border-white/5" : "bg-slate-50 dark:bg-white/5 border-dashed border-slate-200 dark:border-white/5"} flex items-center justify-between group transition-all hover:border-slate-300 dark:hover:border-white/20`}
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center text-[10px] font-bold uppercase shadow-sm ${isDone ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20" : "bg-slate-200 text-slate-500 dark:bg-white/10"}`}
                    >
                      {r.label.split(":")[0]}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {formatDate(r.date)}
                      </div>
                      <div className="text-[10px] font-bold text-slate-400">
                        {r.label}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {isDone ? (
                      <div className="text-right">
                        <div
                          className={`text-xs font-black ${getPerformanceColor(acc, 80, "text")}`}
                        >
                          {acc}%
                        </div>
                        <div className="text-[9px] font-bold text-slate-400">
                          {r.correct}/{r.total}
                        </div>
                      </div>
                    ) : (
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-2">
                        {isLate ? (
                          <span className="text-red-400 bg-red-50 dark:bg-red-900/20 px-2 py-1 rounded-md">
                            Atrasado
                          </span>
                        ) : (
                          "Pendente"
                        )}
                      </div>
                    )}
                    {onEditReview && (
                      <button
                        onClick={() => onEditReview(i)}
                        className="p-2 hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                      >
                        <Edit2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
};

// ... (Rest of modals.tsx remain unchanged) ...
