
import React, { useState, useRef, useEffect } from 'react';
import { Activity, Plus, Search, User, ChevronRight, Upload, Calendar, ArrowLeft, MoreVertical, FileBox, Ruler, Grid, List as ListIcon, Edit3, Loader2, LogOut, FileText, WifiOff, Clock, Sparkles, FolderOpen, ClipboardList, CheckSquare, X } from 'lucide-react';
import { Patient, AnalysisSession, MedicalRecord, Appointment } from './types';
import AnalysisTool from './components/AnalysisTool';
import { ManualAnalysisModal } from './components/ManualAnalysisModal';
import { ManualAnalysisDetails } from './components/ManualAnalysisDetails'; 
import { MedicalRecordModal } from './components/MedicalRecordModal';
import { AppointmentEditor } from './components/AppointmentEditor'; 
import { GlobalAgenda } from './components/GlobalAgenda';
import { patientService } from './services/patientService';
import { supabase } from './services/supabase';
import { Login } from './components/Login';

// --- Dashboard Sub-Components ---

// Helper for Amie-style gradients based on name
const getPatientGradient = (name: string) => {
  const gradients = [
    'from-rose-100/80 to-orange-50/50',
    'from-indigo-100/80 to-cyan-50/50',
    'from-emerald-100/80 to-teal-50/50',
    'from-amber-100/80 to-yellow-50/50',
    'from-fuchsia-100/80 to-pink-50/50',
    'from-blue-100/80 to-indigo-50/50',
  ];
  const index = name.length % gradients.length;
  return gradients[index];
};

interface PatientCardProps {
  patient: Patient;
  onClick: () => void;
}

const PatientCard: React.FC<PatientCardProps> = ({ patient, onClick }) => {
  const gradient = getPatientGradient(patient.name);

  return (
    <div 
      onClick={onClick}
      className="group relative bg-white rounded-[24px] p-6 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)] hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.1)] hover:scale-[1.02] border border-slate-100 transition-all duration-300 cursor-pointer overflow-hidden"
    >
      {/* Dynamic Background Blob */}
      <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${gradient} blur-2xl opacity-40 group-hover:opacity-60 transition-opacity rounded-full -mr-10 -mt-10`}></div>

      <div className="relative z-10 flex flex-col justify-between h-[180px]">
        <div>
          <div className="flex items-start justify-between mb-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-slate-900 font-bold text-lg bg-gradient-to-br ${gradient} border border-white/50 shadow-sm`}>
              {patient.name.charAt(0).toUpperCase()}
            </div>
          </div>
          
          <h3 className="font-bold text-slate-900 text-lg leading-tight tracking-tight mb-1 group-hover:text-indigo-900 transition-colors">{patient.name}</h3>
          <p className="text-xs text-slate-400 font-semibold tracking-wide uppercase">#{patient.recordNumber}</p>
        </div>
        
        <div className="flex items-end justify-between">
           <div className="flex flex-col gap-1.5">
             <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
               <Calendar className="w-3.5 h-3.5 text-slate-300" />
               <span>{patient.age} anos</span>
             </div>
             <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
               <Activity className="w-3.5 h-3.5 text-slate-300" />
               <span>{patient.analyses.length} análises</span>
             </div>
           </div>

           <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center group-hover:bg-black group-hover:text-white transition-all scale-90 group-hover:scale-100 shadow-sm">
               <ChevronRight className="w-4 h-4" />
           </div>
        </div>
      </div>
    </div>
  );
};

const NewPatientModal = ({ onClose, onSave }: { onClose: () => void, onSave: (p: Partial<Patient>) => void }) => {
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [recordNumber, setRecordNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;
    setIsSubmitting(true);

    const newPatient: Partial<Patient> = {
      name,
      age,
      recordNumber: recordNumber || 'N/A',
      notes,
    };
    await onSave(newPatient);
    setIsSubmitting(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-white rounded-[32px] shadow-[0_50px_100px_-20px_rgba(50,50,93,0.25)] w-full max-w-md overflow-hidden scale-100 animate-in zoom-in-95 duration-200 ring-1 ring-black/5">
        <div className="px-8 py-6 flex items-center justify-between border-b border-slate-50">
          <h2 className="font-bold text-lg text-slate-900 tracking-tight">Novo Paciente</h2>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-50 hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          <div>
            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Nome Completo</label>
            <input 
              autoFocus
              type="text" 
              className="w-full bg-slate-50 hover:bg-slate-100 focus:bg-white border border-transparent focus:border-slate-200 rounded-2xl px-5 py-3.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-4 focus:ring-slate-100 transition-all placeholder:text-slate-300"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Ex: João Silva"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Idade</label>
              <input 
                type="text" 
                className="w-full bg-slate-50 hover:bg-slate-100 focus:bg-white border border-transparent focus:border-slate-200 rounded-2xl px-5 py-3.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-4 focus:ring-slate-100 transition-all placeholder:text-slate-300"
                value={age}
                onChange={e => setAge(e.target.value)}
                placeholder="Ex: 12"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Nº Prontuário</label>
              <input 
                type="text" 
                className="w-full bg-slate-50 hover:bg-slate-100 focus:bg-white border border-transparent focus:border-slate-200 rounded-2xl px-5 py-3.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-4 focus:ring-slate-100 transition-all placeholder:text-slate-300"
                value={recordNumber}
                onChange={e => setRecordNumber(e.target.value)}
                placeholder="Ex: 2024-001"
              />
            </div>
          </div>

          <div>
             <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Observações</label>
             <textarea 
                className="w-full bg-slate-50 hover:bg-slate-100 focus:bg-white border border-transparent focus:border-slate-200 rounded-2xl px-5 py-3.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-4 focus:ring-slate-100 transition-all min-h-[100px] resize-none placeholder:text-slate-300"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Histórico clínico relevante..."
             />
          </div>

          <div className="pt-2 flex gap-3">
             <button type="button" onClick={onClose} className="flex-1 px-4 py-3.5 rounded-xl bg-white border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition-colors text-xs uppercase tracking-wide">Cancelar</button>
             <button 
              type="submit" 
              disabled={isSubmitting}
              className="flex-1 px-4 py-3.5 rounded-xl bg-black text-white font-bold hover:bg-slate-800 shadow-lg shadow-slate-200 transition-all text-xs uppercase tracking-wide flex items-center justify-center gap-2 active:scale-95"
             >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Criar Paciente
             </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// --- Main App Controller ---

const App: React.FC = () => {
  // Auth State
  const [session, setSession] = useState<any>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // Navigation State
  const [view, setView] = useState<'dashboard' | 'profile' | 'analysis' | 'manual-details' | 'agenda' | 'appointment-editor'>('dashboard');
  const [activePatient, setActivePatient] = useState<Patient | null>(null);
  const [activeFiles, setActiveFiles] = useState<File[]>([]);
  
  // Logic to handle opening an existing session for editing
  const [editingSession, setEditingSession] = useState<AnalysisSession | null>(null);
  const [showManualModal, setShowManualModal] = useState(false);
  const [showRecordModal, setShowRecordModal] = useState(false); 
  
  // Logic for Appointments
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Data State
  const [patients, setPatients] = useState<Patient[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showNewPatientModal, setShowNewPatientModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<boolean>(false);

  // Auth Effect
  useEffect(() => {
    supabase.auth.getSession()
      .then(({ data: { session } }) => {
        setSession(session);
        setAuthError(null);
      })
      .catch((err) => {
        console.error("Session check failed:", err);
        setAuthError("Erro de conexão. Verifique sua internet.");
      })
      .finally(() => {
        setIsAuthLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Load Patients when session exists
  useEffect(() => {
    if (session) {
      loadPatients();
    }
  }, [session]);

  const loadPatients = async () => {
    setIsLoading(true);
    setFetchError(false);
    try {
      const data = await patientService.getPatients();
      setPatients(data);
    } catch (e) {
      console.error("Failed to load patients", e);
      setFetchError(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setPatients([]);
    setActivePatient(null);
  };

  // Handlers
  const handleCreatePatient = async (newPatientData: Partial<Patient>) => {
    const created = await patientService.createPatient(newPatientData);
    if (created) {
      setPatients(prev => [created, ...prev]);
      setShowNewPatientModal(false);
      setActivePatient(created);
      setView('profile');
    }
  };

  const handleStartAnalysis = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const filesArray = Array.from(files);
      setActiveFiles(filesArray);
      // If we clicked "New Analysis", ensure editingSession is null
      if (!editingSession) {
         setEditingSession(null); 
      }
      setView('analysis');
    }
  };

  const triggerNewAnalysis = () => {
     setEditingSession(null); // Clear editing state for new analysis
     fileInputRef.current?.click();
  };

  const triggerNewManualAnalysis = () => {
     setEditingSession(null);
     setShowManualModal(true);
  };
  
  const triggerNewMedicalRecord = () => {
      setShowRecordModal(true);
  }

  const triggerNewAppointment = () => {
      setEditingAppointment(null);
      setView('appointment-editor');
  }

  const triggerEditAppointment = (appt: Appointment) => {
      setEditingAppointment(appt);
      setView('appointment-editor');
  }

  const handleGlobalAgendaSelect = (patient: Patient, appt: Appointment) => {
      setActivePatient(patient);
      setEditingAppointment(appt);
      setView('appointment-editor');
  }

  const triggerEditSession = (session: AnalysisSession) => {
     setEditingSession(session);
     if (!session.measurements || session.measurements.length === 0) {
        setView('manual-details');
     } else {
        alert("Para editar esta análise 3D, por favor selecione novamente os arquivos STL originais.");
        fileInputRef.current?.click();
     }
  };

  const handleSaveAnalysis = async (session: AnalysisSession) => {
    if (activePatient) {
      const success = await patientService.saveAnalysis(activePatient.id, session);
      if (success) {
        const updatedPatients = await patientService.getPatients();
        setPatients(updatedPatients);
        const updatedActive = updatedPatients.find(p => p.id === activePatient.id);
        if (updatedActive) setActivePatient(updatedActive);

        setView('profile');
        setActiveFiles([]);
        setEditingSession(null);
        setShowManualModal(false);
      }
    }
  };

  const handleSaveRecord = async (record: Partial<MedicalRecord>) => {
      if(activePatient) {
          const success = await patientService.saveMedicalRecord(activePatient.id, record);
          if (success) {
              const updatedPatients = await patientService.getPatients();
              setPatients(updatedPatients);
              const updatedActive = updatedPatients.find(p => p.id === activePatient.id);
              if (updatedActive) setActivePatient(updatedActive);
          }
      }
  }

  const handleAppointmentSaved = async () => {
      const updatedPatients = await patientService.getPatients();
      setPatients(updatedPatients);
      if(activePatient) {
          const updatedActive = updatedPatients.find(p => p.id === activePatient.id);
          if (updatedActive) setActivePatient(updatedActive);
      }
  }

  const filteredPatients = patients.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.recordNumber.includes(searchTerm)
  );

  // --- Auth Checks ---
  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center flex-col gap-4">
        <Loader2 className="w-8 h-8 text-black animate-spin" />
      </div>
    );
  }

  if (authError && !session) {
     return (
        <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center p-4">
           <div className="bg-white p-10 rounded-[32px] shadow-2xl shadow-red-100 max-w-sm w-full text-center border border-white">
              <div className="w-14 h-14 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-6">
                 <WifiOff className="w-6 h-6 text-red-500" />
              </div>
              <h2 className="text-xl font-bold text-slate-900 mb-2">Erro de Conexão</h2>
              <p className="text-sm text-slate-500 mb-8 leading-relaxed">{authError}</p>
              <button onClick={() => window.location.reload()} className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold text-sm hover:bg-slate-800 transition-colors shadow-lg shadow-slate-200">
                 Tentar Novamente
              </button>
           </div>
        </div>
     );
  }

  if (!session) {
    return <Login />;
  }

  // --- Views ---

  if (view === 'analysis' && activePatient && activeFiles.length > 0) {
    return (
      <AnalysisTool 
        patient={activePatient}
        files={activeFiles}
        initialSession={editingSession}
        onClose={() => {
           setView('profile');
           setActiveFiles([]);
           setEditingSession(null);
        }}
        onSave={handleSaveAnalysis}
      />
    );
  }

  if (view === 'manual-details' && activePatient && editingSession) {
     return (
        <ManualAnalysisDetails 
           patient={activePatient}
           session={editingSession}
           onClose={() => {
              setView('profile');
              setEditingSession(null);
           }}
           onSave={handleSaveAnalysis}
        />
     );
  }

  if (view === 'appointment-editor' && activePatient) {
      return (
          <AppointmentEditor 
              patient={activePatient}
              existingAppointment={editingAppointment}
              onBack={() => setView('profile')}
              onSave={handleAppointmentSaved}
          />
      );
  }

  return (
    <div className="flex h-screen w-screen bg-[#FCFCFC] text-slate-900 font-sans overflow-hidden bg-noise">
      
      {/* App Sidebar - Glassmorphism & Float */}
      <div className="w-[260px] flex-shrink-0 z-20 py-6 px-4 flex flex-col justify-between relative">
        <div className="absolute inset-0 bg-slate-50/50 backdrop-blur-xl border-r border-slate-200/50"></div>
        
        <div className="relative z-10">
           {/* Brand */}
           <div className="px-4 mb-10 flex items-center gap-3">
              <div className="w-9 h-9 bg-black rounded-xl shadow-lg shadow-black/10 flex items-center justify-center text-white">
                <Activity className="w-5 h-5" />
              </div>
              <span className="font-bold text-lg text-slate-900 tracking-tight">DentalAI</span>
           </div>

           {/* Navigation */}
           <div className="space-y-1.5">
             <button 
                onClick={() => { setView('dashboard'); setActivePatient(null); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition-all duration-200 group ${
                  view === 'dashboard' 
                  ? 'bg-white shadow-[0_4px_12px_-4px_rgba(0,0,0,0.05)] text-slate-900 ring-1 ring-slate-100' 
                  : 'text-slate-500 hover:bg-white/60 hover:text-slate-900'
                }`}
             >
                <Grid className={`w-4 h-4 ${view === 'dashboard' ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'}`} />
                Pacientes
             </button>
             
             <button 
                onClick={() => { setView('agenda'); setActivePatient(null); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition-all duration-200 group ${
                  view === 'agenda' 
                  ? 'bg-white shadow-[0_4px_12px_-4px_rgba(0,0,0,0.05)] text-slate-900 ring-1 ring-slate-100' 
                  : 'text-slate-500 hover:bg-white/60 hover:text-slate-900'
                }`}
             >
                <Calendar className={`w-4 h-4 ${view === 'agenda' ? 'text-emerald-500' : 'text-slate-400 group-hover:text-slate-600'}`} />
                Agenda
             </button>
           </div>
        </div>
        
        {/* User Profile */}
        <div className="relative z-10">
           <button 
             onClick={handleLogout}
             className="w-full flex items-center gap-3 px-3 py-3 rounded-2xl bg-white/60 hover:bg-white border border-slate-200/50 hover:border-slate-200 hover:shadow-sm transition-all group"
           >
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-indigo-100 to-white flex items-center justify-center text-indigo-700 text-xs font-bold border border-indigo-50">
                 {session.user.email?.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 flex flex-col items-start overflow-hidden">
                 <span className="text-xs font-bold text-slate-900 truncate w-full text-left">Dra. Ana</span>
                 <span className="text-[10px] text-slate-400 font-semibold group-hover:text-rose-500 transition-colors">Sair da conta</span>
              </div>
           </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden relative">
        
        {/* Decorative ambient gradients */}
        <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-white to-transparent pointer-events-none z-10"></div>
        
        {/* Header - Floating & Blurred */}
        <header className="h-20 px-10 flex items-center justify-between z-20 shrink-0">
           <div className="flex items-center gap-3 text-sm">
              <span 
                className={`font-semibold transition-colors ${view === 'dashboard' ? 'text-slate-900' : 'text-slate-400 hover:text-slate-900 cursor-pointer'}`} 
                onClick={() => { setView('dashboard'); setActivePatient(null); }}
              >
                 Dashboard
              </span>
              {(view === 'profile' || view === 'appointment-editor') && activePatient && (
                 <>
                   <ChevronRight className="w-4 h-4 text-slate-300" />
                   <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 bg-white/50 px-3 py-1 rounded-full border border-slate-100 backdrop-blur-sm">{activePatient.name}</span>
                   </div>
                 </>
              )}
              {view === 'agenda' && (
                 <>
                    <ChevronRight className="w-4 h-4 text-slate-300" />
                    <span className="font-bold text-slate-900">Agenda Geral</span>
                 </>
              )}
           </div>

           {view === 'dashboard' && (
             <div className="relative w-80 group">
               <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-black transition-colors" />
               <input 
                  type="text" 
                  placeholder="Buscar pacientes..." 
                  className="w-full pl-11 pr-4 py-3 bg-white/80 border border-slate-200/60 rounded-2xl text-sm font-semibold text-slate-700 focus:bg-white focus:ring-4 focus:ring-slate-100 focus:border-slate-300 outline-none transition-all shadow-sm placeholder:text-slate-400 backdrop-blur-sm"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
               />
             </div>
           )}
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto px-10 pb-8 custom-scrollbar">
           
           {/* DASHBOARD VIEW */}
           {view === 'dashboard' && (
             <div className="max-w-[1600px] mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 pt-6">
                <div className="flex items-end justify-between mb-12">
                   <div>
                      <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">Pacientes</h1>
                      <p className="text-slate-500 font-medium mt-2">Seus casos ortodônticos ativos.</p>
                   </div>
                   <button 
                      onClick={() => setShowNewPatientModal(true)}
                      className="group px-6 py-4 bg-black text-white rounded-2xl text-sm font-bold shadow-xl shadow-slate-200 flex items-center gap-2 transition-all active:scale-95 hover:bg-slate-900 hover:-translate-y-0.5"
                   >
                      <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform" />
                      Novo Paciente
                   </button>
                </div>

                {isLoading ? (
                  <div className="flex flex-col items-center justify-center py-32 opacity-50">
                    <Loader2 className="w-8 h-8 text-slate-400 animate-spin mb-4" />
                    <p className="text-slate-500 font-medium">Sincronizando...</p>
                  </div>
                ) : filteredPatients.length === 0 ? (
                   <div className="flex flex-col items-center justify-center py-32 bg-white/40 rounded-[32px] border-2 border-dashed border-slate-100">
                      <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center mb-6 shadow-sm border border-slate-100">
                         <User className="w-8 h-8 text-slate-300" />
                      </div>
                      <h3 className="text-slate-900 font-bold text-xl mb-2">Sua lista está vazia</h3>
                      <p className="text-slate-500 font-medium mb-8">Adicione seu primeiro paciente para começar.</p>
                      <button 
                        onClick={() => setShowNewPatientModal(true)}
                        className="px-6 py-3 bg-white border border-slate-200 text-slate-700 rounded-xl text-sm font-bold hover:bg-slate-50 transition-colors shadow-sm"
                      >
                         Adicionar Paciente
                      </button>
                   </div>
                ) : (
                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6">
                      {filteredPatients.map(patient => (
                         <PatientCard 
                            key={patient.id} 
                            patient={patient} 
                            onClick={() => {
                               setActivePatient(patient);
                               setView('profile');
                            }}
                         />
                      ))}
                   </div>
                )}
             </div>
           )}
           
           {/* AGENDA VIEW */}
           {view === 'agenda' && (
               <GlobalAgenda 
                   patients={patients} 
                   onSelectAppointment={handleGlobalAgendaSelect}
               />
           )}

           {/* PATIENT PROFILE VIEW */}
           {view === 'profile' && activePatient && (
             <div className="max-w-[1400px] mx-auto animate-in fade-in slide-in-from-right-8 duration-500 pt-4 pb-24">
                
                {/* Profile Header */}
                <div className="flex items-start justify-between mb-12">
                   <div className="flex items-center gap-8">
                      <div className={`w-24 h-24 rounded-[32px] flex items-center justify-center text-3xl font-bold text-slate-900 shadow-2xl shadow-indigo-50/50 border border-white bg-gradient-to-br ${getPatientGradient(activePatient.name)}`}>
                         {activePatient.name.charAt(0)}
                      </div>
                      <div>
                         <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight mb-3">{activePatient.name}</h1>
                         <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
                            <span className="flex items-center gap-2 px-3 py-1.5 bg-white rounded-full border border-slate-100 text-slate-600 font-semibold shadow-sm">
                               <User className="w-3.5 h-3.5 text-slate-400" /> {activePatient.age} anos
                            </span>
                            <span className="flex items-center gap-2 px-3 py-1.5 bg-white rounded-full border border-slate-100 text-slate-600 font-semibold shadow-sm">
                               <FileBox className="w-3.5 h-3.5 text-slate-400" /> #{activePatient.recordNumber}
                            </span>
                         </div>
                      </div>
                   </div>

                   <div className="flex gap-3">
                      <button 
                         onClick={triggerNewAppointment}
                         className="px-6 py-4 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-2xl text-sm font-bold shadow-sm transition-all active:scale-95 flex items-center gap-2"
                      >
                         <Calendar className="w-4 h-4" />
                         Agendar
                      </button>
                      
                      <div className="relative">
                        <button 
                           onClick={triggerNewAnalysis}
                           className="group px-6 py-4 bg-black hover:bg-slate-900 text-white rounded-2xl text-sm font-bold shadow-xl shadow-slate-200 transition-all active:scale-95 flex items-center gap-2 hover:-translate-y-0.5"
                        >
                           <Sparkles className="w-4 h-4 text-indigo-300 group-hover:text-white transition-colors" />
                           Nova Análise 3D
                        </button>
                        <input 
                           ref={fileInputRef}
                           type="file" 
                           accept=".stl" 
                           multiple // Enabled multiple file selection
                           className="hidden" 
                           onChange={handleStartAnalysis} 
                        />
                      </div>
                   </div>
                </div>

                {/* Patient Note */}
                {activePatient.notes && (
                  <div className="mb-10 bg-amber-50/50 border border-amber-100/50 p-6 rounded-3xl text-amber-900/80 text-sm font-medium leading-relaxed max-w-2xl backdrop-blur-sm shadow-sm">
                     "{activePatient.notes}"
                  </div>
                )}

                {/* GRID LAYOUT: Left (Prontuarios/Analysis) & Right (Appointments) */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                    
                    {/* Left Column: Clinical History */}
                    <div className="lg:col-span-2 space-y-16">
                         {/* Medical Records Section */}
                        <div className="mb-8">
                            <div className="flex items-center justify-between mb-6">
                                <h3 className="text-xl font-bold text-slate-900 tracking-tight">Prontuários Clínicos</h3>
                                <button onClick={triggerNewMedicalRecord} className="text-xs font-bold text-slate-900 hover:text-indigo-600 bg-white border border-slate-200 px-4 py-2 rounded-xl transition-all shadow-sm hover:shadow-md">
                                    + Adicionar
                                </button>
                            </div>
                            {(!activePatient.medicalRecords || activePatient.medicalRecords.length === 0) ? (
                                <div className="text-center py-10 bg-white/50 rounded-3xl border border-dashed border-slate-200">
                                    <p className="text-slate-400 text-sm font-medium">Nenhum prontuário registrado.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    {activePatient.medicalRecords.map((record) => (
                                        <div key={record.id} className="bg-white border border-slate-100/80 rounded-[24px] p-5 shadow-sm hover:shadow-lg hover:shadow-indigo-500/5 hover:-translate-y-1 transition-all group flex items-start gap-5 cursor-pointer">
                                            <div className="w-12 h-12 bg-indigo-50/50 text-indigo-600 rounded-2xl flex items-center justify-center shrink-0 border border-indigo-100">
                                                <ClipboardList className="w-6 h-6" />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex justify-between items-start mb-1">
                                                    <h4 className="font-bold text-slate-900 text-sm capitalize truncate pr-2">
                                                        {record.template === 'orthodontic' ? 'Ficha de Ortodontia' : 'Prontuário Geral'}
                                                    </h4>
                                                </div>
                                                <span className="text-[10px] font-bold text-slate-400 bg-slate-50 px-2 py-0.5 rounded-md inline-block mb-2">
                                                    {new Date(record.date).toLocaleDateString()}
                                                </span>
                                                <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                                                    {record.data?.queixaPrincipal ? `Queixa: ${record.data.queixaPrincipal}` : 'Sem queixa principal registrada.'}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                         {/* Timeline Header */}
                        <div>
                            <div className="flex items-center gap-4 mb-8">
                                <h3 className="text-xl font-bold text-slate-900 tracking-tight">Análises 3D & Evolução</h3>
                                <div className="h-px bg-slate-100 flex-1"></div>
                            </div>
                            
                            {activePatient.analyses.length === 0 ? (
                            <div className="bg-white border border-dashed border-slate-200 rounded-[32px] p-16 flex flex-col items-center justify-center text-center">
                                <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-4">
                                    <ListIcon className="w-6 h-6 text-slate-300" />
                                </div>
                                <p className="text-slate-900 font-bold mb-1">Nenhuma análise registrada</p>
                                <p className="text-slate-400 text-sm font-medium">O histórico de tratamento aparecerá aqui.</p>
                            </div>
                            ) : (
                            <div className="space-y-8 relative before:absolute before:left-[23px] before:top-8 before:bottom-8 before:w-0.5 before:bg-slate-100">
                                {activePatient.analyses.map((session) => (
                                    <div key={session.id} className="relative pl-14 group">
                                        {/* Timeline Dot */}
                                        <div className="absolute left-0 top-8 w-12 h-12 rounded-full bg-white border-[6px] border-[#FCFCFC] shadow-sm flex items-center justify-center z-10">
                                           <div className={`w-3 h-3 rounded-full ${session.measurements && session.measurements.length > 0 ? 'bg-indigo-600' : 'bg-slate-300'}`}></div>
                                        </div>

                                        {/* Card */}
                                        <div className="bg-white rounded-[32px] p-2 shadow-[0_4px_20px_-8px_rgba(0,0,0,0.05)] border border-slate-100 hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.08)] transition-all group-hover:-translate-y-1 duration-300 cursor-pointer" onClick={() => triggerEditSession(session)}>
                                        <div className="flex gap-8 p-6">
                                            {/* Thumbnail */}
                                            <div className="w-32 h-32 bg-slate-50 rounded-2xl flex-shrink-0 border border-slate-100 flex items-center justify-center overflow-hidden relative shadow-inner group-hover:scale-[1.02] transition-transform">
                                                {session.previewImage ? (
                                                    <img src={session.previewImage} alt="Modelo" className="w-full h-full object-cover" />
                                                ) : (
                                                    <div className="flex flex-col items-center justify-center gap-2 text-slate-300">
                                                        <FileText className="w-8 h-8 opacity-50" />
                                                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Manual</span>
                                                    </div>
                                                )}
                                            </div>
                                            
                                            {/* Content */}
                                            <div className="flex-1 flex flex-col justify-between py-1">
                                                <div>
                                                    <div className="flex justify-between items-start mb-3">
                                                    <div className="flex items-center gap-3 text-xs font-bold text-slate-400 uppercase tracking-wider">
                                                        <Clock className="w-3.5 h-3.5" />
                                                        {new Date(session.date).toLocaleDateString()}
                                                    </div>
                                                    {session.calculations && (
                                                        <span className={`px-3 py-1.5 rounded-full text-[11px] font-bold ${session.calculations.discrepancy < 0 ? 'bg-rose-50 text-rose-600 border border-rose-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'}`}>
                                                            {session.calculations.discrepancy > 0 ? '+' : ''}{session.calculations.discrepancy?.toFixed(1)}mm
                                                        </span>
                                                    )}
                                                    </div>
                                                    
                                                    <h4 className="font-bold text-slate-900 mb-3 text-xl group-hover:text-indigo-900 transition-colors">
                                                    {session.measurements && session.measurements.length > 0 ? 'Análise 3D Digital' : 'Registro Clínico Manual'}
                                                    </h4>
                                                    <p className="text-sm text-slate-500 font-medium line-clamp-2 leading-relaxed">
                                                    {session.aiAnalysis ? session.aiAnalysis.replace(/[#*]/g, '').substring(0, 140) + '...' : 'Sem notas de diagnóstico.'}
                                                    </p>
                                                </div>

                                                <div className="flex justify-end mt-2">
                                                    <span className="text-xs font-bold text-slate-900 group-hover:underline flex items-center gap-1">
                                                    Ver Detalhes <ChevronRight className="w-3.5 h-3.5" />
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            )}
                        </div>
                    </div>

                    {/* Right Column: Appointments */}
                    <div className="lg:col-span-1">
                        <div className="bg-white border border-slate-100 rounded-[32px] p-8 shadow-sm sticky top-24">
                            <div className="flex items-center justify-between mb-8">
                                <h3 className="text-xl font-bold text-slate-900 tracking-tight">Agendamentos</h3>
                                <button onClick={triggerNewAppointment} className="w-10 h-10 flex items-center justify-center bg-slate-50 hover:bg-black hover:text-white rounded-full text-slate-600 transition-all">
                                    <Plus className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="space-y-4">
                                {(!activePatient.appointments || activePatient.appointments.length === 0) && (
                                    <div className="text-center py-10 text-slate-400 text-xs font-medium bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                                        Sem agendamentos futuros.
                                    </div>
                                )}
                                {activePatient.appointments?.map((appt) => {
                                    const totalItems = appt.items.length;
                                    const completedItems = appt.items.filter(i => i.is_completed).length;
                                    const progress = totalItems > 0 ? (completedItems / totalItems) * 100 : 0;

                                    return (
                                        <div 
                                            key={appt.id} 
                                            onClick={() => triggerEditAppointment(appt)}
                                            className="group relative bg-white border border-slate-100 hover:border-indigo-100 rounded-[24px] p-5 transition-all hover:shadow-lg hover:shadow-indigo-500/5 cursor-pointer"
                                        >
                                            <div className="flex justify-between items-start mb-3">
                                                <div>
                                                    <span className={`inline-block w-2 h-2 rounded-full mb-2 ${
                                                        appt.status === 'completed' ? 'bg-emerald-400' : 
                                                        appt.status === 'cancelled' ? 'bg-rose-300' : 'bg-black'
                                                    }`}></span>
                                                    <h4 className="font-bold text-slate-900 text-sm leading-snug group-hover:text-indigo-700 transition-colors">{appt.title}</h4>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-xs font-bold text-slate-900">{new Date(appt.date).toLocaleDateString()}</p>
                                                    <p className="text-[10px] font-semibold text-slate-400">{new Date(appt.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                                                </div>
                                            </div>

                                            {/* Progress Bar for checklist */}
                                            {totalItems > 0 && (
                                                <div className="mt-4">
                                                    <div className="flex justify-between text-[10px] font-bold text-slate-400 mb-1.5">
                                                        <span>Checklist</span>
                                                        <span>{completedItems}/{totalItems}</span>
                                                    </div>
                                                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                                        <div 
                                                            className="h-full bg-slate-900 rounded-full transition-all duration-500 ease-out" 
                                                            style={{ width: `${progress}%` }}
                                                        ></div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    </div>
                </div>
             </div>
           )}

        </main>
      </div>

      {/* Modal Render */}
      {showNewPatientModal && (
         <NewPatientModal 
            onClose={() => setShowNewPatientModal(false)} 
            onSave={handleCreatePatient} 
         />
      )}
      
      {showManualModal && (
         <ManualAnalysisModal 
            initialSession={editingSession}
            onClose={() => { setShowManualModal(false); setEditingSession(null); }}
            onSave={handleSaveAnalysis}
         />
      )}
      
      {showRecordModal && activePatient && (
          <MedicalRecordModal 
              patientId={activePatient.id}
              onClose={() => setShowRecordModal(false)}
              onSave={handleSaveRecord}
          />
      )}
    </div>
  );
};

export default App;
