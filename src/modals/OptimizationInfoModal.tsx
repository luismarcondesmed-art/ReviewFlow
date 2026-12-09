import { Info } from 'lucide-react';
import React from 'react';
import { Modal } from './Modal';

export const OptimizationInfoModal = ({ isOpen, onClose }: any) => {
  if (!isOpen) return null;
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Como Funciona a Otimização?"
    >
      <div className="p-6 space-y-6">
        <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
          <p>
            O algoritmo de otimização reajusta seu cronograma para garantir que
            você não perca revisões importantes.
          </p>
          <div className="flex gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0 font-bold">
              1
            </div>
            <div>
              <h4 className="font-bold text-slate-800 dark:text-white">
                Identificação de Atrasos
              </h4>
              <p className="text-xs mt-1 opacity-80">
                O sistema varre todo o banco de dados procurando revisões que
                deveriam ter sido feitas ontem ou antes (atraso maior que 1
                dia).
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-amber-600 shrink-0 font-bold">
              2
            </div>
            <div>
              <h4 className="font-bold text-slate-800 dark:text-white">
                Priorização Inteligente
              </h4>
              <p className="text-xs mt-1 opacity-80">
                As revisões são ordenadas. Matérias mais antigas e de alta
                importância ganham prioridade para serem agendadas para{" "}
                <strong>Hoje</strong>.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 shrink-0 font-bold">
              3
            </div>
            <div>
              <h4 className="font-bold text-slate-800 dark:text-white">
                Remanejamento Futuro
              </h4>
              <p className="text-xs mt-1 opacity-80">
                Se uma revisão R1 atrasada é movida para hoje, as revisões
                futuras (R2, R3) desse tópico também são empurradas para frente,
                mantendo o intervalo de espaçamento correto.
              </p>
            </div>
          </div>
        </div>
        <div className="bg-slate-50 dark:bg-white/5 p-4 rounded-2xl text-xs font-medium text-slate-500 border border-slate-100 dark:border-white/5 flex gap-2">
          <Info className="shrink-0" size={16} />
          <p>
            Use esta função quando acumular muitas matérias. O sistema tentará
            limpar seu backlog trazendo o essencial para hoje.
          </p>
        </div>
        <button
          onClick={onClose}
          className="w-full py-4 bg-blue-600 dark:bg-blue-500 text-white font-bold text-sm rounded-[20px] uppercase tracking-wide"
        >
          Entendi
        </button>
      </div>
    </Modal>
  );
};
