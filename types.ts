
export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export type MeasurementType = 'required' | 'available';

// Interaction Modes - Simplified
export type ToolMode = MeasurementType | 'orientation' | null;

export interface MeasurementAnchor {
  modelId: string;
  localPoint: Point3D;
}

export interface Measurement {
  id: string;
  type: MeasurementType;
  start: Point3D; // World position (calculated)
  end: Point3D;   // World position (calculated)
  distance: number; // in mm
  label?: string; 
  // Anchors allows us to "stick" the measurement to a moving model
  anchors?: {
    start: MeasurementAnchor;
    end: MeasurementAnchor;
  };
}

export interface AnalysisData {
  requiredSpace: number; // Soma dos diâmetros mesiodistais
  availableSpace: number; // Perímetro do arco
  discrepancy: number; // Disponível - Requerido
}

export interface AnalysisResult {
  markdown: string;
  timestamp: Date;
}

export interface ViewerRef {
  captureScreenshot: () => string | null;
}

// 3D Object Management
export interface RenderedModel {
  id: string;
  file: File;
  name: string;
  visible: boolean;
  opacity: number;
  color: string;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  locked: boolean; // Prevent movement
}

// Persistable Config for Models (without the File object)
export interface ModelConfig {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  color: string;
  opacity: number;
  visible: boolean;
}

// Complex Legacy Data Structure Types
export interface LegacyToothGroup {
  id: string;
  name: string;
  teeth: string[];
  presentSpace: number; // Espaço Disponível no segmento
  presentSpaceType?: string;
  requiredSpaces: Record<string, number>; // Mapa: "24": 6.6
}

export interface LegacyAnalysisData {
  groups: LegacyToothGroup[];
  molars?: Record<string, number>;
  icDistance?: number;
  imDistance?: number;
}

// Types for Dashboard
export interface AnalysisSession {
  id: string;
  date: string; // ISO String
  previewImage?: string; // Base64 thumbnail for the history grid
  aiAnalysis: string | null; // The markdown result
  calculations: AnalysisData;
  measurementsCount: number;
  measurements: Measurement[]; // Added to persist the actual lines/dots
  modelConfigs?: ModelConfig[]; // Added to persist model positions/rotations
  detailedAnalysis?: LegacyAnalysisData | any; // Stores the complex JSON structure
}

// --- Medical Record Types ---

export type RecordTemplate = 'orthodontic' | 'general';

export interface OrthoRecordData {
  // 1. Dados Cadastrais & Anamnese
  queixaPrincipal: string;
  etnia: string;
  doencas: string;
  alergias: string;
  cirurgias: string;
  estadoGeral: string;
  traumatismo: string;
  habitos: string; 
  
  // 2. Exame Clínico (Psicológico e Frontal)
  tipoPsicologico: string;
  simetriaFacial: string;
  tipoFacial: string;
  selamentoLabial: string;
  relacaoLsLs: string;
  espessuraLabial: string;
  tonicidadeLabial: string;
  tonicidadeMentoniano: string;
  presencaZigomatico: string;

  // 3. Análise Frontal Sorrindo
  simetriaSorriso: string;
  gengivaIncisivos: string;
  corredorBucal: string;

  // 4. Análise de Perfil
  perfil: string;
  dimensaoVertical: string;
  nariz: string;
  maxila: string;
  mandibula: string;
  anguloNasolabial: string;
  posicaoLabioSup: string;
  posicaoLabioInf: string;
  mento: string;
  sulcoMentolabial: string;

  // 5. Análise Funcional
  respiracao: string;
  degluticao: string;
  fonacao: string;
  
  // 6. Análise Oclusal
  dentatura: string;
  erupcao: string;
  linhaMediaSup: string;
  linhaMediaInf: string;
  trespasseHorizontal: string;
  trespasseVertical: string;
  mordidaCruzada: string;
  curvaSpee: string;
  relacaoMolaresDir: string;
  relacaoMolaresEsq: string;
  relacaoCaninosDir: string;
  relacaoCaninosEsq: string;
  classificacaoAndrews: string;
  
  observacoesGerais: string;
}

export interface MedicalRecord {
  id: string;
  template: RecordTemplate;
  date: string;
  data: OrthoRecordData | any;
  attachments?: string[];
}

// --- Appointment Types ---

export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled';
export type ItemType = 'task' | 'note' | 'material';

export interface AppointmentItem {
  id?: string;
  content: string;
  is_completed: boolean;
  type: ItemType;
  order: number;
}

export interface Appointment {
  id: string;
  patientId: string;
  date: string; // ISO string
  title: string;
  status: AppointmentStatus;
  items: AppointmentItem[];
}

export interface Patient {
  id: string;
  name: string;
  age: string;
  recordNumber: string;
  notes: string;
  createdAt: string;
  analyses: AnalysisSession[];
  medicalRecords?: MedicalRecord[];
  appointments?: Appointment[];
}
