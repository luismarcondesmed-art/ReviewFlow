import { ArrowRight, ChevronDown, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Simulado, Topic } from '../types';
import { getTodayStr } from '../utils';
import { Modal } from './Modal';

export const SimuladoModal = ({ isOpen, onClose, simulado, onSave, onDelete, topics }: {
  isOpen: boolean; onClose: () => void; simulado: Simulado | null;
  onSave: (s: any) => void; onDelete?: (id: string) => void; topics: Topic[];
}) => {
  const [selectedDifficulties, setSelectedDifficulties] = useState<string[]>([]);
  const [selectedLessons, setSelectedLessons] = useState<string[]>([]);
  const [simTopicSearch, setSimTopicSearch] = useState("");
  const [expandedTopic, setExpandedTopic] = useState<string | null>(null);
  const [total, setTotal] = useState("100");
  const [correct, setCorrect] = useState("");
  useEffect(() => {
    if (!isOpen) return;
    setSelectedDifficulties(simulado?.difficultyTopics || []);
    setSelectedLessons(simulado?.difficultyLessons || []);
    setSimTopicSearch(""); setExpandedTopic(null);
    setTotal(String(simulado?.totalQuestions ?? 100));
    setCorrect(simulado ? String(simulado.correctCount) : "");
  }, [isOpen, simulado]);
  const filteredTopics = topics.filter(t => !t.deleted && (t.title.toLocaleLowerCase().includes(simTopicSearch.trim().toLocaleLowerCase()) || t.linkedLessons?.some(l => l.toLocaleLowerCase().includes(simTopicSearch.trim().toLocaleLowerCase()))));
  const validScore = correct !== "" && Number.isInteger(Number(correct)) && Number.isInteger(Number(total)) && Number(total) > 0 && Number(correct) >= 0 && Number(correct) <= Number(total);
  const toggle = (list: string[], value: string) => list.includes(value) ? list.filter(v => v !== value) : [...list, value];
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("institution") || "").trim();
    if (!name) { toast.error("Informe o nome do simulado."); return; }
    if (!validScore) { toast.error("Os acertos devem ficar entre zero e o total de questões."); return; }
    const date = new Date(String(fd.get("date")) + "T12:00:00");
    if (Number.isNaN(date.getTime())) { toast.error("Informe uma data válida."); return; }
    onSave({ id: simulado?.id, name, year: String(fd.get("year")), totalQuestions: Number(total), correctCount: Number(correct), dateTaken: date.toISOString(), difficultyTopics: selectedDifficulties, difficultyLessons: selectedLessons, updatedAt: Date.now() });
    onClose();
  };
  return <Modal isOpen={isOpen} onClose={onClose} title={simulado ? "Editar simulado" : "Registrar simulado"} creator>
    <form onSubmit={handleSubmit} className="rf-creator-form">
      <div className="rf-creator-scroll">
        <p className="rf-form-intro">Registre o resultado de uma prova para acompanhar sua evolução.</p>
        <label className="rf-field">Nome ou instituição
          <input name="institution" defaultValue={simulado?.name || ""} autoFocus required maxLength={200} placeholder="Ex.: USP — Simulado 01" />
        </label>
        <div className="rf-form-grid">
          <label className="rf-field">Data da realização<input name="date" type="date" required defaultValue={simulado ? simulado.dateTaken.split("T")[0] : getTodayStr()} /></label>
          <label className="rf-field">Ano da prova<input name="year" type="number" min="1900" max="9999" step="1" required defaultValue={simulado?.year || new Date().getFullYear()} /></label>
        </div>
        <section className="rf-score-section" aria-label="Resultado">
          <div className="rf-score-heading"><span>Seu resultado</span><output aria-live="polite">{validScore ? `${Math.round(Number(correct) / Number(total) * 100)}% de acertos` : "Preencha os acertos"}</output></div>
          <div className="rf-form-grid">
            <label className="rf-field">Total de questões<input name="total" type="number" inputMode="numeric" min="1" step="1" required value={total} onChange={e => setTotal(e.target.value)} /></label>
            <label className="rf-field">Acertos<input name="correct" type="number" inputMode="numeric" min="0" max={Number(total) > 0 ? total : undefined} step="1" required placeholder="0" value={correct} onChange={e => setCorrect(e.target.value)} aria-describedby="score-hint" /></label>
          </div>
          <p id="score-hint" className="rf-field-hint">{correct !== "" && !validScore ? "Use números inteiros: os acertos não podem ultrapassar o total." : "Conte cada questão uma única vez."}</p>
        </section>
        <details className="rf-form-section" key={`${isOpen}-${simulado?.id || 'new'}`} open={(simulado?.difficultyTopics?.length || simulado?.difficultyLessons?.length) ? true : undefined}>
          <summary>Temas para reforçar <span>{selectedDifficulties.length + selectedLessons.length || "Opcional"}</span><ChevronDown size={16} /></summary>
          <div className="rf-section-fields">
            <p className="rf-field-hint">Marque matérias ou aulas em que teve dificuldade. Aulas selecionadas recebem 10% a mais de questões.</p>
            <label className="rf-field"><span className="sr-only">Buscar matéria ou aula</span><input type="search" placeholder="Buscar matéria ou aula…" value={simTopicSearch} onChange={e => setSimTopicSearch(e.target.value)} /></label>
            <div className="rf-topic-picker">
              {filteredTopics.map(t => <div className="rf-topic-option" key={t.id}>
                <div className="rf-topic-option-row">
                  <label><input type="checkbox" checked={selectedDifficulties.includes(t.id)} onChange={() => setSelectedDifficulties(prev => toggle(prev, t.id))} /><span>{t.title}</span></label>
                  {!!t.linkedLessons?.length && <button type="button" aria-label={`Aulas de ${t.title}`} aria-expanded={expandedTopic === t.id} onClick={() => setExpandedTopic(expandedTopic === t.id ? null : t.id)}><ChevronDown size={16} /></button>}
                </div>
                {expandedTopic === t.id && <div className="rf-lesson-options">{t.linkedLessons?.map(l => <label key={l}><input type="checkbox" checked={selectedLessons.includes(l)} onChange={() => setSelectedLessons(prev => toggle(prev, l))} /><span>{l}</span></label>)}</div>}
              </div>)}
              {!filteredTopics.length && <p className="rf-empty-options">{topics.some(t => !t.deleted) ? "Nenhuma matéria encontrada para esta busca." : "Cadastre uma matéria para associá-la ao resultado."}</p>}
            </div>
          </div>
        </details>
      </div>
      <div className="rf-form-footer">
        {onDelete && simulado && <button type="button" className="rf-delete" onClick={() => { if (window.confirm("Tem certeza que deseja excluir este simulado?")) { onDelete(simulado.id); onClose(); } }}><Trash2 size={16} />Excluir</button>}
        <button type="button" className="rf-cancel" onClick={onClose}>Cancelar</button>
        <button type="submit" className="rf-save">Salvar resultado<ArrowRight size={16} /></button>
      </div>
    </form>
  </Modal>;
};
