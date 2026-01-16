
import React, { useState } from 'react';
import { X, Save, Calendar, CheckSquare, StickyNote, Package, Plus, Trash2, Clock, CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { Appointment, AppointmentItem, AppointmentStatus, ItemType } from '../types';
import { patientService } from '../services/patientService';

interface AppointmentModalProps {
  patientId: string;
  existingAppointment?: Appointment | null;
  onClose: () => void;
  onSave: () => void;
}

export const AppointmentModal: React.FC<AppointmentModalProps> = ({ patientId, existingAppointment, onClose, onSave }) => {
  const [title, setTitle] = useState(existingAppointment?.title || '');
  const [date, setDate] = useState(existingAppointment?.date ? existingAppointment.date.split('T')[0] : new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState(existingAppointment?.date && existingAppointment.date.includes('T') ? existingAppointment.date.split('T')[1].substring(0,5) : '09:00');
  const [status, setStatus] = useState<AppointmentStatus>(existingAppointment?.status || 'scheduled');
  const [items, setItems] = useState<AppointmentItem[]>(existingAppointment?.items ? [...existingAppointment.items] : []);
  const [isSaving, setIsSaving] = useState(false);

  // Item Input State
  const [newItemText, setNewItemText] = useState('');

  const handleAddItem = (type: ItemType) => {
    const newItem: AppointmentItem = {
      // Temporary ID for UI key until saved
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
         // If it existed in DB, delete it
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

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title) return;
    setIsSaving(true);

    const isoDateTime = `${date}T${time}:00.000Z`;

    const appointmentPayload: Partial<Appointment> = {
        id: existingAppointment?.id,
        title,
        date: isoDateTime,
        status
    };

    await patientService.saveAppointment(patientId, appointmentPayload, items);
    onSave();
    onClose();
  };

  const handleDeleteAppointment = async () => {
      if (existingAppointment && confirm("Tem certeza que deseja excluir esta consulta?")) {
          setIsSaving(true);
          await patientService.deleteAppointment(existingAppointment.id);
          onSave();
          onClose();
      }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-2xl h-[85vh] flex flex-col overflow-hidden border border-white/20 scale-100 animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="bg-white px-8 py-6 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div>
             <h2 className="font-bold text-slate-900 text-xl tracking-tight">{existingAppointment ? 'Editar Consulta' : 'Nova Consulta'}</h2>
             <p className="text-sm text-slate-500 font-medium">Planejamento e execução clínica</p>
          </div>
          <div className="flex gap-2">
             {existingAppointment && (
                 <button onClick={handleDeleteAppointment} type="button" className="text-red-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-xl transition-colors">
                    <Trash2 className="w-5 h-5" />
                 </button>
             )}
             <button onClick={onClose} className="text-slate-400 hover:text-slate-600 hover:bg-slate-50 p-2 rounded-xl transition-colors">
                <X className="w-6 h-6" />
             </button>
          </div>
        </div>

        <div className="flex-1 flex flex-col overflow-hidden">
            {/* Form Fields */}
            <div className="p-8 overflow-y-auto custom-scrollbar flex-1">
                <form id="appt-form" onSubmit={handleSaveForm} className="space-y-6">
                    
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Procedimento / Título</label>
                        <input 
                            autoFocus
                            className="w-full text-lg font-bold bg-slate-50 border-none rounded-xl px-4 py-3 text-slate-800 focus:ring-2 focus:ring-indigo-500/10 placeholder:text-slate-300"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Ex: Instalação Aparelho Superior"
                            required
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-5">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Data</label>
                            <div className="relative">
                                <Calendar className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input 
                                    type="date"
                                    className="w-full bg-slate-50 border-none rounded-xl pl-10 pr-4 py-3 text-sm font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500/10"
                                    value={date}
                                    onChange={(e) => setDate(e.target.value)}
                                    required
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Horário</label>
                            <div className="relative">
                                <Clock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input 
                                    type="time"
                                    className="w-full bg-slate-50 border-none rounded-xl pl-10 pr-4 py-3 text-sm font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500/10"
                                    value={time}
                                    onChange={(e) => setTime(e.target.value)}
                                    required
                                />
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-3">Status</label>
                        <div className="flex gap-2">
                            {(['scheduled', 'completed', 'cancelled'] as AppointmentStatus[]).map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    onClick={() => setStatus(s)}
                                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold capitalize transition-all border ${
                                        status === s 
                                        ? s === 'completed' ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : s === 'cancelled' ? 'bg-slate-100 text-slate-600 border-slate-200' : 'bg-indigo-100 text-indigo-700 border-indigo-200'
                                        : 'bg-white border-slate-100 text-slate-400 hover:bg-slate-50'
                                    }`}
                                >
                                    {s === 'scheduled' ? 'Agendado' : s === 'completed' ? 'Realizado' : 'Cancelado'}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="border-t border-slate-100 pt-6">
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-4">Planejamento & Checklist</label>
                        
                        {/* Add Item Bar */}
                        <div className="flex gap-2 mb-6">
                            <input 
                                className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/10 transition-all"
                                placeholder="Digite um item..."
                                value={newItemText}
                                onChange={(e) => setNewItemText(e.target.value)}
                                onKeyDown={(e) => {
                                    if(e.key === 'Enter') {
                                        e.preventDefault();
                                        handleAddItem('task');
                                    }
                                }}
                            />
                            <div className="flex gap-1">
                                <button type="button" onClick={() => handleAddItem('task')} title="Adicionar Tarefa" className="p-2.5 bg-slate-50 hover:bg-indigo-50 text-slate-500 hover:text-indigo-600 rounded-xl border border-slate-200 hover:border-indigo-200 transition-all">
                                    <CheckSquare className="w-4 h-4" />
                                </button>
                                <button type="button" onClick={() => handleAddItem('note')} title="Adicionar Nota" className="p-2.5 bg-slate-50 hover:bg-amber-50 text-slate-500 hover:text-amber-600 rounded-xl border border-slate-200 hover:border-amber-200 transition-all">
                                    <StickyNote className="w-4 h-4" />
                                </button>
                                <button type="button" onClick={() => handleAddItem('material')} title="Adicionar Material" className="p-2.5 bg-slate-50 hover:bg-cyan-50 text-slate-500 hover:text-cyan-600 rounded-xl border border-slate-200 hover:border-cyan-200 transition-all">
                                    <Package className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {/* Items List */}
                        <div className="space-y-3">
                            {items.length === 0 && (
                                <div className="text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                                    <p className="text-slate-400 text-xs font-medium">Nenhum item adicionado ao planejamento.</p>
                                </div>
                            )}
                            {items.map((item, idx) => (
                                <div 
                                    key={idx} 
                                    className={`group flex items-start gap-3 p-3 rounded-xl border transition-all ${
                                        item.type === 'note' ? 'bg-amber-50/50 border-amber-100' :
                                        item.type === 'material' ? 'bg-cyan-50/50 border-cyan-100' :
                                        'bg-white border-slate-100'
                                    }`}
                                >
                                    <button 
                                        type="button"
                                        onClick={() => toggleItemComplete(idx)}
                                        className={`mt-0.5 shrink-0 transition-colors ${item.is_completed ? 'text-emerald-500' : 'text-slate-300 hover:text-slate-400'}`}
                                    >
                                        {item.type === 'task' ? (
                                            item.is_completed ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5" />
                                        ) : item.type === 'material' ? (
                                            <Package className={`w-4 h-4 ${item.is_completed ? 'text-emerald-500' : 'text-cyan-500'}`} />
                                        ) : (
                                            <StickyNote className="w-4 h-4 text-amber-500" />
                                        )}
                                    </button>

                                    <input 
                                        className={`flex-1 bg-transparent border-none p-0 text-sm font-medium focus:ring-0 ${item.is_completed ? 'text-slate-400 line-through' : 'text-slate-700'}`}
                                        value={item.content}
                                        onChange={(e) => updateItemContent(idx, e.target.value)}
                                    />

                                    <button 
                                        type="button" 
                                        onClick={() => handleRemoveItem(idx)}
                                        className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-all"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                </form>
            </div>

            {/* Footer */}
            <div className="p-6 border-t border-slate-50 bg-white">
                <button 
                    onClick={handleSaveForm}
                    disabled={isSaving}
                    className="w-full py-3.5 bg-slate-900 text-white rounded-xl font-bold text-sm hover:bg-slate-800 transition-all flex items-center justify-center gap-2 shadow-lg shadow-slate-200 active:scale-[0.98]"
                >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Salvar Consulta
                </button>
            </div>
        </div>
      </div>
    </div>
  );
};
