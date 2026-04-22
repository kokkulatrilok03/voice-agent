import { timeLabel } from "./time.ts";
import type { Appointment, DoctorProfile, LanguageCode } from "../types.ts";

function doctorLine(doctor: DoctorProfile): string {
  return `${doctor.name}, ${doctor.specialty}`;
}

export const replyLibrary = {
  greeting(language: LanguageCode, patientName: string, mode: "inbound" | "outbound"): string {
    if (language === "hi-IN") {
      return mode === "outbound"
        ? `नमस्ते ${patientName}, मैं आपकी क्लिनिक असिस्टेंट बोल रही हूँ। मैं आपकी अपॉइंटमेंट रिमाइंडर और बदलाव में मदद कर सकती हूँ।`
        : `नमस्ते ${patientName}, मैं आपकी क्लिनिक वॉइस असिस्टेंट हूँ। आप बुकिंग, रीशेड्यूल या कैंसल कर सकते हैं।`;
    }
    if (language === "ta-IN") {
      return mode === "outbound"
        ? `வணக்கம் ${patientName}, நான் கிளினிக் குரல் உதவியாளர். நினைவூட்டல் அல்லது நேர மாற்றத்தில் உதவ முடியும்.`
        : `வணக்கம் ${patientName}, நான் கிளினிக் குரல் உதவியாளர். பதிவு, மாற்றம், ரத்து எல்லாவற்றிலும் உதவ முடியும்.`;
    }
    return mode === "outbound"
      ? `Hello ${patientName}, this is the clinic voice assistant calling about your appointment reminder or follow-up.`
      : `Hello ${patientName}, I can help you book, reschedule, or cancel a clinical appointment.`;
  },
  upcoming(language: LanguageCode, appointment: Appointment, doctor: DoctorProfile): string {
    if (language === "hi-IN") {
      return `आपकी अगली बुकिंग ${timeLabel(appointment.startIso)} पर ${doctorLine(doctor)} के साथ है। क्या आप इसे बदलना चाहते हैं?`;
    }
    if (language === "ta-IN") {
      return `உங்கள் அடுத்த நேரம் ${timeLabel(appointment.startIso)} அன்று ${doctorLine(doctor)} உடன் உள்ளது. இதை மாற்ற வேண்டுமா?`;
    }
    return `Your next appointment is ${timeLabel(appointment.startIso)} with ${doctorLine(doctor)}. Do you want to change it?`;
  },
  offered(language: LanguageCode, doctor: DoctorProfile, slots: string[]): string {
    const slotText = slots.map((slot, index) => `${index + 1}. ${timeLabel(slot)}`).join(" ");
    if (language === "hi-IN") {
      return `${doctor.name} के लिए ये स्लॉट उपलब्ध हैं: ${slotText}. किसी एक को कन्फर्म करें।`;
    }
    if (language === "ta-IN") {
      return `${doctor.name} க்கு இவை கிடைக்கின்ற நேரங்கள்: ${slotText}. ஒன்றை உறுதிப்படுத்துங்கள்.`;
    }
    return `These slots are available with ${doctor.name}: ${slotText}. Confirm the one you want.`;
  },
  booked(language: LanguageCode, appointment: Appointment, doctor: DoctorProfile): string {
    if (language === "hi-IN") {
      return `बुकिंग कन्फर्म हो गई है। ${doctor.name} के साथ ${timeLabel(appointment.startIso)} पर आपकी अपॉइंटमेंट तय है।`;
    }
    if (language === "ta-IN") {
      return `பதிவு உறுதியாகிவிட்டது. ${doctor.name} உடன் ${timeLabel(appointment.startIso)} அன்று உங்கள் நேரம் பதிவு செய்யப்பட்டது.`;
    }
    return `Booked successfully. You are scheduled with ${doctor.name} on ${timeLabel(appointment.startIso)}.`;
  },
  rescheduled(language: LanguageCode, appointment: Appointment, doctor: DoctorProfile): string {
    if (language === "hi-IN") {
      return `आपकी अपॉइंटमेंट बदल दी गई है। नया समय ${timeLabel(appointment.startIso)} है, डॉक्टर ${doctor.name} के साथ।`;
    }
    if (language === "ta-IN") {
      return `உங்கள் நேரம் மாற்றப்பட்டது. புதிய நேரம் ${timeLabel(appointment.startIso)}, மருத்துவர் ${doctor.name} உடன்.`;
    }
    return `Your appointment has been rescheduled to ${timeLabel(appointment.startIso)} with ${doctor.name}.`;
  },
  cancelled(language: LanguageCode, doctor: DoctorProfile): string {
    if (language === "hi-IN") {
      return `${doctor.name} के साथ आपकी अपॉइंटमेंट रद्द कर दी गई है। अगर चाहें तो मैं नया स्लॉट ढूँढ सकती हूँ।`;
    }
    if (language === "ta-IN") {
      return `${doctor.name} உடன் இருந்த உங்கள் நேரம் ரத்து செய்யப்பட்டது. வேண்டுமெனில் புதிய நேரம் தேடிக் கொடுக்கலாம்.`;
    }
    return `Your appointment with ${doctor.name} has been cancelled. I can also help find a new slot if needed.`;
  },
  unavailable(language: LanguageCode, doctor: DoctorProfile, slots: string[]): string {
    const options = slots.map((slot) => timeLabel(slot)).join(", ");
    if (language === "hi-IN") {
      return `वह स्लॉट उपलब्ध नहीं है। ${doctor.name} के लिए ये विकल्प हैं: ${options}.`;
    }
    if (language === "ta-IN") {
      return `அந்த நேரம் கிடைக்கவில்லை. ${doctor.name} க்கு இவை மாற்று நேரங்கள்: ${options}.`;
    }
    return `That slot is not available. Alternatives for ${doctor.name} are ${options}.`;
  },
  reject(language: LanguageCode): string {
    if (language === "hi-IN") {
      return "ठीक है, मैंने इसे नोट कर लिया है। अगर आप चाहें तो बाद में फिर से कॉल कर सकती हूँ।";
    }
    if (language === "ta-IN") {
      return "சரி, அதை பதிவு செய்துவிட்டேன். பிறகு வேண்டுமென்றால் மீண்டும் உதவலாம்.";
    }
    return "Understood. I have logged that response, and we can revisit it later if needed.";
  },
  fallback(language: LanguageCode): string {
    if (language === "hi-IN") {
      return "मैंने पूरी तरह नहीं समझा। कृपया डॉक्टर, तारीख, या बुकिंग, रीशेड्यूल, कैंसल जैसा इरादा साफ बताइए।";
    }
    if (language === "ta-IN") {
      return "நான் முழுவதும் புரிந்துகொள்ளவில்லை. மருத்துவர், தேதி, அல்லது பதிவு, மாற்றம், ரத்து என்பதைக் தெளிவாக சொல்லுங்கள்.";
    }
    return "I did not fully catch that. Please mention the doctor, date, or whether you want to book, reschedule, or cancel.";
  }
};
