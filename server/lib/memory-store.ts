import { readJsonFile, writeJsonFile } from "./persistence.ts";
import type { PatientProfile, SessionState } from "../types.ts";

const patientPath = `${process.cwd()}\\data\\patients.json`;

export class MemoryStore {
  private sessions = new Map<string, SessionState>();
  private sessionTtlMs = 1000 * 60 * 30;

  listPatients(): PatientProfile[] {
    return readJsonFile<PatientProfile[]>(patientPath, []);
  }

  getPatient(patientId: string): PatientProfile | undefined {
    return this.listPatients().find((patient) => patient.id === patientId);
  }

  savePatient(updatedPatient: PatientProfile): void {
    const patients = this.listPatients().map((patient) =>
      patient.id === updatedPatient.id ? updatedPatient : patient
    );
    writeJsonFile(patientPath, patients);
  }

  createSession(seed: Omit<SessionState, "createdAt" | "updatedAt">): SessionState {
    const now = Date.now();
    const session: SessionState = { ...seed, createdAt: now, updatedAt: now };
    this.sessions.set(session.id, session);
    this.pruneExpiredSessions();
    return session;
  }

  getSession(sessionId: string): SessionState | undefined {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return undefined;
    }
    if (Date.now() - session.updatedAt > this.sessionTtlMs) {
      this.sessions.delete(sessionId);
      return undefined;
    }
    return session;
  }

  saveSession(session: SessionState): void {
    session.updatedAt = Date.now();
    this.sessions.set(session.id, session);
  }

  private pruneExpiredSessions(): void {
    const cutoff = Date.now() - this.sessionTtlMs;
    for (const [sessionId, session] of this.sessions.entries()) {
      if (session.updatedAt < cutoff) {
        this.sessions.delete(sessionId);
      }
    }
  }
}
