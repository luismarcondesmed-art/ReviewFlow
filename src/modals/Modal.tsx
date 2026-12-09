import { History, X } from 'lucide-react';
import React, { useEffect, useRef } from 'react';

export const Modal = ({
  isOpen,
  onClose,
  title,
  children,
  headerContent,
  alignTopOnMobile,
  fullScreen,
  hideHeader,
  creator = false,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children?: React.ReactNode;
  headerContent?: React.ReactNode;
  alignTopOnMobile?: boolean;
  fullScreen?: boolean;
  hideHeader?: boolean;
  creator?: boolean;
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      // History editing opens another dialog above this creator.
      const dialogs = Array.from(document.querySelectorAll('[role="dialog"]'));
      if (dialogs[dialogs.length - 1] !== dialogRef.current?.closest('[role="dialog"]')) return;
      const controls = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], summary, [tabindex="0"]') || []).filter(el => el.getClientRects().length > 0);
      const first = controls[0]; const last = controls[controls.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialogRef.current?.contains(document.activeElement))) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current?.contains(document.activeElement))) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', trapFocus);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', trapFocus);
      if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
    };
  }, [isOpen, creator]);
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      const dialogs = Array.from(document.querySelectorAll('[role="dialog"]'));
      if (e.key === "Escape" && dialogs[dialogs.length - 1] === dialogRef.current?.closest('[role="dialog"]')) onClose();
    };
    if (isOpen) window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  return (
    <div
      className={`fixed inset-0 z-[100] flex ${
        fullScreen 
          ? "items-center justify-center p-0 sm:p-4" 
          : alignTopOnMobile 
            ? "items-start pt-3 px-2 sm:px-4 sm:pt-0 sm:items-center" 
            : "items-end sm:items-center"
      } justify-center sm:p-4 p-0`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      {/* Backdrop with stronger blur for depth */}
      <div
        className="absolute inset-0 bg-slate-800/40 dark:bg-black/70 backdrop-blur-md transition-opacity duration-300 ease-out"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Container: Floating Glass Panel */}
      <div
        ref={dialogRef}
        className={`${creator ? "rf-creator-dialog" : ""} relative w-full ${fullScreen ? "max-w-md sm:max-w-2xl" : "max-w-md"} bg-white/95 dark:bg-[#121214]/95 backdrop-blur-xl ${
            fullScreen 
              ? "h-[100dvh] rounded-none sm:h-auto sm:rounded-[36px] sm:min-h-[500px]" 
              : alignTopOnMobile 
                ? "rounded-[28px] sm:rounded-[36px] max-h-[92dvh] sm:max-h-[85vh]" 
                : "rounded-t-[28px] sm:rounded-[36px] max-h-[88dvh] sm:max-h-[85vh] pb-[env(safe-area-inset-bottom)]"
        } shadow-[0_40px_80px_-15px_rgba(0,0,0,0.3)] dark:shadow-[0_40px_80px_-15px_rgba(0,0,0,0.8)] flex flex-col animate-slide-up sm:animate-scale-in border border-white/40 dark:border-white/10 overflow-hidden ring-1 ring-black/5 dark:ring-white/5`}
      >
        {/* Header */}
        {!hideHeader && (
            <div className="px-6 py-5 border-b border-black/5 dark:border-white/5 flex justify-between items-center z-10 sticky top-0 bg-white/50 dark:bg-[#121214]/50 backdrop-blur-xl">
            <div className="flex items-center gap-3">
                <h3
                id="modal-title"
                className="text-xl font-black text-slate-800 dark:text-slate-200 tracking-tight"
                >
                {title}
                </h3>
                {headerContent}
            </div>
            <button
                onClick={onClose}
                aria-label="Fechar"
                className="p-2 bg-black/5 dark:bg-slate-200/5 hover:bg-black/10 dark:hover:bg-white/10 rounded-full transition-all active:scale-90"
            >
                <X size={20} className="text-slate-500 dark:text-slate-300" />
            </button>
            </div>
        )}

        {/* Content */}
        <div className={`${creator ? "rf-creator-content" : ""} min-h-0 flex-1 overflow-y-auto p-0 scroll-smooth custom-scrollbar flex flex-col`}>
          {children}
        </div>
      </div>
    </div>
  );
};
