import React, { useState, useEffect } from 'react';
import { X, Save, Calculator, FileText, AlertCircle, Loader2 } from 'lucide-react';
import { AnalysisSession, AnalysisData } from '../types';

interface ManualAnalysisModalProps {
  initialSession?: AnalysisSession | null;
  onClose: () => void;
  onSave: (session: AnalysisSession) => Promise<void>;
}

export const ManualAnalysisModal: React.FC<ManualAnalysisModalProps> = ({ initialSession, onClose, onSave }) => {
  const [requiredSpace, setRequiredSpace] = useState<string>('');
  const [availableSpace, setAvailableSpace] = useState<string>('');
  const [aiAnalysis, setAiAnalysis] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (initialSession) {
      setRequiredSpace(initialSession.calculations.requiredSpace.toString());
      setAvailableSpace(initialSession.calculations.availableSpace.toString());
      setAiAnalysis(initialSession.aiAnalysis || '');
    }
  }, [initialSession]);

  const discrepancy = (parseFloat(availableSpace || '0') - parseFloat(requiredSpace || '0'));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    const calculations: AnalysisData = {
      requiredSpace: parseFloat(requiredSpace) || 0,
      availableSpace: parseFloat(availableSpace) || 0,
      discrepancy: discrepancy
    };

    const session: AnalysisSession = {
      id: initialSession ? initialSession.id : Math.random().toString(36).substr(2, 9),
      date: initialSession ? initialSession.date : new Date().toISOString(),
      aiAnalysis: aiAnalysis,
      calculations: calculations,
      measurementsCount: 0, // Manual entries have no 3D measurements
      measurements: [],
      previewImage: initialSession?.previewImage // Keep existing if any, or undefined
    };

    await onSave(session);
    setIsSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-white/20 scale-100 animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-100 p-1.5 rounded-lg text-indigo-600">
               <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-800 text-sm">{initialSession ? 'Editar Dados' : 'Análise Manual'}</h2>
              <p className="text-xs text-slate-500">Insira os valores calculados clinicamente</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 p-1 rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          
          {/* Inputs Grid */}
          <div className="grid grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Espaço Requerido (mm)</label>
              <input 
                type="number" 
                step="0.1"
                required
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-slate-300"
                value={requiredSpace}
                onChange={e => setRequiredSpace(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Espaço Disponível (mm)</label>
              <input 
                type="number" 
                step="0.1"
                required
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-slate-300"
                value={availableSpace}
                onChange={e => setAvailableSpace(e.target.value)}
                placeholder="0.00"
              />
            </div>
          </div>

          {/* Calculated Result */}
          <div className={`p-4 rounded-xl border flex items-center justify-between ${discrepancy < 0 ? 'bg-rose-50 border-rose-100' : 'bg-emerald-50 border-emerald-100'}`}>
             <div className="flex items-center gap-2">
                <AlertCircle className={`w-5 h-5 ${discrepancy < 0 ? 'text-rose-500' : 'text-emerald-500'}`} />
                <span className={`text-sm font-semibold ${discrepancy < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                  Discrepância Calculada
                </span>
             </div>
             <span className={`text-xl font-bold font-mono ${discrepancy < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
               {discrepancy > 0 ? '+' : ''}{discrepancy.toFixed(1)} mm
             </span>
          </div>

          {/* Text Area */}
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-2 flex items-center gap-2">
              <FileText className="w-3.5 h-3.5" />
              Laudo / Observações
            </label>
            <textarea 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all min-h-[120px]"
              value={aiAnalysis}
              onChange={e => setAiAnalysis(e.target.value)}
              placeholder="Digite o diagnóstico ou observações sobre este caso..."
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex gap-3">
             <button type="button" onClick={onClose} className="flex-1 px-4 py-3 rounded-xl border border-slate-200 text-slate-600 font-medium hover:bg-slate-50 transition-colors text-sm">Cancelar</button>
             <button 
              type="submit" 
              disabled={isSaving}
              className="flex-1 px-4 py-3 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all text-sm flex items-center justify-center gap-2 active:scale-95"
             >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Salvar Dados
             </button>
          </div>
        </form>
      </div>
    </div>
  );
};