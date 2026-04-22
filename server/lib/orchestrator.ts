import { randomUUID } from "node:crypto";
import { AppointmentStore } from "./appointment-store.ts";
import { detectLanguage } from "./language.ts";
import { MemoryStore } from "./memory-store.ts";
import { parseUtterance } from "./nlu.ts";
import { appendNdjson } from "./persistence.ts";
import { replyLibrary } from "./replies.ts";
import type {
  AgentTurnResponse,
  ConversationMode,
  DoctorProfile,
  ParsedRequest,
  SessionState,
  ToolCallTrace,
  TraceEvent,
  ToolName,
  TurnLatency
} from "../types.ts";

export class VoiceAgentOrchestrator {
  private readonly memory: MemoryStore;
  private readonly appointments: AppointmentStore;

  constructor(memory = new MemoryStore(), appointments = new AppointmentStore()) {
    this.memory = memory;
    this.appointments = appointments;
  }

  bootstrap() {
    return {
      patients: this.memory.listPatients(),
      doctors: this.appointments.listDoctors(),
      recentLatency: this.readRecentLatency()
    };
  }

  startSession(input: { patientId: string; mode: ConversationMode }) {
    const patient = this.memory.getPatient(input.patientId);
    if (!patient) {
      throw new Error("Patient not found");
    }
    const session = this.memory.createSession({
      id: randomUUID(),
      patientId: patient.id,
      mode: input.mode,
      language: patient.preferredLanguage,
      lastSuggestedSlots: []
    });
    return {
      session,
      greeting: replyLibrary.greeting(session.language, patient.name, input.mode)
    };
  }

  runTurn(input: { sessionId: string; utterance: string }): AgentTurnResponse {
    const requestReceivedAt = performance.now();
    const traces: TraceEvent[] = [];
    const toolCalls: ToolCallTrace[] = [];
    const session = this.memory.getSession(input.sessionId);
    if (!session) {
      throw new Error("Session expired or missing");
    }
    const patient = this.memory.getPatient(session.patientId);
    if (!patient) {
      throw new Error("Patient missing");
    }

    const languageStart = performance.now();
    const detectedLanguage = detectLanguage(input.utterance, session.language);
    session.language = detectedLanguage;
    const languageMs = performance.now() - languageStart;
    traces.push(trace("language.detected", detectedLanguage));

    const parseStart = performance.now();
    const parsed = parseUtterance(input.utterance);
    session.currentIntent = parsed.intent;
    const parseMs = performance.now() - parseStart;
    traces.push(trace("intent.parsed", JSON.stringify(parsed)));

    let replyText = replyLibrary.fallback(session.language);
    const toolStart = performance.now();

    if (session.language !== patient.preferredLanguage) {
      const updated = { ...patient, preferredLanguage: session.language };
      this.memory.savePatient(updated);
      toolCalls.push(this.traceTool("updateLanguagePreference", { patientId: patient.id, language: session.language }, { saved: true }, 1));
    }

    const doctorLookup = (doctorId?: string) => this.appointments.listDoctors().find((doctor) => doctor.id === doctorId);

    switch (parsed.intent) {
      case "status": {
        const appointment = this.withTool(toolCalls, "getUpcomingAppointment", { patientId: patient.id }, () =>
          this.appointments.listUpcomingAppointments(patient.id)[0]
        );
        if (appointment) {
          const doctor = doctorLookup(appointment.doctorId)!;
          replyText = replyLibrary.upcoming(session.language, appointment, doctor);
        }
        break;
      }
      case "book": {
        replyText = this.handleBookLikeIntent({
          mode: "book",
          parsed,
          session,
          patientId: patient.id,
          toolCalls
        });
        break;
      }
      case "reschedule": {
        replyText = this.handleBookLikeIntent({
          mode: "reschedule",
          parsed,
          session,
          patientId: patient.id,
          toolCalls
        });
        break;
      }
      case "cancel": {
        const upcoming = this.withTool(toolCalls, "getUpcomingAppointment", { patientId: patient.id }, () =>
          this.appointments.listUpcomingAppointments(patient.id)[0]
        );
        if (upcoming) {
          const doctor = doctorLookup(upcoming.doctorId)!;
          const cancelled = this.withTool(
            toolCalls,
            "cancelAppointment",
            { appointmentId: upcoming.id },
            () => this.appointments.updateAppointment(upcoming.id, { status: "cancelled" })
          );
          if (cancelled) {
            replyText = replyLibrary.cancelled(session.language, doctor);
          }
        }
        break;
      }
      case "confirm": {
        replyText = this.handleConfirm(session, toolCalls);
        break;
      }
      case "reject": {
        replyText = replyLibrary.reject(session.language);
        this.withTool(toolCalls, "recordCampaignOutcome", { sessionId: session.id, outcome: "rejected" }, () => ({ logged: true }));
        session.pendingAction = undefined;
        break;
      }
      default: {
        replyText = replyLibrary.fallback(session.language);
      }
    }

    const toolMs = performance.now() - toolStart;
    const responseStart = performance.now();
    this.memory.saveSession(session);
    const responseMs = performance.now() - responseStart;
    const responseReadyAt = performance.now();
    const latency: TurnLatency = {
      totalServerMs: responseReadyAt - requestReceivedAt,
      languageMs,
      parseMs,
      toolMs,
      responseMs,
      requestReceivedAt,
      responseReadyAt
    };

    appendNdjson("data/latency.ndjson", {
      at: new Date().toISOString(),
      sessionId: session.id,
      intent: parsed.intent,
      language: session.language,
      totalServerMs: Number(latency.totalServerMs.toFixed(2))
    });

    return {
      sessionId: session.id,
      language: session.language,
      replyText,
      traces,
      toolCalls,
      latency,
      state: session
    };
  }

  private handleBookLikeIntent(input: {
    mode: "book" | "reschedule";
    parsed: ParsedRequest;
    session: SessionState;
    patientId: string;
    toolCalls: ToolCallTrace[];
  }): string {
    const { mode, parsed, session, patientId, toolCalls } = input;
    const doctors = this.appointments.listDoctors();
    const fallbackDoctorId = parsed.doctorHint ?? this.memory.getPatient(patientId)?.preferredDoctorId ?? doctors[0]?.id;
    const doctor = doctors.find((item) => item.id === fallbackDoctorId) ?? doctors[0];
    if (!doctor) {
      return "No doctors are configured.";
    }

    const slotMatches = this.withTool(
      toolCalls,
      "searchAvailability",
      { doctorId: doctor.id, isoDate: parsed.isoDate, timeWindow: parsed.timeWindow ?? this.memory.getPatient(patientId)?.preferredTimeWindow },
      () =>
        this.appointments.searchAvailability({
          doctorId: doctor.id,
          isoDate: parsed.isoDate,
          timeWindow: parsed.timeWindow ?? this.memory.getPatient(patientId)?.preferredTimeWindow,
          limit: 3
        })
    );

    if (slotMatches.length === 0) {
      return replyLibrary.fallback(session.language);
    }

    session.lastSuggestedSlots = slotMatches.map((slot) => slot.slotIso);
    session.lastDoctorId = doctor.id;
    session.pendingAction = {
      kind: mode,
      doctorId: doctor.id,
      slotIso: slotMatches[0].slotIso
    };

    return replyLibrary.offered(session.language, doctor, slotMatches.map((slot) => slot.slotIso));
  }

  private handleConfirm(session: SessionState, toolCalls: ToolCallTrace[]): string {
    if (!session.pendingAction?.doctorId || !session.pendingAction.slotIso) {
      return replyLibrary.fallback(session.language);
    }
    const doctors = this.appointments.listDoctors();
    const doctor = doctors.find((item) => item.id === session.pendingAction?.doctorId);
    if (!doctor) {
      return replyLibrary.fallback(session.language);
    }

    if (!this.appointments.isSlotFree(doctor.id, session.pendingAction.slotIso, session.pendingAction.appointmentId)) {
      const alternatives = this.withTool(
        toolCalls,
        "searchAvailability",
        { doctorId: doctor.id },
        () => this.appointments.searchAvailability({ doctorId: doctor.id, limit: 3 })
      );
      return replyLibrary.unavailable(session.language, doctor, alternatives.map((slot) => slot.slotIso));
    }

    if (session.pendingAction.kind === "book") {
      const appointment = this.withTool(
        toolCalls,
        "bookAppointment",
        {
          patientId: session.patientId,
          doctorId: doctor.id,
          startIso: session.pendingAction.slotIso,
          source: session.mode
        },
        () =>
          this.appointments.createAppointment({
            patientId: session.patientId,
            doctorId: doctor.id,
            startIso: session.pendingAction!.slotIso!,
            source: session.mode
          })
      );
      session.pendingAction = undefined;
      return replyLibrary.booked(session.language, appointment, doctor);
    }

    const existing = this.withTool(toolCalls, "getUpcomingAppointment", { patientId: session.patientId }, () =>
      this.appointments.listUpcomingAppointments(session.patientId)[0]
    );
    if (!existing) {
      return replyLibrary.fallback(session.language);
    }

    const appointment = this.withTool(
      toolCalls,
      "rescheduleAppointment",
      { appointmentId: existing.id, doctorId: doctor.id, startIso: session.pendingAction.slotIso },
      () => this.appointments.updateAppointment(existing.id, { doctorId: doctor.id, startIso: session.pendingAction!.slotIso! })
    );
    if (!appointment) {
      return replyLibrary.fallback(session.language);
    }
    session.pendingAction = undefined;
    return replyLibrary.rescheduled(session.language, appointment, doctor);
  }

  private withTool<T>(toolCalls: ToolCallTrace[], name: ToolName, input: Record<string, unknown>, execute: () => T): T {
    const start = performance.now();
    const output = execute();
    const durationMs = performance.now() - start;
    toolCalls.push(this.traceTool(name, input, serializeOutput(output), durationMs));
    return output;
  }

  private traceTool(
    name: ToolName,
    input: Record<string, unknown>,
    output: Record<string, unknown>,
    durationMs: number
  ): ToolCallTrace {
    return {
      name,
      startedAt: new Date().toISOString(),
      durationMs: Number(durationMs.toFixed(2)),
      input,
      output
    };
  }

  private readRecentLatency() {
    return [];
  }
}

function trace(stage: string, detail: string): TraceEvent {
  return {
    at: new Date().toISOString(),
    stage,
    detail
  };
}

function serializeOutput(value: unknown): Record<string, unknown> {
  if (Array.isArray(value)) {
    return { count: value.length, preview: value.slice(0, 3) as unknown[] };
  }
  if (!value) {
    return { ok: false };
  }
  if (typeof value === "object") {
    return value as Record<string, unknown>;
  }
  return { value };
}
