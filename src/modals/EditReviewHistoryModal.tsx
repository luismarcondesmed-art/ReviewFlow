import React from 'react';
import { toast } from 'sonner';
import { Topic } from '../types';
import { Modal } from './Modal';

export const EditReviewHistoryModal = ({
  isOpen,
  onClose,
  topic,
  reviewIdx,
  onSave,
}: {
  isOpen: boolean;
  onClose: () => void;
  topic: Topic | null;
  reviewIdx: number | null;
  onSave: (data: { date: string; correct: number; total: number }) => void;
}) => {
  if (!isOpen || !topic || reviewIdx === null || !topic.reviews[reviewIdx]) return null;
  const review = topic.reviews[reviewIdx];
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const correct = Number(fd.get("correct")), total = Number(fd.get("total"));
    if (!Number.isInteger(total) || total < 1 || !Number.isInteger(correct) || correct < 0 || correct > total) { toast.error('Informe total positivo e acertos entre zero e o total.'); return; }
    onSave({
      date: fd.get("date") as string,
      correct: parseInt(fd.get("correct") as string),
      total: parseInt(fd.get("total") as string),
    });
    onClose();
  };
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Editar Registro">
      <form onSubmit={handleSubmit} className="p-6 space-y-6">
        <div className="text-center pb-2">
          <h4 className="font-bold text-slate-800 dark:text-white">
            {topic.title}
          </h4>
          <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">
            {review.label}
          </span>
        </div>
        <div className="space-y-2">
          <label className="text-[11px] font-bold text-slate-500 uppercase tracking-widest pl-1">
            Data Realizada
          </label>
          <input
            name="date"
            type="date"
            defaultValue={review.date}
            className="w-full p-4 rounded-2xl bg-white dark:bg-black/20 text-sm font-bold outline-none text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 appearance-none min-h-[54px]"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-[11px] font-bold text-emerald-600 uppercase tracking-widest pl-1">
              Acertos
            </label>
            <input
              name="correct"
              type="number"
              defaultValue={review.correct}
              className="w-full p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-900/10 text-emerald-600 font-black text-2xl text-center outline-none border border-emerald-100 dark:border-emerald-500/20 appearance-none"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-widest pl-1">
              Total
            </label>
            <input
              name="total"
              type="number"
              defaultValue={review.total}
              className="w-full p-4 rounded-2xl bg-white dark:bg-black/20 text-slate-700 dark:text-slate-200 font-black text-2xl text-center outline-none border border-slate-200 dark:border-white/10 appearance-none"
              required
            />
          </div>
        </div>
        <button className="w-full py-4 bg-blue-600 dark:bg-blue-500 text-white font-bold text-sm rounded-[20px] shadow-xl active:scale-[0.98] transition-all uppercase tracking-wide">
          Atualizar Registro
        </button>
      </form>
    </Modal>
  );
};
