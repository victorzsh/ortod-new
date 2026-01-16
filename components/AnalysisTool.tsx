import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { BrainCircuit, Activity, AlertTriangle, Ruler, Trash2, CheckCircle2, ChevronRight, Undo2, Redo2, PanelLeftClose, PanelLeftOpen, GripVertical, ChevronDown, LayoutGrid, Save, ArrowLeft, Loader2, Move3d, Plus } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import ModelViewer from './ModelViewer';
import { analyzeDentalScreenshot } from '../services/geminiService';
import { ViewerRef, Point3D, Measurement, ToolMode, AnalysisData, Patient, AnalysisSession, RenderedModel, ModelConfig } from '../types';
import * as THREE from 'three';

const TOOTH_OPTIONS = [
  { label: 'Quadrante 1 (Sup. Dir)', options: [11, 12, 13, 14, 15, 16, 17, 18] },
  { label: 'Quadrante 2 (Sup. Esq)', options: [21, 22, 23, 24, 25, 26, 27, 28] },
  { label: 'Quadrante 3 (Inf. Esq)', options: [31, 32, 33, 34, 35, 36, 37, 38] },
  { label: 'Quadrante 4 (Inf. Dir)', options: [41, 42, 43, 44, 45, 46, 47, 48] },
  { label: 'Decíduos Q5 (Sup. Dir)', options: [51, 52, 53, 54, 55] },
  { label: 'Decíduos Q6 (Sup. Esq)', options: [61, 62, 63, 64, 65] },
  { label: 'Decíduos Q7 (Inf. Esq)', options: [71, 72, 73, 74, 75] },
  { label: 'Decíduos Q8 (Inf. Dir)', options: [81, 82, 83, 84, 85] },
];

interface AnalysisToolProps {
  patient: Patient;
  files: File[];
  initialSession?: AnalysisSession | null;
  onClose: () => void;
  onSave: (session: AnalysisSession) => Promise<void>;
}

interface HistoryState {
  measurements: Measurement[];
}

interface TempPointState {
  point: Point3D;
  modelId?: string;
  localPoint?: Point3D;
}

const AnalysisTool: React.FC<AnalysisToolProps> = ({ patient, files, initialSession, onClose, onSave }) => {
  // Sidebar State
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  
  // Data State
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [models, setModels] = useState<RenderedModel[]>([]);
  
  // History State
  const [history, setHistory] = useState<HistoryState[]>([{ measurements: [] }]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const [activeTool, setActiveTool] = useState<ToolMode | null>(null);
  const [tempPoint, setTempPoint] = useState<TempPointState | null>(null);
  const [hoveredMeasurementId, setHoveredMeasurementId] = useState<string | null>(null);
  
  // AI State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Save State
  const [isSaving, setIsSaving] = useState(false);

  const viewerRef = useRef<ViewerRef>(null);
  const addFileRef = useRef<HTMLInputElement>(null);

  // Initial Load of Models
  useEffect(() => {
     if (files.length > 0 && models.length === 0) {
         // Check if we have saved configurations for these models in the session
         const savedConfigs = initialSession?.modelConfigs;

         const initialModels: RenderedModel[] = files.map((f: File, index) => {
             // Try to find a matching config by index (assuming file order is preserved)
             const config = savedConfigs && savedConfigs[index];
             
             return {
                 id: Math.random().toString(36).substr(2, 9),
                 file: f,
                 name: f.name.replace('.stl', ''),
                 // Use saved config or defaults
                 visible: config ? config.visible : true,
                 opacity: config ? config.opacity : 1,
                 color: config ? config.color : (index === 0 ? '#f5f3f0' : '#e0e0e0'),
                 position: config ? config.position : [0, 0, 0],
                 // Default rotation modified to -90 degrees X to fix Z-up orientation
                 rotation: config ? config.rotation : [-Math.PI / 2, 0, 0],
                 scale: config ? config.scale : [1, 1, 1],
                 locked: false
             };
         });
         setModels(initialModels);
     }
  }, [files, initialSession]);

  // Initialize state if editing an existing session
  useEffect(() => {
    if (initialSession) {
      const initMeas = initialSession.measurements || [];
      
      setMeasurements(initMeas);
      setHistory([{ measurements: initMeas }]);
      setHistoryIndex(0);
      setAnalysis(initialSession.aiAnalysis);
    }
  }, [initialSession]);

  // --- HELPER: Transform Point ---
  // Calculates world position from a local point based on model's current transform
  const getWorldPosition = useCallback((local: Point3D, model: RenderedModel): Point3D => {
      const v = new THREE.Vector3(local.x, local.y, local.z);
      const m = new THREE.Matrix4();
      const rotation = new THREE.Euler(...model.rotation);
      const position = new THREE.Vector3(...model.position);
      const scale = new THREE.Vector3(...model.scale);
      m.compose(position, new THREE.Quaternion().setFromEuler(rotation), scale);
      v.applyMatrix4(m);
      return { x: v.x, y: v.y, z: v.z };
  }, []);

  // --- DYNAMIC MEASUREMENTS ---
  // Re-calculate the visual (world) coordinates of measurements whenever models move
  const renderedMeasurements = useMemo(() => {
     return measurements.map(m => {
        let start = m.start;
        let end = m.end;

        if (m.anchors) {
           const startModel = models.find(mod => mod.id === m.anchors?.start.modelId);
           const endModel = models.find(mod => mod.id === m.anchors?.end.modelId);
           
           if (startModel) {
              start = getWorldPosition(m.anchors.start.localPoint, startModel);
           }
           if (endModel) {
              end = getWorldPosition(m.anchors.end.localPoint, endModel);
           }
        }
        
        // Recalculate distance based on new world positions
        const p1 = new THREE.Vector3(start.x, start.y, start.z);
        const p2 = new THREE.Vector3(end.x, end.y, end.z);
        const dist = p1.distanceTo(p2);

        return { ...m, start, end, distance: dist };
     });
  }, [measurements, models, getWorldPosition]);

  // --- MODEL MANAGEMENT ---
  const handleAddFile = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
          const newFiles = Array.from(e.target.files);
          const newModels: RenderedModel[] = newFiles.map((f: File) => ({
             id: Math.random().toString(36).substr(2, 9),
             file: f,
             name: f.name.replace('.stl', ''),
             visible: true,
             opacity: 1,
             color: '#e0e0e0', // Default color for added models
             position: [0, 0, 0],
             rotation: [-Math.PI / 2, 0, 0], // Default rotation fix
             scale: [1, 1, 1],
             locked: false
          }));
          setModels(prev => [...prev, ...newModels]);
      }
  };

  const updateModel = (id: string, updates: Partial<RenderedModel>) => {
      setModels(prev => prev.map(m => m.id === id ? { ...m, ...updates } : m));
  };

  // --- HISTORY MANAGEMENT ---
  
  const pushToHistory = (newMeas: Measurement[]) => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push({ measurements: newMeas });
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    setMeasurements(newMeas);
  };

  const undo = () => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      const state = history[newIndex];
      setHistoryIndex(newIndex);
      setMeasurements(state.measurements);
      setTempPoint(null);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      const state = history[newIndex];
      setHistoryIndex(newIndex);
      setMeasurements(state.measurements);
    }
  };

  // Derived Calculations - use renderedMeasurements to ensure values are up-to-date with model movement
  const calculations: AnalysisData = useMemo(() => {
    const required = renderedMeasurements
      .filter(m => m.type === 'required')
      .reduce((acc, curr) => acc + curr.distance, 0);
    
    const available = renderedMeasurements
      .filter(m => m.type === 'available')
      .reduce((acc, curr) => acc + curr.distance, 0);

    return {
      requiredSpace: required,
      availableSpace: available,
      discrepancy: available - required
    };
  }, [renderedMeasurements]);

  const handlePointClick = (point: Point3D, modelId?: string) => {
    if (!activeTool) return;

    // Handle Measurements (Required/Available)
    if (activeTool === 'required' || activeTool === 'available') {
        if (!tempPoint) {
            // First point - store local coord and model ID if available
            setTempPoint({ 
               point, // This is technically the local point from ModelViewer now
               modelId,
               localPoint: point
            });
        } else {
            // Second point - create measurement
            // Note: Since ModelViewer now returns LOCAL coordinates + modelId, 
            // we must use getWorldPosition to calculate the initial distance accurately 
            // for the static record, although renderedMeasurements will recalculate it dynamically.
            
            let startWorld = tempPoint.point;
            let endWorld = point;

            // If we have model info, convert local to world for the initial static record
            if (tempPoint.modelId) {
               const m = models.find(mod => mod.id === tempPoint.modelId);
               if(m) startWorld = getWorldPosition(tempPoint.point, m);
            }
            if (modelId) {
               const m = models.find(mod => mod.id === modelId);
               if(m) endWorld = getWorldPosition(point, m);
            }

            const p1 = new THREE.Vector3(startWorld.x, startWorld.y, startWorld.z);
            const p2 = new THREE.Vector3(endWorld.x, endWorld.y, endWorld.z);
            const dist = p1.distanceTo(p2);

            const newMeasurement: Measurement = {
                id: Math.random().toString(36).substr(2, 9),
                type: activeTool,
                start: startWorld,
                end: endWorld,
                distance: dist,
                anchors: (tempPoint.modelId && modelId) ? {
                    start: { modelId: tempPoint.modelId, localPoint: tempPoint.point },
                    end: { modelId: modelId, localPoint: point }
                } : undefined
            };

            pushToHistory([...measurements, newMeasurement]);
            setTempPoint(null); 
        }
    }
  };

  const removeMeasurement = (id: string) => {
    pushToHistory(measurements.filter(m => m.id !== id));
  };
  
  const clearAllMeasurements = () => {
    if(window.confirm('Limpar tudo?')) {
      pushToHistory([]);
    }
  };

  const updateMeasurementLabel = (id: string, label: string) => {
    const newMeas = measurements.map(m => 
      m.id === id ? { ...m, label: label } : m
    );
    pushToHistory(newMeas);
  };

  const handleAnalyze = async () => {
    if (!viewerRef.current) return;
    
    if (measurements.length === 0) {
      setError("Por favor, realize as medições no modelo antes de solicitar a análise da IA.");
      return;
    }

    const screenshot = viewerRef.current.captureScreenshot();
    if (!screenshot) {
      setError("Falha ao capturar imagem do modelo.");
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    try {
      const result = await analyzeDentalScreenshot(screenshot, calculations);
      setAnalysis(result);
    } catch (err) {
      setError("Erro ao conectar com a IA. Verifique sua chave de API.");
      console.error(err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveSession = async () => {
     if (!analysis && measurements.length === 0 && models.every(m => m.position.every(p => p === 0))) {
        if (!window.confirm("Nenhuma análise, medição ou alteração foi feita. Deseja sair sem salvar?")) return;
        onClose();
        return;
     }

     setIsSaving(true);
     const screenshot = viewerRef.current?.captureScreenshot() || undefined;

     // Extract pure data from models to save configuration
     const modelConfigs: ModelConfig[] = models.map(m => ({
        position: m.position,
        rotation: m.rotation,
        scale: m.scale,
        color: m.color,
        opacity: m.opacity,
        visible: m.visible
     }));

     const newSession: AnalysisSession = {
        id: initialSession ? initialSession.id : Math.random().toString(36).substr(2, 9), 
        date: initialSession ? initialSession.date : new Date().toISOString(), 
        aiAnalysis: analysis,
        calculations: calculations,
        measurementsCount: measurements.length,
        previewImage: screenshot || initialSession?.previewImage,
        measurements: measurements, // Save the anchored measurements
        modelConfigs: modelConfigs // Save the model states
     };

     await onSave(newSession);
     setIsSaving(false);
  };

  const toggleTool = (tool: ToolMode) => {
    setActiveTool(activeTool === tool ? null : tool);
    setTempPoint(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex bg-[#1e1e1e] overflow-hidden font-sans text-slate-900 select-none animate-in fade-in duration-300">
      
      {/* FLOATING SIDEBAR CARD */}
      <div 
        className={`absolute top-6 left-6 bottom-6 w-[360px] z-50 flex flex-col bg-white/80 backdrop-blur-2xl rounded-[32px] shadow-[0_20px_60px_-10px_rgba(0,0,0,0.3)] border border-white/20 overflow-hidden transition-all duration-500 ease-[0.16,1,0.3,1] ${
           isSidebarOpen ? 'translate-x-0 opacity-100 scale-100' : '-translate-x-[120%] opacity-0 scale-95 pointer-events-none'
        }`}
      >
          {/* Header */}
          <div className="h-16 shrink-0 flex items-center justify-between px-6 border-b border-black/5 bg-white/30 backdrop-blur-md">
            <div className="flex items-center gap-2">
               <button onClick={onClose} className="p-2 -ml-1 text-slate-500 hover:text-black hover:bg-white/50 rounded-xl transition-colors" title="Voltar">
                  <ArrowLeft className="w-5 h-5" />
               </button>
               <div className="flex flex-col justify-center">
                 <div className="flex items-center gap-2">
                    <span className="font-bold text-base text-slate-900 leading-none truncate max-w-[140px]">{patient.name}</span>
                 </div>
               </div>
            </div>
            
            <button 
              onClick={handleSaveSession}
              disabled={isSaving}
              className={`flex items-center gap-2 px-4 py-2 bg-black hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-lg shadow-black/10 transition-all active:scale-95 ${isSaving ? 'opacity-70 cursor-wait' : ''}`}
            >
                {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                {isSaving ? '...' : 'Salvar'}
            </button>
          </div>

          {/* Main Content */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar p-6 space-y-8">
            
              <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500 delay-100">
                
                {/* Tools Section */}
                <div>
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3 pl-1 flex items-center gap-2">
                    <LayoutGrid className="w-3 h-3" /> Ferramentas
                  </h4>
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <button
                      onClick={() => toggleTool('required')}
                      className={`relative p-4 rounded-2xl border transition-all duration-200 flex flex-col items-center gap-2 group shadow-sm hover:-translate-y-0.5
                        ${activeTool === 'required' 
                          ? 'bg-rose-50 border-rose-200 shadow-rose-500/10 ring-1 ring-rose-200' 
                          : 'bg-white border-transparent hover:border-rose-100 hover:shadow-lg'}`}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${activeTool === 'required' ? 'bg-rose-500 text-white' : 'bg-rose-50 text-rose-500 group-hover:bg-rose-100'}`}>
                        <Ruler className="w-5 h-5" />
                      </div>
                      <span className={`text-xs font-bold ${activeTool === 'required' ? 'text-rose-700' : 'text-slate-600'}`}>Requerido</span>
                    </button>

                    <button
                      onClick={() => toggleTool('available')}
                      className={`relative p-4 rounded-2xl border transition-all duration-200 flex flex-col items-center gap-2 group shadow-sm hover:-translate-y-0.5
                        ${activeTool === 'available' 
                          ? 'bg-emerald-50 border-emerald-200 shadow-emerald-500/10 ring-1 ring-emerald-200' 
                          : 'bg-white border-transparent hover:border-emerald-100 hover:shadow-lg'}`}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${activeTool === 'available' ? 'bg-emerald-500 text-white' : 'bg-emerald-50 text-emerald-500 group-hover:bg-emerald-100'}`}>
                        <Activity className="w-5 h-5" />
                      </div>
                      <span className={`text-xs font-bold ${activeTool === 'available' ? 'text-emerald-700' : 'text-slate-600'}`}>Disponível</span>
                    </button>
                  </div>
                  
                  {/* Articulation Tool */}
                  <button
                    onClick={() => toggleTool('orientation')}
                    className={`w-full p-3 rounded-2xl border flex items-center gap-3 transition-all hover:-translate-y-0.5
                        ${activeTool === 'orientation' ? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-md' : 'bg-white hover:bg-slate-50 border-transparent text-slate-500 hover:shadow-lg'}`}
                  >
                        <div className={`p-2 rounded-xl ${activeTool === 'orientation' ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-100 text-slate-400'}`}>
                           <Move3d className="w-5 h-5" />
                        </div>
                        <div className="text-left flex-1">
                            <span className="block text-xs font-bold uppercase tracking-wide">Articular / Mover</span>
                        </div>
                  </button>
                </div>

                {/* Measurements List */}
                {renderedMeasurements.length > 0 && (
                  <div className="animate-in fade-in">
                    <div className="flex items-center justify-between mb-3 pl-1">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Lista de Medidas</h4>
                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">{renderedMeasurements.length}</span>
                    </div>

                    <div className="bg-white/60 backdrop-blur-sm border border-white/50 rounded-2xl shadow-sm overflow-hidden divide-y divide-slate-100 max-h-[220px] overflow-y-auto custom-scrollbar">
                      {renderedMeasurements.slice().reverse().map((m, idx) => (
                        <div 
                          key={m.id} 
                          className={`group transition-colors p-3 flex flex-col gap-1.5 ${hoveredMeasurementId === m.id ? 'bg-amber-50/50' : 'hover:bg-slate-50/50'}`}
                          onMouseEnter={() => setHoveredMeasurementId(m.id)}
                          onMouseLeave={() => setHoveredMeasurementId(null)}
                        >
                           <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div className={`w-2 h-2 rounded-full shadow-sm ${m.type === 'required' ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                                <span className="text-xs font-bold text-slate-700">
                                  {m.type === 'required' ? 'Espaço Requerido' : 'Espaço Disponível'}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-mono font-bold text-slate-900 bg-white px-1.5 rounded border border-slate-100">{m.distance.toFixed(1)}mm</span>
                                <button 
                                  onClick={() => removeMeasurement(m.id)}
                                  className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all p-1 hover:bg-red-50 rounded"
                                  title="Remover medida"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                           </div>
                           
                           {/* Tooth Selector */}
                           <div className="relative">
                             <select 
                                value={m.label ? m.label.replace('Dente ', '') : ""} 
                                onChange={(e) => updateMeasurementLabel(m.id, `Dente ${e.target.value}`)}
                                className="w-full text-[10px] font-semibold bg-slate-50/50 border border-slate-100 rounded-lg py-1.5 pl-2 pr-6 text-slate-600 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-100 transition-all cursor-pointer appearance-none hover:bg-white"
                              >
                                <option value="">Atribuir a um dente...</option>
                                {TOOTH_OPTIONS.map((group) => (
                                  <optgroup key={group.label} label={group.label}>
                                    {group.options.map((tooth) => (
                                      <option key={tooth} value={tooth}>Dente {tooth}</option>
                                    ))}
                                  </optgroup>
                                ))}
                              </select>
                              <ChevronDown className="w-3 h-3 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                           </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Analysis Summary */}
                {renderedMeasurements.length > 0 && (
                   <div className="animate-in slide-in-from-bottom-2">
                      <div className="bg-white/80 backdrop-blur-xl border border-white rounded-[24px] shadow-lg p-5 space-y-4 relative overflow-hidden">
                         <div className="grid grid-cols-2 gap-3">
                            <div className="bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                               <span className="block text-[9px] font-bold text-slate-400 uppercase mb-0.5">Requerido</span>
                               <p className="text-lg font-bold text-slate-800 font-mono tracking-tight">{calculations.requiredSpace.toFixed(1)} <span className="text-[10px] text-slate-400 font-sans">mm</span></p>
                            </div>
                            <div className="bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                               <span className="block text-[9px] font-bold text-slate-400 uppercase mb-0.5">Disponível</span>
                               <p className="text-lg font-bold text-slate-800 font-mono tracking-tight">{calculations.availableSpace.toFixed(1)} <span className="text-[10px] text-slate-400 font-sans">mm</span></p>
                            </div>
                         </div>
                         
                         <div className="pt-1 text-center">
                            <div className="flex items-center justify-center mb-1 gap-2">
                               <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Discrepância Total</span>
                            </div>
                            <p className={`text-4xl font-extrabold font-mono tracking-tighter ${calculations.discrepancy < 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                               {calculations.discrepancy > 0 ? '+' : ''}{calculations.discrepancy.toFixed(1)}
                            </p>
                             <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${calculations.discrepancy < 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                 {calculations.discrepancy < 0 ? 'Apinhamento' : 'Diastema'}
                               </span>
                         </div>
                      </div>

                      <button
                        onClick={handleAnalyze}
                        disabled={isAnalyzing}
                        className={`mt-4 w-full py-4 px-4 rounded-2xl font-bold text-xs shadow-xl transition-all flex items-center justify-center gap-2 active:scale-95
                          ${isAnalyzing 
                             ? 'bg-slate-100 text-slate-400 cursor-not-allowed shadow-none' 
                             : 'bg-gradient-to-br from-indigo-600 to-purple-700 text-white hover:shadow-indigo-500/30 hover:-translate-y-0.5'}`}
                      >
                         {isAnalyzing ? (
                           <>
                             <div className="w-3.5 h-3.5 border-2 border-slate-400 border-t-transparent rounded-full animate-spin"></div>
                             <span>Processando IA...</span>
                           </>
                         ) : (
                           <>
                             <BrainCircuit className="w-4 h-4 text-indigo-200" />
                             <span>{analysis ? 'Atualizar Laudo AI' : 'Gerar Laudo AI'}</span>
                           </>
                         )}
                      </button>
                   </div>
                )}
                
                {/* AI Report */}
                {analysis && (
                  <div className="animate-in fade-in slide-in-from-bottom-8 duration-700 pb-2">
                    <div className="bg-white border border-indigo-100 rounded-2xl shadow-sm p-5 relative overflow-hidden group hover:shadow-md transition-shadow">
                       <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-purple-500"></div>
                       <div className="flex items-center gap-2 mb-3">
                          <div className="bg-indigo-50 p-1.5 rounded-lg">
                             <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                          </div>
                          <span className="text-[10px] font-bold text-indigo-900 uppercase tracking-wide">Avaliação Clínica (AI)</span>
                       </div>
                       <div className="prose prose-xs prose-slate max-w-none text-slate-600 leading-relaxed font-medium">
                          <ReactMarkdown>{analysis}</ReactMarkdown>
                       </div>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="bg-red-50 text-red-600 text-[10px] font-bold p-3 rounded-2xl border border-red-100 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {error}
                  </div>
                )}
              </div>
          </div>
      </div>

      {/* CANVAS CONTAINER (Full Screen) */}
      <div className="absolute inset-0 z-0 bg-slate-100">
        
        {/* Toggle Sidebar Button (Floating) */}
        <button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className={`absolute top-8 z-40 p-3 bg-white hover:bg-slate-50 rounded-2xl shadow-lg border border-slate-100 text-slate-600 transition-all active:scale-95 duration-500 ease-[0.16,1,0.3,1] ${isSidebarOpen ? 'left-[380px]' : 'left-8'}`}
        >
          {isSidebarOpen ? <PanelLeftClose size={20} /> : <PanelLeftOpen size={20} />}
        </button>
        
        {/* Add Model Button (Top Right) */}
        <div className="absolute top-8 right-8 z-40">
            <button
               onClick={() => addFileRef.current?.click()}
               className="flex items-center gap-2 px-5 py-3 bg-white/90 backdrop-blur-xl shadow-lg border border-white/50 rounded-full text-xs font-bold text-slate-800 hover:bg-white hover:scale-105 transition-all"
            >
               <Plus className="w-4 h-4" />
               Adicionar Modelo
            </button>
            <input 
                ref={addFileRef}
                type="file" 
                accept=".stl"
                multiple 
                className="hidden" 
                onChange={handleAddFile} 
            />
        </div>

        {/* 3D Canvas */}
        <div className="w-full h-full">
             
             {/* Centered Toolbar (Floating) */}
             {models.length > 0 && (
               <div className="absolute top-8 left-1/2 -translate-x-1/2 z-40 flex items-center p-2 bg-white/80 backdrop-blur-xl shadow-2xl shadow-slate-200/50 rounded-full border border-white/50 animate-in slide-in-from-top-4">
                  
                  <button 
                    onClick={() => toggleTool('required')}
                    className={`relative group p-3 rounded-full transition-all duration-200 ${activeTool === 'required' ? 'bg-rose-500 text-white shadow-md' : 'text-slate-400 hover:bg-slate-100 hover:text-rose-500'}`}
                  >
                    <Ruler className="w-5 h-5" />
                    <span className="absolute top-full mt-3 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-slate-900 text-white text-[10px] font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-xl">
                      Medir Requerido
                    </span>
                  </button>
                  
                  <button 
                    onClick={() => toggleTool('available')}
                    className={`relative group p-3 rounded-full transition-all duration-200 ${activeTool === 'available' ? 'bg-emerald-500 text-white shadow-md' : 'text-slate-400 hover:bg-slate-100 hover:text-emerald-500'}`}
                  >
                    <Activity className="w-5 h-5" />
                    <span className="absolute top-full mt-3 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-slate-900 text-white text-[10px] font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-xl">
                      Medir Disponível
                    </span>
                  </button>

                  <div className="w-px h-5 bg-slate-200 mx-2"></div>

                  <button 
                    onClick={undo}
                    disabled={historyIndex === 0}
                    className="relative group p-3 rounded-full hover:bg-slate-100 text-slate-400 hover:text-indigo-600 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Undo2 className="w-5 h-5" />
                    <span className="absolute top-full mt-3 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-slate-900 text-white text-[10px] font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-xl">
                      Desfazer
                    </span>
                  </button>

                  <button 
                    onClick={redo}
                    disabled={historyIndex === history.length - 1}
                    className="relative group p-3 rounded-full hover:bg-slate-100 text-slate-400 hover:text-indigo-600 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Redo2 className="w-5 h-5" />
                    <span className="absolute top-full mt-3 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-slate-900 text-white text-[10px] font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-xl">
                      Refazer
                    </span>
                  </button>

                  <button 
                    onClick={clearAllMeasurements}
                    disabled={measurements.length === 0}
                    className="relative group p-3 rounded-full hover:bg-red-50 text-slate-400 hover:text-red-500 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-5 h-5" />
                    <span className="absolute top-full mt-3 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-slate-900 text-white text-[10px] font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-xl">
                      Limpar Tudo
                    </span>
                  </button>
               </div>
             )}

             <ModelViewer 
              ref={viewerRef} 
              models={models}
              measurements={renderedMeasurements}
              tempPoint={tempPoint ? tempPoint.point : null}
              activeTool={activeTool}
              highlightedMeasurementId={hoveredMeasurementId}
              onPointClick={handlePointClick}
              onModelUpdate={updateModel}
            />
        </div>
      </div>
    </div>
  );
};

export default AnalysisTool;
