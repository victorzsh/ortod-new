
import React, { useMemo, useState } from 'react';
import { Calendar, Search, Filter, ChevronRight, User, CheckCircle2, Clock } from 'lucide-react';
import { Patient, Appointment } from '../types';

interface GlobalAgendaProps {
  patients: Patient[];
  onSelectAppointment: (patient: Patient, appointment: Appointment) => void;
}

export const GlobalAgenda: React.FC<GlobalAgendaProps> = ({ patients, onSelectAppointment }) => {
  const [filter, setFilter] = useState<'all' | 'scheduled' | 'today'>('all');
  const [search, setSearch] = useState('');

  const allAppointments = useMemo(() => {
    let appointments: { patient: Patient, appt: Appointment }[] = [];
    patients.forEach(p => {
        if (p.appointments) {
            p.appointments.forEach(a => {
                appointments.push({ patient: p, appt: a });
            });
        }
    });

    return appointments.filter(item => {
        const matchesSearch = item.patient.name.toLowerCase().includes(search.toLowerCase()) || 
                              item.appt.title.toLowerCase().includes(search.toLowerCase());
        
        if (!matchesSearch) return false;

        const apptDate = new Date(item.appt.date);
        const today = new Date();

        if (filter === 'scheduled') return item.appt.status === 'scheduled';
        if (filter === 'today') {
            return apptDate.getDate() === today.getDate() && 
                   apptDate.getMonth() === today.getMonth() && 
                   apptDate.getFullYear() === today.getFullYear();
        }
        return true;
    }).sort((a, b) => new Date(a.appt.date).getTime() - new Date(b.appt.date).getTime());
  }, [patients, filter, search]);

  return (
    <div className="max-w-[1200px] mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 pt-8 px-8 pb-12">
        
        {/* Header */}
        <div className="flex items-end justify-between mb-12">
            <div>
                <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">Agenda</h1>
                <p className="text-slate-500 font-medium mt-2">Visão geral de todos os compromissos.</p>
            </div>
            
            <div className="flex gap-4">
                <div className="relative w-72 group">
                    <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-black transition-colors" />
                    <input 
                        type="text" 
                        placeholder="Buscar na agenda..." 
                        className="w-full pl-11 pr-4 py-3 bg-white border border-slate-100 rounded-2xl text-sm font-semibold text-slate-700 focus:ring-0 focus:shadow-[0_0_0_2px_#000] outline-none transition-all shadow-sm placeholder:text-slate-400"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                </div>
                <div className="bg-white p-1.5 rounded-2xl border border-slate-100 flex shadow-sm">
                    <button 
                        onClick={() => setFilter('all')}
                        className={`px-5 py-2 rounded-xl text-xs font-bold transition-all ${filter === 'all' ? 'bg-black text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                    >
                        Todos
                    </button>
                    <button 
                        onClick={() => setFilter('scheduled')}
                        className={`px-5 py-2 rounded-xl text-xs font-bold transition-all ${filter === 'scheduled' ? 'bg-indigo-500 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                    >
                        Agendados
                    </button>
                    <button 
                        onClick={() => setFilter('today')}
                        className={`px-5 py-2 rounded-xl text-xs font-bold transition-all ${filter === 'today' ? 'bg-emerald-500 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                    >
                        Hoje
                    </button>
                </div>
            </div>
        </div>

        {/* Floating Card List */}
        <div className="space-y-3">
            {allAppointments.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-32 text-slate-400 bg-slate-50/50 rounded-[32px] border-2 border-dashed border-slate-100">
                    <Calendar className="w-12 h-12 mb-4 opacity-20" />
                    <p className="font-medium text-sm">Nenhum agendamento encontrado.</p>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-12 gap-4 px-8 py-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest opacity-60">
                        <div className="col-span-2">Data</div>
                        <div className="col-span-3">Paciente</div>
                        <div className="col-span-4">Procedimento</div>
                        <div className="col-span-2">Status</div>
                        <div className="col-span-1"></div>
                    </div>

                    {allAppointments.map(({ patient, appt }) => {
                        const dateObj = new Date(appt.date);
                        const isToday = new Date().toDateString() === dateObj.toDateString();

                        return (
                            <div 
                                key={appt.id} 
                                onClick={() => onSelectAppointment(patient, appt)}
                                className="group grid grid-cols-12 gap-4 px-8 py-5 items-center bg-white border border-slate-100 hover:border-slate-200 rounded-[24px] shadow-sm hover:shadow-[0_12px_30px_-10px_rgba(0,0,0,0.06)] hover:scale-[1.01] hover:-translate-y-0.5 transition-all duration-300 cursor-pointer"
                            >
                                <div className="col-span-2">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-12 h-12 rounded-2xl flex flex-col items-center justify-center border shrink-0 transition-colors ${isToday ? 'bg-black text-white border-black' : 'bg-slate-50 border-slate-100 text-slate-600 group-hover:bg-slate-100'}`}>
                                            <span className="text-[9px] font-bold uppercase opacity-70 mb-0.5">{dateObj.toLocaleDateString('pt-BR', { month: 'short' }).replace('.','')}</span>
                                            <span className="text-sm font-extrabold leading-none">{dateObj.getDate()}</span>
                                        </div>
                                        <div>
                                            <span className="block text-xs font-bold text-slate-900">{dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                            {isToday && <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Hoje</span>}
                                        </div>
                                    </div>
                                </div>
                                <div className="col-span-3 flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-500 group-hover:bg-slate-200 transition-colors">
                                        {patient.name.charAt(0)}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold text-slate-900 truncate">{patient.name}</p>
                                        <p className="text-[10px] font-semibold text-slate-400">#{patient.recordNumber}</p>
                                    </div>
                                </div>
                                <div className="col-span-4">
                                    <p className="text-sm font-semibold text-slate-700 truncate group-hover:text-black transition-colors">
                                        {appt.title}
                                    </p>
                                    {appt.items.length > 0 && (
                                        <div className="flex items-center gap-2 mt-1">
                                            <div className="h-1 w-16 bg-slate-100 rounded-full overflow-hidden">
                                                <div 
                                                    className="h-full bg-slate-300 group-hover:bg-black transition-colors" 
                                                    style={{ width: `${(appt.items.filter(i => i.is_completed).length / appt.items.length) * 100}%` }}
                                                ></div>
                                            </div>
                                            <p className="text-[10px] font-bold text-slate-400">
                                                {appt.items.filter(i => i.is_completed).length}/{appt.items.length}
                                            </p>
                                        </div>
                                    )}
                                </div>
                                <div className="col-span-2">
                                    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wide transition-colors ${
                                        appt.status === 'completed' ? 'bg-emerald-50 text-emerald-600' :
                                        appt.status === 'cancelled' ? 'bg-rose-50 text-rose-600' :
                                        'bg-indigo-50 text-indigo-600 group-hover:bg-black group-hover:text-white'
                                    }`}>
                                        {appt.status === 'completed' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                                        {appt.status === 'scheduled' ? 'Agendado' : appt.status === 'completed' ? 'Realizado' : 'Cancelado'}
                                    </span>
                                </div>
                                <div className="col-span-1 flex justify-end">
                                    <div className="w-8 h-8 rounded-full flex items-center justify-center bg-transparent group-hover:bg-slate-50 text-slate-300 group-hover:text-black transition-all">
                                        <ChevronRight className="w-4 h-4" />
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </>
            )}
        </div>
    </div>
  );
}
