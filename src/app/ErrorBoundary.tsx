import { AlertCircle } from 'lucide-react';
import React from 'react';
import { localStore } from '../services/localStore';

// --- Loading Skeleton ---
export const LoadingSpinner = () => (
    <div className="flex flex-col h-full w-full items-center justify-center p-10 gap-4 animate-fade-in">
        <div className="relative">
            <div className="w-12 h-12 rounded-full border-4 border-slate-100 dark:border-white/10"></div>
            <div className="absolute top-0 left-0 w-12 h-12 rounded-full border-4 border-slate-500 border-t-transparent animate-spin"></div>
        </div>
        <span className="text-xs font-bold text-slate-400 uppercase tracking-widest animate-pulse">Carregando</span>
    </div>
);

// --- Error Boundary ---
export class ErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean, error: Error | null}> {
    constructor(props: {children: React.ReactNode}) {
        super(props);
        this.state = { hasError: false, error: null };
    }
    static getDerivedStateFromError(error: Error) {
        return { hasError: true, error };
    }
    componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
        console.error("Uncaught error:", error, errorInfo);
    }
    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen bg-slate-50 dark:bg-[#141415] flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-900 p-8 rounded-3xl shadow-xl max-w-md w-full text-center border border-red-100 dark:border-red-900/30">
                        <AlertCircle size={48} className="text-red-500 mx-auto mb-4" />
                        <h1 className="text-2xl font-black text-slate-800 dark:text-slate-200 mb-2">Ops, algo deu errado!</h1>
                        <p className="text-slate-500 dark:text-slate-400 mb-6 text-sm">
                            Ocorreu um erro inesperado. Seus dados locais foram mantidos. Tente recarregar ou exporte uma cópia para recuperação.
                        </p>
                        <div className="flex flex-col gap-3">
                            <button 
                                onClick={() => window.location.reload()} 
                                className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700 transition-colors"
                            >
                                Recarregar Página
                            </button>
                            <button 
                                onClick={async () => {
                                    try {
                                        const raw = await localStore.exportAll();
                                        const url = URL.createObjectURL(new Blob([JSON.stringify({ recoveryVersion: 1, raw }, null, 2)], { type: 'application/json' }));
                                        const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'reviewflow-recuperacao.json'; anchor.click(); URL.revokeObjectURL(url);
                                    } catch { window.alert('Não foi possível exportar. Mantenha esta aba aberta para recuperar os dados.'); }
                                }} 
                                className="w-full bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 font-bold py-3 rounded-xl hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors"
                            >
                                Exportar cópia para recuperação
                            </button>
                        </div>
                        {this.state.error && (
                            <div className="mt-6 p-3 bg-slate-100 dark:bg-black/50 rounded-lg text-left overflow-auto max-h-32">
                                <p className="text-xs font-mono text-slate-600 dark:text-slate-400 break-all">
                                    {this.state.error.toString()}
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}
