export type LanguageCode = "en-IN" | "hi-IN" | "ta-IN";

export type ConversationMode = "inbound" | "outbound";

export type IntentName =
  | "book"
  | "reschedule"
  | "cancel"
  | "confirm"
  | "reject"
  | "status"
  | "fallback";

export type ToolName =
  | "lookupPatient"
  | "getUpcomingAppointment"
  | "searchAvailability"
  | "bookAppointment"
  | "rescheduleAppointment"
  | "cancelAppointment"
  | "recordCampaignOutcome"
  | "updateLanguagePreference";

export interface PatientProfile {
  id: string;
  name: string;
  phone: string;
  preferredLanguage: LanguageCode;
  preferredDoctorId?: string;
  preferredTimeWindow?: "morning" | "afternoon" | "evening";
  lastAppointmentId?: string;
  notes: string[];
}

export interface DoctorProfile {
  id: string;
  name: string;
  specialty: string;
  languages: LanguageCode[];
  slots: string[];
}

export interface Appointment {
  id: string;
  patientId: string;
  doctorId: string;
  startIso: string;
  status: "booked" | "cancelled";
  createdAtIso: string;
  updatedAtIso: string;
  source: ConversationMode;
}

export interface ParsedRequest {
  intent: IntentName;
  doctorHint?: string;
  isoDate?: string;
  timeText?: string;
  timeWindow?: "morning" | "afternoon" | "evening";
  wantsNextAvailable?: boolean;
}

export interface SessionState {
  id: string;
  patientId: string;
  mode: ConversationMode;
  language: LanguageCode;
  createdAt: number;
  updatedAt: number;
  currentIntent?: IntentName;
  pendingAction?:
    | {
        kind: "book" | "reschedule" | "cancel";
        doctorId?: string;
        slotIso?: string;
        appointmentId?: string;
      }
    | undefined;
  lastSuggestedSlots: string[];
  lastDoctorId?: string;
}

export interface TraceEvent {
  at: string;
  stage: string;
  detail: string;
}

export interface ToolCallTrace {
  name: ToolName;
  startedAt: string;
  durationMs: number;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
}

export interface TurnLatency {
  totalServerMs: number;
  languageMs: number;
  parseMs: number;
  toolMs: number;
  responseMs: number;
  requestReceivedAt: number;
  responseReadyAt: number;
}

export interface AgentTurnResponse {
  sessionId: string;
  language: LanguageCode;
  replyText: string;
  traces: TraceEvent[];
  toolCalls: ToolCallTrace[];
  latency: TurnLatency;
  state: SessionState;
}
