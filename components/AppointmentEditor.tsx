
import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, Save, Calendar, CheckSquare, StickyNote, Package, Trash2, Clock, CheckCircle2, Circle, Loader2, X, Plus, Search, ChevronRight, MoreHorizontal, AlignLeft } from 'lucide-react';
import { Appointment, AppointmentItem, AppointmentStatus, ItemType, Patient } from '../types';
import { patientService } from '../services/patientService';

interface AppointmentEditorProps {
  patient: Patient;
  existingAppointment?: Appointment | null;
  onBack: () => void;
  onSave: () => void;
}

export const AppointmentEditor: React.FC<AppointmentEditorProps> = ({ patient, existingAppointment, onBack, onSave }) => {
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | null>(existingAppointment?.id || null);
  
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('09:00');
  const [status, setStatus] = useState<AppointmentStatus>('scheduled');
  const [items, setItems] = useState<AppointmentItem[]>([]);
  
  const [isSaving, setIsSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [newItemText, setNewItemText] = useState('');

  // Load appointment data
  useEffect(() => {
    if (selectedAppointmentId) {
      const appt = patient.appointments?.find(a => a.id === selectedAppointmentId);
      if (appt) {
        setTitle(appt.title);
        setDate(appt.date.split('T')[0]);
        setTime(appt.date.includes('T') ? appt.date.split('T')[1].substring(0,5) : '09:00');
        setStatus(appt.status);
        setItems(appt.items ? JSON.parse(JSON.stringify(appt.items)) : []);
      }
    } else {
      // Defaults for new appointment
      setTitle('');
      setDate(new Date().toISOString().split('T')[0]);
      setTime('09:00');
      setStatus('scheduled');
      setItems([]);
    }
    setNewItemText('');
  }, [selectedAppointmentId, patient.appointments]);

  const handleAddItem = (type: ItemType) => {
    const newItem: AppointmentItem = {
      id: undefined, 
      content: newItemText || (type === 'task' ? 'Nova Tarefa' : type === 'material' ? 'Novo Material' : 'Nova Nota'),
      is_completed: false,
      type: type,
      order: items.length
    };
    setItems([...items, newItem]);
    setNewItemText('');
  };

  const handleRemoveItem = async (index: number) => {
     const itemToRemove = items[index];
     if (itemToRemove.id) {
         await patientService.deleteAppointmentItem(itemToRemove.id);
     }
     const newItems = items.filter((_, i) => i !== index);
     setItems(newItems);
  };

  const toggleItemComplete = (index: number) => {
    const newItems = [...items];
    newItems[index].is_completed = !newItems[index].is_completed;
    setItems(newItems);
  };

  const updateItemContent = (index: number, text: string) => {
    const newItems = [...items];
    newItems[index].content = text;
    setItems(newItems);
  };

  const handleSaveForm = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!title) return;
    setIsSaving(true);

    const isoDateTime = `${date}T${time}:00.000Z`;

    const appointmentPayload: Partial<Appointment> = {
        id: selectedAppointmentId || undefined,
        title,
        date: isoDateTime,
        status
    };

    await patientService.saveAppointment(patient.id, appointmentPayload, items);
    await onSave();
    setIsSaving(false);
  };

  const handleDeleteAppointment = async () => {
      if (selectedAppointmentId && confirm("Tem certeza que deseja excluir esta consulta permanentemente?")) {
          setIsSaving(true);
          await patientService.deleteAppointment(selectedAppointmentId);
          await onSave();
          setIsSaving(false);
          setSelectedAppointmentId(null);
      }
  }

  const filteredAppointments = useMemo(() => {
    return (patient.appointments || [])
      .filter(a => a.title.toLowerCase().includes(searchTerm.toLowerCase()))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [patient.appointments, searchTerm]);

  return (
    <div className="flex h-full bg-[#FCFCFC] animate-in slide-in-from-right-4 duration-500 overflow-hidden">
      
      {/* SIDEBAR NAVIGATION */}
      <div className="w-[340px] bg-slate-50/50 border-r border-slate-200/60 flex flex-col z-20 shrink-0 backdrop-blur-xl">
        {/* Header */}
        <div className="h-20 px-6 flex items-center gap-3 border-b border-slate-200/50">
           <button 
             onClick={onBack}
             className="w-10 h-10 flex items-center justify-center rounded-2xl bg-white border border-slate-200 text-slate-400 hover:text-slate-800 hover:border-slate-300 hover:shadow-sm transition-all"
           >
             <ArrowLeft className="w-5 h-5" />
           </button>
           <div className="flex-1 min-w-0">
             <h2 className="font-bold text-slate-900 text-sm truncate">{patient.name}</h2>
             <p className="text-[10px] text-slate-400 font-bold tracking-wider uppercase">Consultas</p>
           </div>
        </div>

        {/* Search & New */}
        <div className="px-4 pt-6 pb-2 space-y-3">
            <button 
                onClick={() => setSelectedAppointmentId(null)}
                className={`group w-full py-3.5 rounded-2xl font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-lg hover:shadow-xl active:scale-95 ${
                    selectedAppointmentId === null 
                    ? 'bg-black text-white shadow-slate-900/20' 
                    : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
            >
                <Plus className="w-4 h-4" />
                Nova Consulta
            </button>

            <div className="relative group">
                <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                <input 
                    type="text" 
                    placeholder="Filtrar histórico..."
                    className="w-full bg-white border border-slate-200 rounded-2xl pl-11 pr-4 py-3 text-xs font-bold text-slate-700 focus:ring-4 focus:ring-slate-100 focus:border-slate-300 outline-none transition-all placeholder:text-slate-400"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto px-4 py-2 space-y-2 custom-scrollbar">
            {filteredAppointments.length === 0 ? (
                <div className="text-center py-12 text-slate-300 text-xs font-bold uppercase tracking-wider">
                    Sem histórico
                </div>
            ) : (
                filteredAppointments.map(appt => {
                    const isSelected = selectedAppointmentId === appt.id;
                    const dateObj = new Date(appt.date);
                    return (
                        <button
                            key={appt.id}
                            onClick={() => setSelectedAppointmentId(appt.id)}
                            className={`w-full text-left p-4 rounded-[20px] transition-all duration-300 flex items-start gap-4 group relative overflow-hidden ${
                                isSelected 
                                ? 'bg-black text-white shadow-xl shadow-slate-900/10 scale-[1.02] z-10' 
                                : 'bg-white hover:bg-white border border-transparent hover:border-slate-200 text-slate-600 hover:shadow-md hover:shadow-slate-200/50 hover:scale-[1.01]'
                            }`}
                        >
                            <div className={`flex flex-col items-center justify-center w-12 h-12 rounded-2xl shrink-0 transition-colors ${
                                isSelected ? 'bg-slate-800 text-white' : 'bg-slate-50 text-slate-900 border border-slate-100'
                            }`}>
                                <span className="text-[9px] font-bold uppercase opacity-60 leading-none mb-0.5">{dateObj.toLocaleDateString('pt-BR', {month:'short'}).replace('.','')}</span>
                                <span className="text-lg font-bold leading-none">{dateObj.getDate()}</span>
                            </div>
                            
                            <div className="flex-1 min-w-0 pt-0.5">
                                <p className={`text-sm font-bold truncate leading-tight ${isSelected ? 'text-white' : 'text-slate-900'}`}>{appt.title}</p>
                                <div className={`flex items-center gap-2 mt-1.5 text-[10px] font-bold ${isSelected ? 'text-slate-400' : 'text-slate-400'}`}>
                                    <Clock className="w-3 h-3" />
                                    {dateObj.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                    {appt.status === 'completed' && (
                                        <span className={`flex items-center gap-1 ml-auto px-1.5 py-0.5 rounded-md ${isSelected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-50 text-emerald-600'}`}>
                                            <CheckCircle2 className="w-3 h-3" /> Feito
                                        </span>
                                    )}
                                </div>
                            </div>
                        </button>
                    );
                })
            )}
        </div>
      </div>

      {/* MAIN EDITOR AREA */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
        <div className="absolute inset-0 bg-noise opacity-50 pointer-events-none"></div>
        
        {/* Top Actions Bar */}
        <div className="h-20 px-8 flex items-center justify-between shrink-0 z-10">
            <div>
               {selectedAppointmentId ? (
                   <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-100/50 px-3 py-1 rounded-full border border-slate-200/50 backdrop-blur-sm">
                       Editando
                   </span>
               ) : (
                   <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest bg-indigo-50 px-3 py-1 rounded-full border border-indigo-100 backdrop-blur-sm">
                       Novo Agendamento
                   </span>
               )}
            </div>

            <div className="flex items-center gap-3">
                {selectedAppointmentId && (
                    <button 
                        onClick={handleDeleteAppointment}
                        className="w-10 h-10 flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Excluir"
                    >
                        <Trash2 className="w-5 h-5" />
                    </button>
                )}
                <button 
                    onClick={() => handleSaveForm()}
                    disabled={isSaving}
                    className="pl-4 pr-5 py-2.5 bg-black text-white rounded-xl font-bold text-sm hover:bg-slate-800 transition-all flex items-center gap-2 shadow-lg shadow-slate-200 active:scale-95 disabled:opacity-70 group"
                >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 group-hover:scale-110 transition-transform" />}
                    Salvar Alterações
                </button>
            </div>
        </div>

        {/* Scrollable Form */}
        <div className="flex-1 overflow-y-auto px-8 pb-10 custom-scrollbar">
            <div className="max-w-4xl mx-auto space-y-8 pt-4">
                
                {/* Title & Meta Group */}
                <div className="bg-white rounded-[32px] p-8 shadow-[0_2px_40px_-12px_rgba(0,0,0,0.08)] border border-slate-100 group focus-within:shadow-[0_8px_60px_-12px_rgba(0,0,0,0.12)] focus-within:border-indigo-100 transition-all duration-500">
                    
                    {/* Big Title Input */}
                    <div className="mb-8">
                        <input 
                            className="w-full text-3xl md:text-4xl font-extrabold bg-transparent border-none p-0 text-slate-900 placeholder:text-slate-300 focus:ring-0 transition-all leading-tight"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Título da Consulta"
                            autoFocus={!selectedAppointmentId}
                        />
                    </div>

                    {/* Meta Controls (Date/Time/Status) */}
                    <div className="flex flex-wrap items-center gap-4">
                        
                        {/* Date Picker Pill */}
                        <div className="relative group/date">
                            <div className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 hover:border-slate-300 rounded-xl px-4 py-2.5 transition-all cursor-pointer">
                                <Calendar className="w-4 h-4 text-slate-500" />
                                <input 
                                    type="date"
                                    className="bg-transparent border-none p-0 text-sm font-bold text-slate-700 focus:ring-0 cursor-pointer w-[110px]"
                                    value={date}
                                    onChange={(e) => setDate(e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Time Picker Pill */}
                        <div className="relative group/time">
                            <div className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 hover:border-slate-300 rounded-xl px-4 py-2.5 transition-all cursor-pointer">
                                <Clock className="w-4 h-4 text-slate-500" />
                                <input 
                                    type="time"
                                    className="bg-transparent border-none p-0 text-sm font-bold text-slate-700 focus:ring-0 cursor-pointer w-[70px]"
                                    value={time}
                                    onChange={(e) => setTime(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="w-px h-8 bg-slate-100 mx-2"></div>

                        {/* Status Toggle */}
                        <div className="flex bg-slate-50 p-1 rounded-xl border border-slate-200">
                            {(['scheduled', 'completed', 'cancelled'] as AppointmentStatus[]).map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    onClick={() => setStatus(s)}
                                    className={`px-4 py-1.5 rounded-lg text-xs font-bold capitalize transition-all flex items-center gap-1.5 ${
                                        status === s 
                                        ? 'bg-white text-slate-900 shadow-sm border border-slate-100'
                                        : 'text-slate-400 hover:text-slate-600'
                                    }`}
                                >
                                    {s === 'completed' && <CheckCircle2 className="w-3 h-3 text-emerald-500" />}
                                    {s === 'scheduled' ? 'Agendado' : s === 'completed' ? 'Realizado' : 'Cancelado'}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Planning / Checklist Section */}
                <div className="flex gap-6 items-start">
                    
                    {/* Left Icon Column */}
                    <div className="pt-4 flex flex-col items-center gap-4 text-slate-300">
                        <div className="w-px h-8 bg-gradient-to-b from-transparent to-slate-200"></div>
                        <div className="w-10 h-10 rounded-full border-2 border-slate-100 flex items-center justify-center bg-white shadow-sm">
                            <AlignLeft className="w-5 h-5 text-indigo-500" />
                        </div>
                        <div className="w-px h-full bg-slate-200/50 flex-1 min-h-[100px]"></div>
                    </div>

                    {/* Main List Content */}
                    <div className="flex-1 space-y-6">
                        
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Planejamento & Notas</h3>
                            <span className="text-[10px] font-bold bg-slate-100 text-slate-500 px-2 py-1 rounded-md">
                                {items.filter(i => i.is_completed).length} / {items.length}
                            </span>
                        </div>

                        {/* Items List */}
                        <div className="space-y-3">
                            {items.map((item, idx) => (
                                <div 
                                    key={idx} 
                                    className={`group relative flex items-start gap-4 p-4 rounded-2xl border transition-all duration-300 ${
                                        item.is_completed 
                                        ? 'bg-slate-50 border-slate-100 opacity-70' 
                                        : 'bg-white border-white shadow-[0_4px_20px_-8px_rgba(0,0,0,0.05)] hover:border-slate-200 hover:shadow-md'
                                    }`}
                                >
                                    <button 
                                        type="button"
                                        onClick={() => toggleItemComplete(idx)}
                                        className={`mt-0.5 shrink-0 transition-all hover:scale-110 active:scale-95 ${
                                            item.is_completed 
                                            ? 'text-emerald-500' 
                                            : item.type === 'task' ? 'text-slate-300 hover:text-indigo-500' : 'text-slate-300 hover:text-slate-400'
                                        }`}
                                    >
                                        {item.type === 'task' ? (
                                            item.is_completed ? <CheckCircle2 className="w-6 h-6" /> : <Circle className="w-6 h-6 stroke-[2.5]" />
                                        ) : item.type === 'material' ? (
                                            <Package className={`w-5 h-5 ${item.is_completed ? 'text-emerald-500' : 'text-cyan-500'}`} />
                                        ) : (
                                            <StickyNote className="w-5 h-5 text-amber-500" />
                                        )}
                                    </button>

                                    <input 
                                        className={`flex-1 bg-transparent border-none p-0 text-sm font-bold focus:ring-0 transition-colors ${
                                            item.is_completed ? 'text-slate-400 line-through decoration-slate-300 decoration-2' : 'text-slate-700'
                                        }`}
                                        value={item.content}
                                        onChange={(e) => updateItemContent(idx, e.target.value)}
                                    />

                                    <button 
                                        type="button" 
                                        onClick={() => handleRemoveItem(idx)}
                                        className="opacity-0 group-hover:opacity-100 p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all absolute right-2 top-1/2 -translate-y-1/2"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>

                        {/* Add Item Bar */}
                        <div className="relative group">
                            <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center gap-2 text-slate-400">
                                <Plus className="w-4 h-4" />
                            </div>
                            <input 
                                className="w-full bg-white/50 hover:bg-white border border-dashed border-slate-300 hover:border-indigo-300 rounded-2xl pl-12 pr-32 py-4 text-sm font-medium focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-400 transition-all placeholder:text-slate-400"
                                placeholder="Adicionar novo item..."
                                value={newItemText}
                                onChange={(e) => setNewItemText(e.target.value)}
                                onKeyDown={(e) => {
                                    if(e.key === 'Enter') {
                                        e.preventDefault();
                                        handleAddItem('task');
                                    }
                                }}
                            />
                            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1 opacity-0 group-focus-within:opacity-100 transition-opacity">
                                <button type="button" onClick={() => handleAddItem('task')} title="Tarefa" className="p-2 hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 rounded-lg transition-colors">
                                    <CheckSquare className="w-4 h-4" />
                                </button>
                                <button type="button" onClick={() => handleAddItem('note')} title="Nota" className="p-2 hover:bg-amber-50 text-slate-400 hover:text-amber-600 rounded-lg transition-colors">
                                    <StickyNote className="w-4 h-4" />
                                </button>
                                <button type="button" onClick={() => handleAddItem('material')} title="Material" className="p-2 hover:bg-cyan-50 text-slate-400 hover:text-cyan-600 rounded-lg transition-colors">
                                    <Package className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                    </div>
                </div>

            </div>
        </div>
      </div>
    </div>
  );
};
