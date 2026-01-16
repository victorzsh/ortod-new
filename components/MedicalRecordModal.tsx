
import React, { useState, useRef } from 'react';
import { X, Save, Upload, FileText, Check, Loader2, Wand2, Camera, ScanText, ChevronDown } from 'lucide-react';
import { MedicalRecord, OrthoRecordData } from '../types';
import { digitizeMedicalRecord } from '../services/geminiService';

interface MedicalRecordModalProps {
  patientId: string;
  onClose: () => void;
  onSave: (record: Partial<MedicalRecord>) => Promise<void>;
}

const INITIAL_ORTHO_DATA: OrthoRecordData = {
  queixaPrincipal: '',
  etnia: '',
  doencas: '',
  alergias: '',
  cirurgias: '',
  estadoGeral: '',
  traumatismo: '',
  habitos: '',
  
  tipoPsicologico: '',
  simetriaFacial: '',
  tipoFacial: '',
  selamentoLabial: '',
  relacaoLsLs: '',
  espessuraLabial: '',
  tonicidadeLabial: '',
  tonicidadeMentoniano: '',
  presencaZigomatico: '',

  simetriaSorriso: '',
  gengivaIncisivos: '',
  corredorBucal: '',

  perfil: '',
  dimensaoVertical: '',
  nariz: '',
  maxila: '',
  mandibula: '',
  anguloNasolabial: '',
  posicaoLabioSup: '',
  posicaoLabioInf: '',
  mento: '',
  sulcoMentolabial: '',

  respiracao: '',
  degluticao: '',
  fonacao: '',
  
  dentatura: '',
  erupcao: '',
  linhaMediaSup: '',
  linhaMediaInf: '',
  trespasseHorizontal: '',
  trespasseVertical: '',
  mordidaCruzada: '',
  curvaSpee: '',
  relacaoMolaresDir: '',
  relacaoMolaresEsq: '',
  relacaoCaninosDir: '',
  relacaoCaninosEsq: '',
  classificacaoAndrews: '',
  
  observacoesGerais: ''
};

// Helper components for consistent UI
const SectionHeader = ({ number, title }: { number: string, title: string }) => (
  <h3 className="text-sm font-bold text-slate-900 mb-6 flex items-center gap-2 pb-2 border-b border-slate-100 mt-8 first:mt-0">
      <span className="w-6 h-6 rounded-lg bg-indigo-50 flex items-center justify-center text-xs text-indigo-600 font-bold">{number}</span>
      {title}
  </h3>
);

const SelectGroup = ({ label, value, onChange, options }: { label: string, value: string, onChange: (v: string) => void, options: string[] }) => (
  <div>
    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">{label}</label>
    <div className="relative">
      <select 
          className="w-full bg-slate-50 hover:bg-slate-100 border-none rounded-xl py-2.5 pl-3 pr-8 text-sm font-medium text-slate-800 focus:ring-2 focus:ring-indigo-500/10 appearance-none transition-colors cursor-pointer"
          value={value}
          onChange={(e) => onChange(e.target.value)}
      >
          <option value="">Selecione...</option>
          {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
      </select>
      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
    </div>
  </div>
);

const RadioGroup = ({ label, value, onChange, options }: { label: string, value: string, onChange: (v: string) => void, options: string[] }) => (
  <div>
    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2">{label}</label>
    <div className="flex flex-wrap gap-2">
       {options.map(opt => (
         <button
           key={opt}
           type="button"
           onClick={() => onChange(opt)}
           className={`px-3 py-2 rounded-lg text-xs font-bold border transition-all ${value === opt ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-200' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
         >
           {opt}
         </button>
       ))}
    </div>
  </div>
);

export const MedicalRecordModal: React.FC<MedicalRecordModalProps> = ({ patientId, onClose, onSave }) => {
  const [template, setTemplate] = useState<'orthodontic' | 'general'>('orthodontic');
  const [data, setData] = useState<OrthoRecordData>(INITIAL_ORTHO_DATA);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Convert to base64 for preview and AI
    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;
      setUploadedImage(base64);
      await processImageWithAI(base64);
    };
    reader.readAsDataURL(file);
  };

  const processImageWithAI = async (base64: string) => {
    setIsUploading(true);
    try {
      const extractedData = await digitizeMedicalRecord(base64);
      setData(prev => ({
        ...prev,
        ...extractedData
      }));
    } catch (error) {
      alert("Erro ao digitalizar prontuário. Tente preencher manualmente.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    
    await onSave({
      template: template,
      data: data,
      date: new Date().toISOString(),
      attachments: uploadedImage ? [uploadedImage] : []
    });
    
    setIsSaving(false);
    onClose();
  };

  const handleChange = (field: keyof OrthoRecordData, value: string) => {
    setData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden border border-white/20 scale-100 animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="bg-white px-8 py-5 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-50 p-2.5 rounded-xl text-indigo-600 border border-indigo-100">
               <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-lg tracking-tight">Ficha Clínica de Ortodontia (UFPI)</h2>
              <p className="text-xs text-slate-500 font-medium">Preencha os dados do exame clínico</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 hover:bg-slate-50 p-2 rounded-full transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 flex overflow-hidden">
            
            {/* Left Panel: Upload & Basic Info */}
            <div className="w-[320px] bg-slate-50/50 border-r border-slate-100 p-6 flex flex-col overflow-y-auto shrink-0">
                
                <div className="mb-8">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 block">Template Selecionado</label>
                    <div className="w-full bg-white border border-indigo-200 shadow-sm rounded-xl p-3 flex items-center gap-3">
                       <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">OT</div>
                       <div>
                          <p className="text-sm font-bold text-indigo-900">Ortodontia (UFPI)</p>
                          <p className="text-[10px] text-slate-500">Padrão Especialização</p>
                       </div>
                    </div>
                </div>

                <div className="flex-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 block flex items-center justify-between">
                       Digitalização IA
                       <Wand2 className="w-3 h-3 text-indigo-400" />
                    </label>
                    
                    <div 
                        onClick={() => fileInputRef.current?.click()}
                        className={`border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all h-48 relative group overflow-hidden ${uploadedImage ? 'border-indigo-300 bg-indigo-50/30' : 'border-slate-200 hover:border-indigo-300 hover:bg-white'}`}
                    >
                        {uploadedImage ? (
                            <>
                                <img src={uploadedImage} alt="Preview" className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:opacity-20 transition-opacity" />
                                <div className="relative z-10 flex flex-col items-center">
                                    <div className="w-8 h-8 bg-white rounded-full shadow-sm flex items-center justify-center mb-2">
                                        <Check className="w-4 h-4 text-emerald-500" />
                                    </div>
                                    <p className="text-xs font-bold text-indigo-700">Digitalizado</p>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                                    <Camera className="w-5 h-5 text-indigo-500" />
                                </div>
                                <p className="text-xs font-bold text-slate-700">Foto da Ficha</p>
                            </>
                        )}
                        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                    </div>

                    {isUploading && (
                        <div className="mt-4 flex items-center gap-2 text-indigo-600 text-xs font-medium animate-pulse">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Lendo campos manuscritos...</span>
                        </div>
                    )}
                </div>

                <div className="mt-auto pt-6">
                   <button 
                     type="submit" 
                     onClick={handleSubmit}
                     disabled={isSaving}
                     className="w-full py-3.5 bg-slate-900 text-white rounded-xl font-bold text-sm hover:bg-slate-800 transition-all flex items-center justify-center gap-2 shadow-xl shadow-slate-200 active:scale-[0.98]"
                    >
                       {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                       Salvar Ficha
                    </button>
                </div>
            </div>

            {/* Right Panel: The Big Form */}
            <div className="flex-1 overflow-y-auto custom-scrollbar bg-white p-8 lg:p-10">
                <form id="record-form" onSubmit={handleSubmit} className="max-w-4xl mx-auto space-y-1">
                    
                    {/* 1. ANAMNESE */}
                    <SectionHeader number="1" title="Anamnese" />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 mb-10">
                        <div className="md:col-span-2">
                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Queixa Principal</label>
                            <input 
                                className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-sm font-medium text-slate-800 focus:ring-2 focus:ring-indigo-500/10"
                                value={data.queixaPrincipal}
                                onChange={(e) => handleChange('queixaPrincipal', e.target.value)}
                                placeholder="Relato do paciente..."
                            />
                        </div>
                        <SelectGroup 
                           label="Etnia" 
                           value={data.etnia} 
                           onChange={(v) => handleChange('etnia', v)}
                           options={['Branca', 'Negra', 'Amarela', 'Parda']}
                        />
                        <SelectGroup 
                           label="Estado Geral de Saúde" 
                           value={data.estadoGeral} 
                           onChange={(v) => handleChange('estadoGeral', v)}
                           options={['Bom', 'Regular', 'Deficiente']}
                        />
                        <SelectGroup 
                           label="Doenças" 
                           value={data.doencas} 
                           onChange={(v) => handleChange('doencas', v)}
                           options={['Não relata', 'Habituais', 'Outras']}
                        />
                        <RadioGroup 
                           label="Alergias" 
                           value={data.alergias} 
                           onChange={(v) => handleChange('alergias', v)}
                           options={['Sim', 'Não']}
                        />
                    </div>

                    {/* 2. EXAME CLÍNICO */}
                    <SectionHeader number="2" title="Exame Clínico & Análise Frontal" />
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-6 mb-10">
                        <SelectGroup label="Tipo Psicológico" value={data.tipoPsicologico} onChange={(v) => handleChange('tipoPsicologico', v)} options={['Normal', 'Extrovertido', 'Introvertido']} />
                        <SelectGroup label="Simetria Facial" value={data.simetriaFacial} onChange={(v) => handleChange('simetriaFacial', v)} options={['Simétrica', 'Assimétrica']} />
                        <SelectGroup label="Tipo Facial" value={data.tipoFacial} onChange={(v) => handleChange('tipoFacial', v)} options={['Dolicofacial', 'Mesofacial', 'Braquifacial']} />
                        
                        <RadioGroup label="Selamento Labial" value={data.selamentoLabial} onChange={(v) => handleChange('selamentoLabial', v)} options={['Presente', 'Ausente']} />
                        <SelectGroup label="Relação Ls/ls em repouso" value={data.relacaoLsLs} onChange={(v) => handleChange('relacaoLsLs', v)} options={['Normal', 'Diminuído', 'Aumentado']} />
                        <SelectGroup label="Espessura Labial" value={data.espessuraLabial} onChange={(v) => handleChange('espessuraLabial', v)} options={['Normal', 'Diminuído', 'Aumentado']} />
                        
                        <SelectGroup label="Tonicidade Labial" value={data.tonicidadeLabial} onChange={(v) => handleChange('tonicidadeLabial', v)} options={['Normal', 'Diminuído', 'Aumentado']} />
                        <SelectGroup label="Tonicidade Mentoniano" value={data.tonicidadeMentoniano} onChange={(v) => handleChange('tonicidadeMentoniano', v)} options={['Normal', 'Diminuído', 'Aumentado']} />
                        <SelectGroup label="Presença Zigomático" value={data.presencaZigomatico} onChange={(v) => handleChange('presencaZigomatico', v)} options={['Normal', 'Diminuído', 'Aumentado']} />
                    </div>

                    {/* 3. SORRISO */}
                    <div className="bg-slate-50 rounded-2xl p-6 mb-10 border border-slate-100">
                      <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Análise do Sorriso</h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                         <RadioGroup label="Simetria do Sorriso" value={data.simetriaSorriso} onChange={(v) => handleChange('simetriaSorriso', v)} options={['Presente', 'Ausente']} />
                         <SelectGroup label="Qtd Gengiva e Incisivos" value={data.gengivaIncisivos} onChange={(v) => handleChange('gengivaIncisivos', v)} options={['Normal', 'Diminuído', 'Aumentado']} />
                         <SelectGroup label="Corredor Bucal" value={data.corredorBucal} onChange={(v) => handleChange('corredorBucal', v)} options={['Normal', 'Diminuído', 'Aumentado']} />
                      </div>
                    </div>

                    {/* 4. ANÁLISE DE PERFIL */}
                    <SectionHeader number="3" title="Análise de Perfil" />
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-6 mb-10">
                        <SelectGroup label="Perfil" value={data.perfil} onChange={(v) => handleChange('perfil', v)} options={['Reto', 'Côncavo', 'Convexo']} />
                        <div className="md:col-span-2">
                           <SelectGroup label="Dimensão Vertical" value={data.dimensaoVertical} onChange={(v) => handleChange('dimensaoVertical', v)} options={['1/3 faciais proporcionais', '1/3 inf. aumentado', '1/3 inf. diminuído']} />
                        </div>
                        
                        <SelectGroup label="Nariz" value={data.nariz} onChange={(v) => handleChange('nariz', v)} options={['Normal', 'Pequeno', 'Grande']} />
                        <SelectGroup label="Maxila" value={data.maxila} onChange={(v) => handleChange('maxila', v)} options={['Normal', 'Diminuído', 'Retruída', 'Aumentado', 'Protruída']} />
                        <SelectGroup label="Mandíbula" value={data.mandibula} onChange={(v) => handleChange('mandibula', v)} options={['Normal', 'Deficiente', 'Retruída', 'Proeminente', 'Protruída']} />
                        
                        <SelectGroup label="Ângulo Nasolabial" value={data.anguloNasolabial} onChange={(v) => handleChange('anguloNasolabial', v)} options={['Normal', 'Fechado', 'Aberto']} />
                        <SelectGroup label="Posição Lábio Sup." value={data.posicaoLabioSup} onChange={(v) => handleChange('posicaoLabioSup', v)} options={['Normal', 'Protruída', 'Retruída']} />
                        <SelectGroup label="Posição Lábio Inf." value={data.posicaoLabioInf} onChange={(v) => handleChange('posicaoLabioInf', v)} options={['Normal', 'Protruída', 'Retruída']} />
                        
                        <SelectGroup label="Quantidade de Mento" value={data.mento} onChange={(v) => handleChange('mento', v)} options={['Normal', 'Deficiente', 'Proeminente']} />
                        <SelectGroup label="Sulco Mentolabial" value={data.sulcoMentolabial} onChange={(v) => handleChange('sulcoMentolabial', v)} options={['Normal', 'Diminuído', 'Aumentado']} />
                    </div>

                    {/* 5. ANÁLISE FUNCIONAL */}
                    <SectionHeader number="4" title="Análise Funcional" />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-6 mb-10">
                        <RadioGroup label="Respiração" value={data.respiracao} onChange={(v) => handleChange('respiracao', v)} options={['Nasal', 'Bucal', 'Mista']} />
                        <RadioGroup label="Deglutição" value={data.degluticao} onChange={(v) => handleChange('degluticao', v)} options={['Normal', 'Atípica']} />
                        <div className="md:col-span-2">
                           <SelectGroup label="Hábitos" value={data.habitos} onChange={(v) => handleChange('habitos', v)} options={['Não relata', 'Interposição lingual', 'Sucção digital/chupeta', 'Onicofagia', 'Outros']} />
                        </div>
                    </div>

                    {/* 6. ANÁLISE OCLUSAL */}
                    <SectionHeader number="5" title="Análise Oclusal" />
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-6 pb-20">
                         <SelectGroup label="Dentatura" value={data.dentatura} onChange={(v) => handleChange('dentatura', v)} options={['Decídua', 'Mista', 'Permanente']} />
                         <SelectGroup label="Erupção Dentária" value={data.erupcao} onChange={(v) => handleChange('erupcao', v)} options={['Normal', 'Precoce', 'Tardia']} />
                         <SelectGroup label="Mordida Cruzada" value={data.mordidaCruzada} onChange={(v) => handleChange('mordidaCruzada', v)} options={['Ausente', 'Anterior', 'Posterior', 'Unilateral', 'Bilateral']} />
                         
                         <SelectGroup label="Linha Média Sup." value={data.linhaMediaSup} onChange={(v) => handleChange('linhaMediaSup', v)} options={['Normal', 'Desvio p/ direita', 'Desvio p/ esquerda']} />
                         <SelectGroup label="Linha Média Inf." value={data.linhaMediaInf} onChange={(v) => handleChange('linhaMediaInf', v)} options={['Normal', 'Desvio p/ direita', 'Desvio p/ esquerda']} />
                         <SelectGroup label="Curva de Spee" value={data.curvaSpee} onChange={(v) => handleChange('curvaSpee', v)} options={['Normal', 'Plana', 'Acentuada', 'Reversa']} />
                         
                         <SelectGroup label="Relação Molares (Dir)" value={data.relacaoMolaresDir} onChange={(v) => handleChange('relacaoMolaresDir', v)} options={['Classe I', 'Classe II', 'Classe III']} />
                         <SelectGroup label="Relação Molares (Esq)" value={data.relacaoMolaresEsq} onChange={(v) => handleChange('relacaoMolaresEsq', v)} options={['Classe I', 'Classe II', 'Classe III']} />
                         <div className="hidden md:block"></div>

                         <SelectGroup label="Relação Caninos (Dir)" value={data.relacaoCaninosDir} onChange={(v) => handleChange('relacaoCaninosDir', v)} options={['Classe I', 'Classe II', 'Classe III']} />
                         <SelectGroup label="Relação Caninos (Esq)" value={data.relacaoCaninosEsq} onChange={(v) => handleChange('relacaoCaninosEsq', v)} options={['Classe I', 'Classe II', 'Classe III']} />
                    </div>

                </form>
            </div>
        </div>
      </div>
    </div>
  );
};
