import assert from "node:assert/strict";
import { VoiceAgentOrchestrator } from "../server/lib/orchestrator.ts";

function run(name: string, fn: () => void) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
}

run("starts a session and replies with greeting", () => {
  const orchestrator = new VoiceAgentOrchestrator();
  const result = orchestrator.startSession({ patientId: "patient-ananya", mode: "inbound" });
  assert.equal(result.session.patientId, "patient-ananya");
  assert.match(result.greeting, /Ananya|Hello/);
});

run("returns visible tool traces for a booking turn", () => {
  const orchestrator = new VoiceAgentOrchestrator();
  const session = orchestrator.startSession({ patientId: "patient-ananya", mode: "inbound" }).session;
  const turn = orchestrator.runTurn({
    sessionId: session.id,
    utterance: "book Dr Iyer tomorrow morning"
  });
  assert.equal(turn.state.pendingAction?.kind, "book");
  assert.ok(turn.toolCalls.some((tool) => tool.name === "searchAvailability"));
  assert.ok(turn.traces.some((trace) => trace.stage === "intent.parsed"));
});
