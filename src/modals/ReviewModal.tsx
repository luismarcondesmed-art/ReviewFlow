import { ChevronDown, Clock, Edit2, History } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { formatDate, getAreaTheme, getPerformanceColor } from '../utils';
import { Modal } from './Modal';

export const ReviewModal = ({
  isOpen,
  onClose,
  topic,
  reviewIdx,
  onSubmit,
  targetAccuracy,
  onEditTopic,
}: any) => {
  const [formState, setFormState] = useState({
    correct: "",
    total: "20",
    difficulty: "medium",
    timeSpent: "",
  });
  const [showLessons, setShowLessons] = useState(false);

  useEffect(() => {
    if (isOpen && topic && reviewIdx !== null) {
      const target = topic.reviews[reviewIdx]?.targetQ || 20;
      setFormState({
        correct: "",
        total: String(target),
        difficulty: "medium",
        timeSpent: "",
      });
      setShowLessons(false);
    }
  }, [isOpen, topic, reviewIdx]);

  if (!isOpen || !topic || reviewIdx === null) return null;

  const currentReview = topic.reviews[reviewIdx];
  const correctNum = parseInt(formState.correct) || 0;
  const totalNum = parseInt(formState.total) || 1;
  const scorePercentage =
    totalNum > 0 ? Math.round((correctNum / totalNum) * 100) : 0;

  // Get history of previous reviews for this topic
  const previousReviews = topic.reviews
    .slice(0, reviewIdx)
    .filter((r: any) => r.done);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      correct: correctNum,
      total: totalNum,
      difficulty: formState.difficulty,
      timeSpent: (parseInt(formState.timeSpent) || 0) * 60, // Convert minutes to seconds
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Registrar Resultado"
      alignTopOnMobile={true}
    >
      <form onSubmit={handleFormSubmit} className="p-5 space-y-5">
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-1">
            <h4 className="font-black text-lg text-slate-800 dark:text-white leading-tight">
              {topic.title}
            </h4>
            {onEditTopic && (
              <button
                type="button"
                onClick={onEditTopic}
                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 rounded-lg transition-colors"
                title="Editar Disciplina/Matéria"
              >
                <Edit2 size={14} />
              </button>
            )}
          </div>
          <div className="flex items-center justify-center gap-2">
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${getAreaTheme(topic.area).bg} ${getAreaTheme(topic.area).text}`}
            >
              {topic.area}
            </span>
            <span className="text-xs text-slate-400 font-medium">
              {currentReview?.label}
            </span>
          </div>
          {topic.linkedLessons && topic.linkedLessons.length > 0 && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setShowLessons(!showLessons)}
                className="text-[10px] font-bold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 flex items-center justify-center gap-1 mx-auto transition-colors"
              >
                {showLessons ? "Ocultar Aulas" : "Ver Aulas Anexadas"}
                <ChevronDown
                  size={12}
                  className={`transition-transform ${showLessons ? "rotate-180" : ""}`}
                />
              </button>
              {showLessons && (
                <div className="mt-2 flex flex-col gap-1 max-h-24 overflow-y-auto custom-scrollbar bg-slate-50 dark:bg-white/5 p-2 rounded-xl border border-slate-100 dark:border-white/5 text-left">
                  {topic.linkedLessons.map((lesson: string, idx: number) => (
                    <div
                      key={idx}
                      className="text-[10px] font-medium text-slate-600 dark:text-slate-300 truncate flex justify-between"
                    >
                      <span>• {lesson}</span>
                      <span className="text-slate-400 font-bold">
                        ~
                        {Math.max(
                          1,
                          Math.round(
                            (currentReview?.targetQ || 20) /
                              topic.linkedLessons.length,
                          ),
                        )}
                        q
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div className="bg-slate-50 dark:bg-zinc-800/50 p-4 rounded-3xl border border-slate-200/60 dark:border-white/5 flex items-center justify-between transition-all focus-within:border-slate-400 focus-within:bg-slate-100 dark:focus-within:bg-white/5 dark:focus-within:border-white/20">
            <div className="flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                value={formState.correct}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, correct: e.target.value }))
                }
                onFocus={(e) => e.target.select()}
                className="w-16 text-right text-4xl font-black bg-transparent outline-none text-emerald-600 dark:text-emerald-400 p-0 appearance-none placeholder-slate-300 dark:placeholder-slate-600"
                placeholder="0"
                autoFocus
              />
              <span className="text-3xl font-black text-slate-300 dark:text-slate-600">
                /
              </span>
              <input
                type="number"
                inputMode="numeric"
                value={formState.total}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, total: e.target.value }))
                }
                onFocus={(e) => e.target.select()}
                className="w-16 text-left text-4xl font-black bg-transparent outline-none text-slate-800 dark:text-white p-0 appearance-none placeholder-slate-300 dark:placeholder-slate-600"
                placeholder="20"
              />
            </div>
            <div className="text-right">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
                Aproveitamento
              </div>
              <div
                className={`text-2xl font-black tracking-tight ${getPerformanceColor(scorePercentage, targetAccuracy, "text")}`}
              >
                {scorePercentage}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-50 dark:bg-zinc-800/50 p-3 rounded-2xl border border-slate-200/60 dark:border-white/5 flex flex-col items-center justify-center gap-2 transition-all focus-within:border-purple-500/50 focus-within:bg-purple-50/50 dark:focus-within:bg-purple-900/10">
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                <Clock size={10} /> Tempo Gasto
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  inputMode="numeric"
                  value={formState.timeSpent}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, timeSpent: e.target.value }))
                  }
                  className="w-10 text-center text-xl font-black bg-transparent outline-none text-slate-800 dark:text-white p-0 appearance-none placeholder-slate-300 dark:placeholder-slate-600"
                  placeholder="--"
                />
                <span className="text-xs font-bold text-slate-400">min</span>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-zinc-800/50 p-3 rounded-2xl border border-slate-200/60 dark:border-white/5 flex flex-col items-center justify-center gap-2">
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                Dificuldade
              </label>
              <div className="flex items-center gap-1 w-full justify-between px-1">
                {[
                  {
                    id: "easy",
                    emoji: "😄",
                    color:
                      "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400",
                  },
                  {
                    id: "medium",
                    emoji: "😐",
                    color:
                      "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400",
                  },
                  {
                    id: "hard",
                    emoji: "😓",
                    color:
                      "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400",
                  },
                ].map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() =>
                      setFormState((prev) => ({ ...prev, difficulty: lvl.id }))
                    }
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm transition-all ${formState.difficulty === lvl.id ? `scale-110 shadow-sm ${lvl.color}` : "opacity-40 grayscale hover:opacity-100 hover:grayscale-0"}`}
                    title={
                      lvl.id === "easy"
                        ? "Fácil"
                        : lvl.id === "medium"
                          ? "Médio"
                          : "Difícil"
                    }
                  >
                    {lvl.emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* History Section */}
        {previousReviews.length > 0 && (
          <div className="bg-slate-50 dark:bg-white/5 rounded-xl p-3 border border-slate-100 dark:border-white/5">
            <h5 className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1">
              <History size={10} /> Histórico
            </h5>
            <div className="space-y-1.5">
              {previousReviews.map((r: any, i: number) => {
                const rScore =
                  r.total > 0 ? Math.round((r.correct / r.total) * 100) : 0;
                return (
                  <div
                    key={i}
                    className="flex items-center justify-between text-xs border-b border-slate-100 dark:border-white/5 last:border-0 pb-1.5 last:pb-0"
                  >
                    <span className="font-bold text-slate-600 dark:text-slate-300">
                      {r.label}{" "}
                      <span className="text-[10px] text-slate-400 font-normal ml-1">
                        ({formatDate(r.date)})
                      </span>
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="text-slate-500 text-[10px]">
                        {r.correct}/{r.total} questões
                      </span>
                      <span
                        className={`font-bold ${getPerformanceColor(rScore, targetAccuracy, "text")}`}
                      >
                        {rScore}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2 pt-2">
          {onEditTopic && (
            <button
              type="button"
              onClick={onEditTopic}
              className="w-full py-3.5 bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 font-bold text-sm rounded-2xl hover:bg-slate-200 dark:hover:bg-white/20 transition-all flex items-center justify-center gap-2"
            >
              <Edit2 size={16} />
              Editar Disciplina/Matéria
            </button>
          )}
          <button
            type="submit"
            className="w-full py-3.5 bg-blue-600 dark:bg-blue-500 text-white font-bold text-sm rounded-2xl shadow-xl shadow-blue-500/20 active:scale-[0.98] transition-all uppercase tracking-wide"
          >
            Concluir Revisão
          </button>
        </div>
      </form>
    </Modal>
  );
};
