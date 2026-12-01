import { describe, expect, it } from "vitest";
import { buildPrompt, CLINIC_SYSTEM_INSTRUCTION, SYSTEM_INSTRUCTION } from "@/lib/server/prompt";
import { DEFAULT_OPTIONS } from "@/lib/shared/options";
import { checkFidelity } from "@/lib/shared/fidelity";
import { body, makeHandler, readEvents, req } from "../helpers/handler";
import { textChunk } from "../helpers/mock-gemini";

const SRC = "MR MOHAMED ALI HAS NECK PAIN AND BILATERAL BRACHIALGIA MRI CERVICAL 3 LEVEL CERVICAL DISCS FOR ANTERIOR CERVICAL FUSINS USING THREE CAGES";
const OUT =
  "Clinical Presentation\nNeck pain with bilateral brachialgia.\n\nImaging\nMRI of the cervical spine demonstrates pathology at three cervical disc levels.\n\nSurgical Plan\nAnterior cervical fusion at the affected levels using three cages.";
const clinic = { ...DEFAULT_OPTIONS, language: "clinic" as const };

describe("Clinic Rephrase (Gemini, dedicated prompt)", () => {
  it("uses the clinic system instruction; translate mode keeps the normal one", () => {
    const p = buildPrompt(SRC, clinic, "single", "en");
    expect(p.systemInstruction).toBe(CLINIC_SYSTEM_INSTRUCTION);
    expect(p.systemInstruction).toContain("Surgical Plan");
    expect(p.contents).toContain(SRC);
    expect(buildPrompt(SRC, { ...clinic, mode: "translate" }, "single", "en").systemInstruction).toBe(SYSTEM_INSTRUCTION);
  });

  it("goes through the existing Gemini provider and model", async () => {
    const { handler, calls } = makeHandler({ plan: { steps: [{ data: textChunk(OUT, "STOP") }] } });
    const ev = await readEvents(await handler(req(body({ text: SRC, options: clinic }))));
    expect(ev[0]).toMatchObject({ type: "start", model: "gemini-3.5-flash-lite" });
    expect(ev.at(-1)).toMatchObject({ type: "done", finish: "complete" });
    expect(JSON.stringify(calls[0]!.body)).toContain("neurosurgical clinical documentation");
  });

  it("fidelity: '3 level' → 'three … levels' is not flagged; laterality kept", () => {
    expect(checkFidelity(SRC, OUT, { translated: false, shortened: false, preserveTerms: [] })).toEqual([]);
  });
});
