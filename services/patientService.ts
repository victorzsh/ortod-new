
import { supabase } from './supabase';
import { Patient, AnalysisSession, MedicalRecord, Appointment, AppointmentItem } from '../types';

// Helper to get current user ID (throws if not logged in, handle in UI)
const getCurrentUserId = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Usuário não autenticado");
  return user.id;
};

export const patientService = {
  // Fetch all patients and their nested analyses
  async getPatients(): Promise<Patient[]> {
    try {
      // 1. Fetch patients with nested relations
      const { data, error } = await supabase
        .from('patients')
        .select(`
          *,
          model_analyses (*),
          medical_records (*),
          appointments (
            *,
            appointment_items (*)
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (!data) return [];

      // Map DB structure (snake_case) to Frontend structure (camelCase)
      return data.map((p: any) => ({
        id: p.id,
        name: p.name,
        age: p.age,
        recordNumber: p.case_number, // Mapped from case_number
        notes: p.notes || "", 
        createdAt: p.created_at,
        
        appointments: p.appointments ? p.appointments.map((appt: any) => ({
            id: appt.id,
            patientId: appt.patient_id,
            date: appt.date,
            title: appt.title,
            status: appt.status,
            items: appt.appointment_items ? appt.appointment_items.sort((a: any, b: any) => a.order - b.order) : []
        })).sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime()) : [],

        medicalRecords: p.medical_records ? p.medical_records.map((r: any) => ({
            id: r.id,
            template: r.template_type,
            date: r.created_at,
            data: r.record_data,
            attachments: r.attachments || []
        })) : [],
        
        analyses: p.model_analyses ? p.model_analyses.map((a: any) => {
            const ad = a.analysis_data || {};
            
            // --- ADAPTER LOGIC ---
            let calculations = { requiredSpace: 0, availableSpace: 0, discrepancy: 0 };

            if (ad.groups && Array.isArray(ad.groups)) {
               let totalRequired = 0;
               let totalAvailable = 0;

               ad.groups.forEach((group: any) => {
                  if (typeof group.presentSpace === 'number') totalAvailable += group.presentSpace;
                  if (group.requiredSpaces && typeof group.requiredSpaces === 'object') {
                     Object.values(group.requiredSpaces).forEach((val) => {
                        if (typeof val === 'number') totalRequired += val;
                     });
                  }
               });

               calculations = {
                  requiredSpace: totalRequired,
                  availableSpace: totalAvailable,
                  discrepancy: totalAvailable - totalRequired
               };
            } 
            else if (ad.calculations) {
               calculations = ad.calculations;
            }

            return {
              id: a.id,
              date: a.created_at,
              previewImage: ad.previewImage,
              aiAnalysis: ad.aiAnalysis || null,
              calculations: calculations,
              measurementsCount: ad.measurementsCount || 0,
              measurements: ad.measurements || [],
              modelConfigs: ad.modelConfigs || [], // Retrieve saved model positions
              detailedAnalysis: ad 
            };
        }) : []
      }));
    } catch (err: any) {
      console.error("Error fetching patients:", err);
      return [];
    }
  },

  // Create a new patient
  async createPatient(patientData: Partial<Patient>): Promise<Patient | null> {
    try {
      const userId = await getCurrentUserId();

      const { data, error } = await supabase
        .from('patients')
        .insert({
          user_id: userId,
          name: patientData.name,
          age: patientData.age,
          case_number: patientData.recordNumber,
          treatment_date: new Date().toISOString(), 
          notes: patientData.notes 
        })
        .select()
        .single();

      if (error) throw error;

      return {
        id: data.id,
        name: data.name,
        age: data.age,
        recordNumber: data.case_number,
        notes: data.notes || "",
        createdAt: data.created_at,
        analyses: [],
        medicalRecords: [],
        appointments: []
      };
    } catch (err) {
      console.error("Error creating patient:", err);
      return null;
    }
  },

  // Save or Update an analysis
  async saveAnalysis(patientId: string, session: AnalysisSession): Promise<boolean> {
    try {
      const userId = await getCurrentUserId();

      const analysisPayload = {
        patient_id: patientId,
        user_id: userId,
        arch_type: 'superior', 
        analysis_data: session.detailedAnalysis ? {
           ...session.detailedAnalysis, 
           aiAnalysis: session.aiAnalysis, 
           previewImage: session.previewImage
        } : {
          previewImage: session.previewImage,
          aiAnalysis: session.aiAnalysis,
          calculations: session.calculations,
          measurementsCount: session.measurementsCount,
          measurements: session.measurements,
          modelConfigs: session.modelConfigs // Save model positions
        }
      };

      if (session.id && session.id.length > 10) { 
         const { error } = await supabase
           .from('model_analyses')
           .update(analysisPayload)
           .eq('id', session.id);
         if (error) throw error;
      } else {
         const { error } = await supabase
           .from('model_analyses')
           .insert(analysisPayload);
         if (error) throw error;
      }

      return true;
    } catch (err) {
      console.error("Error saving analysis:", err);
      return false;
    }
  },

  // Save a Medical Record
  async saveMedicalRecord(patientId: string, record: Partial<MedicalRecord>): Promise<boolean> {
     try {
        const userId = await getCurrentUserId();

        const { error } = await supabase
          .from('medical_records')
          .insert({
             patient_id: patientId,
             user_id: userId,
             template_type: record.template,
             record_data: record.data,
             attachments: record.attachments
          });
        
        if (error) throw error;
        return true;
     } catch (err) {
        console.error("Error saving medical record:", err);
        return false;
     }
  },

  // --- Appointments Logic ---
  
  async saveAppointment(patientId: string, appointment: Partial<Appointment>, items: AppointmentItem[]): Promise<boolean> {
    try {
        const userId = await getCurrentUserId();
        
        let appointmentId = appointment.id;

        // 1. Insert or Update Appointment
        if (!appointmentId) {
            const { data, error } = await supabase
                .from('appointments')
                .insert({
                    patient_id: patientId,
                    user_id: userId,
                    title: appointment.title,
                    date: appointment.date,
                    status: appointment.status || 'scheduled'
                })
                .select()
                .single();
            
            if (error) throw error;
            appointmentId = data.id;
        } else {
             const { error } = await supabase
                .from('appointments')
                .update({
                    title: appointment.title,
                    date: appointment.date,
                    status: appointment.status
                })
                .eq('id', appointmentId);
            if (error) throw error;
        }

        // 2. Handle Items (Delete all existing for this appt and re-insert logic is simplest for sync)
        if (items.length > 0) {
             const itemsToUpsert = items.map((item, index) => ({
                 id: item.id, // If undefined, Supabase insert will gen ID
                 appointment_id: appointmentId,
                 content: item.content,
                 is_completed: item.is_completed,
                 type: item.type,
                 order: index // Persist order
             }));

             const { error: itemError } = await supabase
                .from('appointment_items')
                .upsert(itemsToUpsert);
            
             if (itemError) throw itemError;
        }
        
        return true;
    } catch (err) {
        console.error("Error saving appointment:", err);
        return false;
    }
  },

  async deleteAppointmentItem(itemId: string): Promise<boolean> {
      try {
          const { error } = await supabase.from('appointment_items').delete().eq('id', itemId);
          if (error) throw error;
          return true;
      } catch (e) {
          console.error(e);
          return false;
      }
  },

  async deleteAppointment(appointmentId: string): Promise<boolean> {
    try {
        await supabase.from('appointment_items').delete().eq('appointment_id', appointmentId);
        
        const { error } = await supabase.from('appointments').delete().eq('id', appointmentId);
        if (error) throw error;
        return true;
    } catch (e) {
        console.error(e);
        return false;
    }
  }
};
