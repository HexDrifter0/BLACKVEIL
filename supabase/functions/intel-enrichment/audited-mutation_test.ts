import { runAuditedMutation, type AuditPhase } from "../../../src/lib/audited-mutation.ts";

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

Deno.test("writes the request audit before mutating and then records completion", async () => {
  const events: string[] = [];
  const result = await runAuditedMutation({
    writeAudit: async (phase: AuditPhase) => {
      events.push(phase);
      return { error: null };
    },
    mutate: async () => {
      events.push("mutate");
      return ["ioc-1", "ioc-2"];
    },
  });

  assert(events.join(",") === "requested,mutate,completed", "audit must bracket the mutation");
  assert(result.value.length === 2, "mutation result should be preserved");
  assert(result.completionAudited, "successful completion audit should be reported");
});

Deno.test("fails closed when the request audit cannot be persisted", async () => {
  let mutated = false;
  let rejected = false;

  try {
    await runAuditedMutation({
      writeAudit: async () => ({ error: new Error("database unavailable") }),
      mutate: async () => {
        mutated = true;
        return true;
      },
    });
  } catch (error) {
    rejected = error instanceof Error && error.message === "audit_start_failed";
  }

  assert(rejected, "request-audit failure should return a stable error");
  assert(!mutated, "cloud mutation must not run without a request audit");
});

Deno.test("records a failure event without replacing the original mutation error", async () => {
  const events: string[] = [];
  const original = new Error("insert_failed");
  let receivedOriginal = false;

  try {
    await runAuditedMutation({
      writeAudit: async (phase: AuditPhase) => {
        events.push(phase);
        return { error: phase === "failed" ? new Error("audit unavailable") : null };
      },
      mutate: async () => {
        events.push("mutate");
        throw original;
      },
    });
  } catch (error) {
    receivedOriginal = error === original;
  }

  assert(events.join(",") === "requested,mutate,failed", "failed mutations should receive a failure audit attempt");
  assert(receivedOriginal, "failure-audit errors must not mask the original mutation error");
});

Deno.test("preserves successful data when only the completion audit fails", async () => {
  const events: string[] = [];
  const result = await runAuditedMutation({
    writeAudit: async (phase: AuditPhase) => {
      events.push(phase);
      return { error: phase === "completed" ? new Error("database unavailable") : null };
    },
    mutate: async () => "saved",
  });

  assert(result.value === "saved", "successful mutation result must be preserved");
  assert(!result.completionAudited, "completion audit failure must be visible to the caller");
  assert(events.join(",") === "requested,completed", "request event should remain the durable start marker");
});
