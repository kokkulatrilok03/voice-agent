import { randomUUID } from "node:crypto";
import { readJsonFile, writeJsonFile } from "./persistence.ts";
import { demoNowMs, nowIso } from "./time.ts";
import type { Appointment, DoctorProfile } from "../types.ts";

const doctorPath = `${process.cwd()}\\data\\doctors.json`;
const appointmentPath = `${process.cwd()}\\data\\appointments.json`;

export class AppointmentStore {
  listDoctors(): DoctorProfile[] {
    return readJsonFile<DoctorProfile[]>(doctorPath, []);
  }

  listAppointments(): Appointment[] {
    return readJsonFile<Appointment[]>(appointmentPath, []);
  }

  listUpcomingAppointments(patientId: string): Appointment[] {
    return this.listAppointments()
      .filter((appt) => appt.patientId === patientId && appt.status === "booked" && new Date(appt.startIso).getTime() > demoNowMs())
      .sort((left, right) => left.startIso.localeCompare(right.startIso));
  }

  findAppointment(appointmentId: string): Appointment | undefined {
    return this.listAppointments().find((appt) => appt.id === appointmentId);
  }

  isSlotFree(doctorId: string, startIso: string, excludeAppointmentId?: string): boolean {
    return !this.listAppointments().some(
      (appt) =>
        appt.status === "booked" &&
        appt.doctorId === doctorId &&
        appt.startIso === startIso &&
        appt.id !== excludeAppointmentId
    );
  }

  searchAvailability(input: {
    doctorId?: string;
    isoDate?: string;
    timeWindow?: "morning" | "afternoon" | "evening";
    limit?: number;
  }): { doctor: DoctorProfile; slotIso: string }[] {
    const { doctorId, isoDate, timeWindow, limit = 3 } = input;
    const doctors = this.listDoctors().filter((doctor) => (doctorId ? doctor.id === doctorId : true));
    const matches: { doctor: DoctorProfile; slotIso: string }[] = [];

    for (const doctor of doctors) {
      for (const slotIso of doctor.slots) {
        if (new Date(slotIso).getTime() < demoNowMs()) {
          continue;
        }
        if (isoDate && !slotIso.startsWith(isoDate)) {
          continue;
        }
        if (timeWindow && !matchesWindow(slotIso, timeWindow)) {
          continue;
        }
        if (!this.isSlotFree(doctor.id, slotIso)) {
          continue;
        }
        matches.push({ doctor, slotIso });
      }
    }

    matches.sort((left, right) => left.slotIso.localeCompare(right.slotIso));
    return matches.slice(0, limit);
  }

  createAppointment(input: {
    patientId: string;
    doctorId: string;
    startIso: string;
    source: "inbound" | "outbound";
  }): Appointment {
    const appointments = this.listAppointments();
    const appointment: Appointment = {
      id: randomUUID(),
      patientId: input.patientId,
      doctorId: input.doctorId,
      startIso: input.startIso,
      status: "booked",
      createdAtIso: nowIso(),
      updatedAtIso: nowIso(),
      source: input.source
    };
    appointments.push(appointment);
    writeJsonFile(appointmentPath, appointments);
    return appointment;
  }

  updateAppointment(appointmentId: string, patch: Partial<Appointment>): Appointment | undefined {
    const appointments = this.listAppointments();
    const index = appointments.findIndex((appt) => appt.id === appointmentId);
    if (index === -1) {
      return undefined;
    }
    appointments[index] = {
      ...appointments[index],
      ...patch,
      updatedAtIso: nowIso()
    };
    writeJsonFile(appointmentPath, appointments);
    return appointments[index];
  }
}

function matchesWindow(iso: string, window: "morning" | "afternoon" | "evening"): boolean {
  const hour = new Date(iso).getHours();
  if (window === "morning") {
    return hour >= 8 && hour < 12;
  }
  if (window === "afternoon") {
    return hour >= 12 && hour < 17;
  }
  return hour >= 17 && hour < 21;
}
