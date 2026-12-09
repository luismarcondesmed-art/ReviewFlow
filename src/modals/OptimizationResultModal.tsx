import { ArrowRight } from 'lucide-react';
import React from 'react';
import { formatDate, OptimizationChange } from '../utils';
import { Modal } from './Modal';

export const OptimizationResultModal = ({
  isOpen,
  onClose,
  onConfirm,
  changes,
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  changes: OptimizationChange[];
}) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Resultado da Otimização">
      <div className="flex flex-col h-[70vh]">
        <div className="p-6 pb-2">
          <p className="text-sm text-slate-500 font-medium mb-4">
            O algoritmo reorganizou sua agenda para equilibrar a carga diária.
            {changes.length === 0
              ? " Nenhuma alteração foi necessária."
              : ` Foram propostas ${changes.length} alterações.`}
          </p>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar px-6">
          {changes.length > 0 && (
            <div className="space-y-2">
              {changes.map((change, i) => (
                <div
                  key={i}
                  className="bg-slate-50 dark:bg-white/5 rounded-xl p-3 border border-slate-100 dark:border-white/5 flex items-center justify-between"
                >
                  <div className="overflow-hidden">
                    <div className="font-bold text-xs text-slate-800 dark:text-white truncate">
                      {change.title}
                    </div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase">
                      {change.label}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 ml-4 flex-shrink-0">
                    <div className="text-[10px] font-bold text-red-400 line-through decoration-red-400">
                      {formatDate(change.from)}
                    </div>
                    <ArrowRight size={12} className="text-slate-400" />
                    <div className="text-[10px] font-bold text-emerald-500">
                      {formatDate(change.to)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="p-6 pt-4 border-t border-slate-100 dark:border-white/5 mt-auto bg-white/50 dark:bg-[#121214]/50 backdrop-blur-md z-10 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-4 bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 font-bold rounded-[20px] active:scale-95 transition-all uppercase tracking-wide text-xs"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            className="flex-[2] py-4 bg-blue-600 dark:bg-blue-500 text-white font-bold rounded-[20px] active:scale-95 transition-all uppercase tracking-wide shadow-lg text-xs"
          >
            Confirmar
          </button>
        </div>
      </div>
    </Modal>
  );
};
