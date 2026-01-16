import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, Save, Loader2, Calculator, AlertCircle, FileText, CheckCircle2, ChevronRight, LayoutGrid, BrainCircuit, X } from 'lucide-react';
import { AnalysisSession, Patient, LegacyToothGroup } from '../types';
import ReactMarkdown from 'react-markdown';

interface ManualAnalysisDetailsProps {
  patient: Patient;
  session: AnalysisSession;
  onClose: () => void;
  onSave: (session: AnalysisSession) => Promise<void>;
}

export const ManualAnalysisDetails: React.FC<ManualAnalysisDetailsProps> = ({ patient, session, onClose, onSave }) => {
  const [data, setData] = useState<any>(null);
  const [aiAnalysis, setAiAnalysis] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);

  // Initialize Data
  useEffect(() => {
    if (session.detailedAnalysis) {
      setData(JSON.parse(JSON.stringify(session.detailedAnalysis))); // Deep copy
      setAiAnalysis(session.aiAnalysis || '');
    } else {
       const simpleCalc = session.calculations;
       setData({
         groups: [
           {
             id: 'manual-total',
             name: 'Valores Totais',
             teeth: [],
             presentSpace: simpleCalc.availableSpace,
             requiredSpaces: { 'Total': simpleCalc.requiredSpace }
           }
         ]
       });
       setAiAnalysis(session.aiAnalysis || '');
    }
  }, [session]);

  // Recalculate totals
  const totals = useMemo(() => {
    if (!data || !data.groups) return { req: 0, av: 0, disc: 0 };
    
    let totalReq = 0;
    let totalAv = 0;

    data.groups.forEach((g: LegacyToothGroup) => {
       totalAv += (typeof g.presentSpace === 'string' ? parseFloat(g.presentSpace) : g.presentSpace) || 0;
       if (g.requiredSpaces) {
         Object.values(g.requiredSpaces).forEach((v: any) => totalReq += (parseFloat(v) || 0));
       }
    });

    return {
      req: totalReq,
      av: totalAv,
      disc: totalAv - totalReq
    };
  }, [data]);

  const handleGroupChange = (groupIndex: number, field: string, value: string, toothKey?: string) => {
    const newData = { ...data };
    const group = newData.groups[groupIndex];

    if (toothKey) {
       group.requiredSpaces[toothKey] = parseFloat(value);
    } else {
       group[field] = parseFloat(value);
    }
    setData(newData);
  };

  const handleSave = async () => {
    setIsSaving(true);
    const updatedSession: AnalysisSession = {
      ...session,
      aiAnalysis: aiAnalysis,
      calculations: {
        requiredSpace: totals.req,
        availableSpace: totals.av,
        discrepancy: totals.disc
      },
      detailedAnalysis: data
    };
    await onSave(updatedSession);
    setIsSaving(false);
  };

  if (!data) return <div className="flex items-center justify-center h-screen bg-[#FDFDFD]"><Loader2 className="w-6 h-6 text-slate-300 animate-spin" /></div>;

  return (
    <div className="fixed inset-0 z-50 bg-[#FDFDFD] text-slate-900 font-sans flex overflow-hidden animate-in fade-in duration-300">
      
      {/* Sidebar - Sleek & Minimal */}
      <div className="w-[360px] flex-shrink-0 bg-white border-r border-slate-100/80 flex flex-col h-full z-20 shadow-[4px_0_40px_rgba(0,0,0,0.01)]">
         {/* Sidebar Header */}
         <div className="h-20 flex items-center justify-between px-8 border-b border-slate-50">
            <button 
              onClick={onClose} 
              className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-50 text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-all active:scale-95"
            >
               <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex gap-2">
               {/* Optional actions */}
            </div>
         </div>

         {/* Sidebar Content */}
         <div className="flex-1 overflow-y-auto px-8 py-8 custom-scrollbar space-y-10">
            
            {/* Total Summary - Big & Bold */}
            <div className="space-y-6">
               <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Resumo Clínico</h3>
               
               <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                     <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1">Requerido</span>
                     <span className="text-xl font-bold text-slate-900 tracking-tight">{totals.req.toFixed(1)}<span className="text-sm text-slate-500 font-normal ml-0.5">mm</span></span>
                  </div>
                  <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                     <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1">Disponível</span>
                     <span className="text-xl font-bold text-slate-900 tracking-tight">{totals.av.toFixed(1)}<span className="text-sm text-slate-500 font-normal ml-0.5">mm</span></span>
                  </div>
               </div>

               <div className={`p-5 rounded-3xl border transition-colors duration-300 flex flex-col items-center justify-center text-center gap-1 ${
                 totals.disc < 0 
                   ? 'bg-rose-50/30 border-rose-100' 
                   : 'bg-emerald-50/30 border-emerald-100'
               }`}>
                  <span className={`text-[10px] font-bold uppercase tracking-widest ${totals.disc < 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                    Discrepância Total
                  </span>
                  <span className={`text-4xl font-bold tracking-tighter ${totals.disc < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {totals.disc > 0 ? '+' : ''}{totals.disc.toFixed(1)}
                  </span>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${totals.disc < 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                    {totals.disc < 0 ? 'Apinhamento' : 'Diastema'}
                  </span>
               </div>
            </div>

            {/* AI Diagnosis Input */}
            <div className="space-y-4">
               <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                 <span>Diagnóstico & Notas</span>
               </h3>
               <div className="relative group">
                 <textarea 
                   value={aiAnalysis}
                   onChange={(e) => setAiAnalysis(e.target.value)}
                   className="w-full h-[240px] bg-slate-50/50 hover:bg-slate-50 focus:bg-white border border-transparent focus:border-indigo-100 rounded-2xl p-5 text-sm leading-7 text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/5 transition-all resize-none font-medium"
                   placeholder="Adicione suas observações clínicas ou gere um diagnóstico..."
                 />
                 <div className="absolute bottom-4 right-4 pointer-events-none opacity-0 group-focus-within:opacity-100 transition-opacity">
                    <BrainCircuit className="w-4 h-4 text-indigo-300" />
                 </div>
               </div>
            </div>
         </div>

         {/* Footer Action */}
         <div className="p-8 pt-0 bg-white">
            <button 
               onClick={handleSave}
               disabled={isSaving}
               className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold text-sm hover:bg-slate-800 transition-all flex items-center justify-center gap-2 shadow-xl shadow-slate-200 active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed"
            >
               {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
               Salvar Análise
            </button>
         </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto bg-[#FDFDFD] p-10 lg:p-14 custom-scrollbar">
         <div className="max-w-5xl mx-auto">
            
            {/* Header */}
            <header className="mb-12 flex items-end justify-between">
               <div>
                  <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight mb-3">{patient.name}</h1>
                  <div className="flex items-center gap-3 text-slate-500 font-medium text-sm">
                     <span className="bg-slate-100 px-2 py-0.5 rounded-md text-slate-600 text-xs font-bold">Pront: {patient.recordNumber}</span>
                     <span>•</span>
                     <span>{new Date(session.date).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                  </div>
               </div>
               
               {/* Optional Header Stat or Action */}
               <div className="hidden lg:block">
                  <div className="flex -space-x-2">
                     {['#F43F5E', '#10B981', '#6366F1'].map((color, i) => (
                        <div key={i} className="w-8 h-8 rounded-full border-2 border-white flex items-center justify-center text-[10px] text-white font-bold" style={{ backgroundColor: color, opacity: 0.8 }}>
                           {i+1}
                        </div>
                     ))}
                  </div>
               </div>
            </header>

            {/* Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 pb-32">
               {data.groups.map((group: LegacyToothGroup, idx: number) => (
                  <div key={idx} className="group bg-white rounded-[32px] p-8 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.06)] border border-slate-100/60 transition-all duration-300 relative overflow-hidden">
                     
                     {/* Decorative Top Accent */}
                     <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-slate-100 via-slate-50 to-slate-100 opacity-50"></div>

                     {/* Card Header */}
                     <div className="flex items-start justify-between mb-8">
                        <div>
                           <div className="flex items-center gap-3 mb-1">
                              <span className="w-8 h-8 flex items-center justify-center bg-indigo-50 text-indigo-600 rounded-full text-xs font-bold font-mono">
                                 {group.teeth.length > 0 ? group.teeth[0] : '#'}
                              </span>
                              <h3 className="text-lg font-bold text-slate-900">{group.name}</h3>
                           </div>
                           <p className="text-xs text-slate-500 pl-11 font-medium">Segmento dentário</p>
                        </div>
                     </div>

                     <div className="space-y-8">
                        {/* Required Spaces Inputs */}
                        <div className="bg-slate-50/50 rounded-2xl p-5 border border-slate-50">
                           <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4 block">Espaço Requerido</label>
                           <div className="grid grid-cols-2 gap-4">
                              {group.requiredSpaces && Object.entries(group.requiredSpaces).map(([tooth, value]) => (
                                 <div key={tooth} className="relative group/input">
                                    <div className="absolute -top-2 left-3 px-1 bg-slate-50/50 text-[10px] font-bold text-slate-400 z-10">
                                       Dente {tooth}
                                    </div>
                                    <input 
                                       type="number" 
                                       step="0.1"
                                       value={value}
                                       onChange={(e) => handleGroupChange(idx, 'requiredSpaces', e.target.value, tooth)}
                                       className="w-full bg-white hover:bg-slate-50 focus:bg-white border-none rounded-xl px-4 py-3 text-sm font-mono font-bold text-slate-900 shadow-sm focus:ring-2 focus:ring-indigo-500/10 transition-all text-right placeholder:text-slate-300"
                                       placeholder="0.0"
                                    />
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-medium group-focus-within/input:text-indigo-400">mm</span>
                                 </div>
                              ))}
                              {(!group.requiredSpaces || Object.keys(group.requiredSpaces).length === 0) && (
                                  <div className="col-span-2 text-center text-xs text-slate-400 italic py-2">
                                     Sem dados individuais.
                                  </div>
                              )}
                           </div>
                        </div>

                        {/* Available Space Input */}
                        <div>
                           <label className="flex items-center justify-between text-[10px] font-bold text-emerald-600 uppercase tracking-widest mb-3 px-1">
                              <span className="flex items-center gap-1.5"><LayoutGrid className="w-3 h-3" /> Disponível no Segmento</span>
                              {group.presentSpace > 0 && (
                                 <span className="bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded text-[9px] font-bold">Ativo</span>
                              )}
                           </label>
                           <div className="relative group/available">
                              <input 
                                 type="number" 
                                 step="0.1"
                                 value={group.presentSpace}
                                 onChange={(e) => handleGroupChange(idx, 'presentSpace', e.target.value)}
                                 className="w-full bg-emerald-50/30 hover:bg-emerald-50/50 focus:bg-white border border-transparent focus:border-emerald-200 rounded-2xl px-5 py-4 text-xl font-mono font-bold text-emerald-700 focus:ring-4 focus:ring-emerald-500/10 transition-all"
                                 placeholder="0.0"
                              />
                              <span className="absolute right-5 top-1/2 -translate-y-1/2 text-sm font-medium text-emerald-500 pointer-events-none">mm</span>
                           </div>
                        </div>
                     </div>
                  </div>
               ))}
            </div>
         </div>
      </div>
    </div>
  );
};