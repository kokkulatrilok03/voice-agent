const patientSelect = document.querySelector("#patientSelect");
const modeSelect = document.querySelector("#modeSelect");
const startSessionButton = document.querySelector("#startSessionButton");
const listenButton = document.querySelector("#listenButton");
const stopButton = document.querySelector("#stopButton");
const conversationLog = document.querySelector("#conversationLog");
const traceLog = document.querySelector("#traceLog");
const toolLog = document.querySelector("#toolLog");
const languageChip = document.querySelector("#languageChip");
const latencyChip = document.querySelector("#latencyChip");
const statusBanner = document.querySelector("#statusBanner");

let sessionId = null;
let currentLanguage = "en-IN";
let lastSpeechEndedAt = 0;
let bootstrap = { patients: [] };

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const recognition = SpeechRecognition ? new SpeechRecognition() : null;

init();

async function init() {
  bootstrap = await fetchJson("/api/bootstrap");
  bootstrap.patients.forEach((patient) => {
    const option = document.createElement("option");
    option.value = patient.id;
    option.textContent = `${patient.name} (${patient.preferredLanguage})`;
    patientSelect.append(option);
  });
  if (!recognition) {
    statusBanner.textContent = "Speech recognition is not supported in this browser. Text-free voice demo needs Chrome/Edge.";
    listenButton.disabled = true;
    return;
  }

  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.addEventListener("speechend", () => {
    lastSpeechEndedAt = performance.now();
    recognition.stop();
  });

  recognition.addEventListener("result", async (event) => {
    const transcript = event.results[0][0].transcript;
    addMessage("patient", transcript);
    await sendTurn(transcript);
  });

  recognition.addEventListener("error", (event) => {
    statusBanner.textContent = `Recognition error: ${event.error}`;
  });
}

startSessionButton.addEventListener("click", async () => {
  const payload = await fetchJson("/api/session/start", {
    method: "POST",
    body: JSON.stringify({
      patientId: patientSelect.value,
      mode: modeSelect.value
    })
  });

  sessionId = payload.session.id;
  currentLanguage = payload.session.language;
  languageChip.textContent = currentLanguage;
  statusBanner.textContent = `Session started for ${patientSelect.selectedOptions[0].textContent}`;
  addMessage("agent", payload.greeting);
  speak(payload.greeting, currentLanguage);
});

listenButton.addEventListener("click", () => {
  if (!sessionId || !recognition) {
    statusBanner.textContent = "Start a session first.";
    return;
  }
  recognition.lang = currentLanguage;
  statusBanner.textContent = `Listening in ${currentLanguage}...`;
  recognition.start();
});

stopButton.addEventListener("click", () => {
  recognition?.stop();
  speechSynthesis.cancel();
  statusBanner.textContent = "Listening stopped.";
});

async function sendTurn(utterance) {
  if (!sessionId) {
    return;
  }
  const response = await fetchJson("/api/agent/turn", {
    method: "POST",
    body: JSON.stringify({ sessionId, utterance })
  });

  currentLanguage = response.language;
  languageChip.textContent = currentLanguage;
  addMessage("agent", response.replyText);
  renderTrace(response.traces);
  renderTools(response.toolCalls);
  speak(response.replyText, currentLanguage, () => {
    const endToFirstAudioMs = performance.now() - lastSpeechEndedAt;
    latencyChip.textContent = `${Math.round(endToFirstAudioMs)} ms first audio`;
    latencyChip.dataset.fast = String(endToFirstAudioMs <= 450);
  });
}

function speak(text, language, onStart) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language;
  utterance.rate = 1.05;
  utterance.onstart = () => {
    statusBanner.textContent = `Agent speaking in ${language}`;
    onStart?.();
  };
  utterance.onend = () => {
    statusBanner.textContent = "Agent response completed.";
  };
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

function addMessage(role, text) {
  const row = document.createElement("article");
  row.className = `message ${role}`;
  row.innerHTML = `<span>${role === "agent" ? "Agent" : "Patient"}</span><p>${text}</p>`;
  conversationLog.prepend(row);
}

function renderTrace(traces) {
  traceLog.innerHTML = traces
    .map((trace) => `<article class="trace-item"><strong>${trace.stage}</strong><p>${trace.detail}</p></article>`)
    .join("");
}

function renderTools(toolCalls) {
  toolLog.innerHTML = toolCalls
    .map(
      (tool) => `
        <article class="trace-item">
          <strong>${tool.name} · ${tool.durationMs} ms</strong>
          <p>Input: ${JSON.stringify(tool.input)}</p>
          <p>Output: ${JSON.stringify(tool.output)}</p>
        </article>
      `
    )
    .join("");
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    headers: { "content-type": "application/json" },
    ...options
  });
  if (!response.ok) {
    throw new Error(await response.text());
  }
  return response.json();
}
