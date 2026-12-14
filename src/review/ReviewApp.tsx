import { useEffect, useState } from "react";
import { ProgressBanner } from "../utils/ProgressBanner";
import { useBusy } from "../utils/useBusy";
import type { ManualDraft, ManualSection, ManualStep, RecordingSession, Step } from "../models/types";
import { applyScreenshotEditsToDataUrl } from "../services/redactionService";
import { runtimeSendMessage } from "../utils/browserUtils";
import { RedactionCanvas } from "./components/RedactionCanvas";

type SessionResponse = { ok: boolean; session?: RecordingSession | null; error?: string };
type StepDraft = Pick<Step, "title" | "instruction" | "notes">;

export const ReviewApp = (): JSX.Element => {
  const currentYear = new Date().getFullYear();
  const [session, setSession] = useState<RecordingSession | null>(null);
  const [drafts, setDrafts] = useState<Record<string, StepDraft>>({});
  const [manualDraft, setManualDraft] = useState<ManualDraft | null>(null);
  const [error, setError] = useState("");
  const { busyLabel, isBusy, run } = useBusy();
  const [regenerateNotice, setRegenerateNotice] = useState("");

  const refresh = async (): Promise<void> => {
    const response = await runtimeSendMessage<{ ok: boolean; session: RecordingSession | null }>({
      type: "GET_CURRENT_SESSION"
    });
    setSession(response.session);
  };

  useEffect(() => {
    refresh().catch((err: Error) => setError(err.message));
  }, []);

  // Stopping a recording generates the draft in the background; pick it up when it lands.
  useEffect(() => {
    if (manualDraft) {
      return undefined;
    }
    const onStorageChange = (_changes: Record<string, unknown>, area: string): void => {
      if (area === "local") {
        refresh().catch(() => undefined);
      }
    };
    chrome.storage.onChanged.addListener(onStorageChange);
    return () => chrome.storage.onChanged.removeListener(onStorageChange);
  }, [manualDraft]);

  useEffect(() => {
    if (!session) {
      setDrafts({});
      setManualDraft(null);
      return;
    }
    setDrafts((previous) => {
      const next = { ...previous };
      for (const step of session.steps) {
        next[step.id] = {
          title: step.title,
          instruction: step.instruction,
          notes: step.notes
        };
      }
      return next;
    });
    setManualDraft(session.manualDraft ?? null);
  }, [session]);

  const setDraftField = (stepId: string, field: keyof StepDraft, value: string): void => {
    setDrafts((previous) => {
      const existing = previous[stepId] ?? { title: "", instruction: "", notes: "" };
      return {
        ...previous,
        [stepId]: {
          ...existing,
          [field]: value
        }
      };
    });
  };

  const getDraft = (step: Step): StepDraft =>
    drafts[step.id] ?? {
      title: step.title,
      instruction: step.instruction,
      notes: step.notes
    };

  const updateStep = async (stepId: string, patch: Partial<Step>): Promise<void> => {
    if (!session) {
      return;
    }
    const payload: {
      sessionId: string;
      stepId: string;
      title?: string;
      instruction?: string;
      notes?: string;
      screenshotDataUrl?: string;
      originalScreenshotDataUrl?: string;
      redactionRegions?: Step["redactionRegions"];
      annotations?: Step["annotations"];
    } = {
      sessionId: session.id,
      stepId
    };
    if (patch.title !== undefined) {
      payload.title = patch.title;
    }
    if (patch.instruction !== undefined) {
      payload.instruction = patch.instruction;
    }
    if (patch.notes !== undefined) {
      payload.notes = patch.notes;
    }
    if (patch.redactionRegions !== undefined) {
      payload.redactionRegions = patch.redactionRegions;
    }
    if (patch.annotations !== undefined) {
      payload.annotations = patch.annotations;
    }
    if (patch.screenshotDataUrl !== undefined) {
      payload.screenshotDataUrl = patch.screenshotDataUrl;
    }
    if (patch.originalScreenshotDataUrl !== undefined) {
      payload.originalScreenshotDataUrl = patch.originalScreenshotDataUrl;
    }

    const response = await runtimeSendMessage<SessionResponse>({
      type: "UPDATE_STEP",
      payload
    });
    if (!response.ok) {
      setError(response.error ?? "Failed to update step.");
      return;
    }
    setSession(response.session ?? null);
  };

  const saveScreenshotEdits = async (
    step: Step,
    regions: Step["redactionRegions"],
    annotations: Step["annotations"]
  ): Promise<void> => {
    if (!step.screenshotDataUrl) {
      return;
    }
    const sourceDataUrl = step.originalScreenshotDataUrl ?? step.screenshotDataUrl;
    const editedDataUrl = await applyScreenshotEditsToDataUrl(sourceDataUrl, regions, annotations);
    await updateStep(step.id, {
      redactionRegions: regions,
      annotations,
      screenshotDataUrl: editedDataUrl,
      originalScreenshotDataUrl: sourceDataUrl
    });
  };

  const deleteStep = async (stepId: string): Promise<void> => {
    if (!session) {
      return;
    }
    if (!window.confirm("Remove this step from the manual?")) {
      return;
    }
    const response = await runtimeSendMessage<SessionResponse>({
      type: "DELETE_STEP",
      payload: {
        sessionId: session.id,
        stepId
      }
    });
    if (!response.ok) {
      setError(response.error ?? "Failed to delete step.");
      return;
    }
    setSession(response.session ?? null);
  };

  const exportFormat = async (
    type: "EXPORT_MARKDOWN" | "EXPORT_HTML" | "EXPORT_DOCX" | "EXPORT_PDF"
  ): Promise<void> => {
    if (!session) {
      return;
    }
    const response = await run("Exporting the manual", () =>
      runtimeSendMessage<SessionResponse>({
        type,
        payload: { sessionId: session.id }
      })
    );
    if (!response.ok) {
      setError(response.error ?? "Export failed.");
      return;
    }
    setSession(response.session ?? null);
  };

  const generateManual = async (): Promise<void> => {
    if (!session) {
      return;
    }
    setRegenerateNotice("");
    const response = await run("Generating the manual draft", () =>
      runtimeSendMessage<SessionResponse>({
        type: "GENERATE_MANUAL_DRAFT",
        payload: { sessionId: session.id }
      })
    );
    if (!response.ok) {
      setError(response.error ?? "Failed to generate manual draft.");
      return;
    }
    setSession(response.session ?? null);
  };

  const saveManualDraft = async (nextDraft: ManualDraft): Promise<void> => {
    if (!session) {
      return;
    }
    const response = await runtimeSendMessage<SessionResponse>({
      type: "UPDATE_MANUAL_DRAFT",
      payload: { sessionId: session.id, manualDraft: nextDraft }
    });
    if (!response.ok) {
      setError(response.error ?? "Failed to save manual draft.");
      return;
    }
    setSession(response.session ?? null);
  };

  const updateManualSectionField = async (
    sectionId: string,
    field: keyof Pick<ManualSection, "title" | "summary" | "purpose" | "why" | "validation">,
    value: string
  ): Promise<void> => {
    if (!manualDraft) {
      return;
    }
    const nextDraft: ManualDraft = {
      ...manualDraft,
      sections: manualDraft.sections.map((section) =>
        section.id === sectionId ? { ...section, [field]: value } : section
      )
    };
    setManualDraft(nextDraft);
    await saveManualDraft(nextDraft);
  };

  const updateManualStepField = async (
    sectionId: string,
    stepId: string,
    field: keyof Pick<ManualStep, "title" | "purpose" | "instruction" | "expectedOutcome" | "whyItMatters" | "notes">,
    value: string
  ): Promise<void> => {
    if (!manualDraft) {
      return;
    }
    const nextDraft: ManualDraft = {
      ...manualDraft,
      sections: manualDraft.sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              steps: section.steps.map((step) =>
                step.id === stepId ? { ...step, [field]: value } : step
              )
            }
          : section
      )
    };
    setManualDraft(nextDraft);
    await saveManualDraft(nextDraft);
  };

  const regenerateSection = async (sectionId: string): Promise<void> => {
    if (!session) {
      return;
    }
    setRegenerateNotice("");
    const previousSection = manualDraft?.sections.find((section) => section.id === sectionId);
    const previousSnapshot = previousSection ? JSON.stringify(previousSection) : "";
    const response = await run("Regenerating the section", () =>
      runtimeSendMessage<SessionResponse>({
        type: "REGENERATE_MANUAL_SECTION",
        payload: { sessionId: session.id, sectionId }
      })
    );
    if (!response.ok) {
      setError(response.error ?? "Failed to regenerate section.");
      return;
    }
    const nextSession = response.session ?? null;
    const nextSection = nextSession?.manualDraft?.sections.find((section) => section.id === sectionId);
    const nextSnapshot = nextSection ? JSON.stringify(nextSection) : "";
    if (nextSnapshot && nextSnapshot !== previousSnapshot) {
      setRegenerateNotice("Section regenerated successfully with updated AI content.");
    } else if (nextSnapshot) {
      setRegenerateNotice("Regenerate completed, but AI returned similar content for this section.");
    } else {
      setRegenerateNotice("Regenerate completed, but no section output was returned.");
    }
    setSession(nextSession);
  };

  if (!session) {
    return (
      <div className="container">
        <h2>Review Steps</h2>
        <div className="card">{error || "No active session. Start recording from the popup."}</div>
      </div>
    );
  }

  return (
    <div className="container review-page" style={{ maxWidth: 980 }}>
      <div className="card">
        <h2>Review - {session.title}</h2>
        <p className="muted">
          Edit manual sections, validate why/purpose quality, redact screenshots, and export.
        </p>
        <div className="row" style={{ marginTop: 8 }}>
          <span className="pill">{session.steps.length} Step(s)</span>
          <span className="pill">{session.systemType}</span>
          <span className="pill">{session.environmentName || "No environment"}</span>
          <span className="pill">Updated {new Date(session.updatedAt).toLocaleDateString()}</span>
        </div>
      </div>
      <div className="progress-sticky">
        <ProgressBanner label={busyLabel} />
      </div>
      <div className="card">
        <div className="row">
          <button onClick={generateManual} disabled={session.steps.length === 0 || isBusy}>
            Generate Manual Draft
          </button>
          <button onClick={() => exportFormat("EXPORT_MARKDOWN")} disabled={session.steps.length === 0 || isBusy}>
            Export Markdown
          </button>
          <button onClick={() => exportFormat("EXPORT_HTML")} disabled={session.steps.length === 0 || isBusy}>
            Export HTML
          </button>
          <button onClick={() => exportFormat("EXPORT_DOCX")} disabled={session.steps.length === 0 || isBusy}>
            Export Word
          </button>
          <button onClick={() => exportFormat("EXPORT_PDF")} disabled={session.steps.length === 0 || isBusy}>
            Export PDF
          </button>
        </div>
      </div>
      {manualDraft ? (
        <div className="card">
          <h3>Manual draft</h3>
          <p className="muted">
            Mode: {manualDraft.verbosityMode.replaceAll("_", " ")} · Generator: {manualDraft.generatedWith}
          </p>
          {regenerateNotice ? <div className="card">{regenerateNotice}</div> : null}
          {manualDraft.qualityIssues.length > 0 ? (
            <div className="card danger">
              {manualDraft.qualityIssues.map((issue) => (
                <div key={issue}>{issue}</div>
              ))}
            </div>
          ) : (
            <div className="muted">No quality issues detected.</div>
          )}
          {manualDraft.removedSteps && manualDraft.removedSteps.length > 0 ? (
            <details className="card">
              <summary>
                {manualDraft.removedSteps.length} unnecessary step(s) removed from this manual
              </summary>
              <ul>
                {manualDraft.removedSteps.map((removed) => (
                  <li key={removed.id}>
                    {removed.label} — {removed.reason} ({removed.removedBy === "ai" ? "AI" : "rule"})
                  </li>
                ))}
              </ul>
              <div className="muted">
                To keep every recorded step, turn off "Remove unnecessary steps" in Options and regenerate.
              </div>
            </details>
          ) : null}
          {manualDraft.docsReferences && manualDraft.docsReferences.length > 0 ? (
            <details className="card">
              <summary>
                {manualDraft.docsReferences.length} Microsoft Learn page(s) used to improve this manual
              </summary>
              <ul>
                {manualDraft.docsReferences.map((reference) => (
                  <li key={reference.url}>
                    <a href={reference.url} target="_blank" rel="noreferrer noopener">
                      {reference.title}
                    </a>
                  </li>
                ))}
              </ul>
              <div className="muted">
                Excerpts from these pages were given to the AI for wording accuracy. Please check the manual against them.
              </div>
            </details>
          ) : null}
          {manualDraft.sections.map((section) => (
            <div className="card" key={section.id}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <h4 style={{ margin: 0 }}>{section.title}</h4>
                <button onClick={() => regenerateSection(section.id)} disabled={isBusy}>Regenerate Section</button>
              </div>
              <label style={{ marginTop: 8, display: "block" }}>Title</label>
              <input
                value={section.title}
                onChange={(e) => {
                  const value = e.target.value;
                  setManualDraft((previous) =>
                    previous
                      ? {
                          ...previous,
                          sections: previous.sections.map((item) =>
                            item.id === section.id ? { ...item, title: value } : item
                          )
                        }
                      : previous
                  );
                }}
                onBlur={(e) => updateManualSectionField(section.id, "title", e.target.value)}
              />
              <label style={{ marginTop: 8, display: "block" }}>Purpose</label>
              <textarea
                value={section.purpose}
                onChange={(e) => {
                  const value = e.target.value;
                  setManualDraft((previous) =>
                    previous
                      ? {
                          ...previous,
                          sections: previous.sections.map((item) =>
                            item.id === section.id ? { ...item, purpose: value } : item
                          )
                        }
                      : previous
                  );
                }}
                onBlur={(e) => updateManualSectionField(section.id, "purpose", e.target.value)}
                rows={2}
              />
              <label style={{ marginTop: 8, display: "block" }}>Why</label>
              <textarea
                value={section.why}
                onChange={(e) => {
                  const value = e.target.value;
                  setManualDraft((previous) =>
                    previous
                      ? {
                          ...previous,
                          sections: previous.sections.map((item) =>
                            item.id === section.id ? { ...item, why: value } : item
                          )
                        }
                      : previous
                  );
                }}
                onBlur={(e) => updateManualSectionField(section.id, "why", e.target.value)}
                rows={2}
              />
              <label style={{ marginTop: 8, display: "block" }}>Validation</label>
              <textarea
                value={section.validation}
                onChange={(e) => {
                  const value = e.target.value;
                  setManualDraft((previous) =>
                    previous
                      ? {
                          ...previous,
                          sections: previous.sections.map((item) =>
                            item.id === section.id ? { ...item, validation: value } : item
                          )
                        }
                      : previous
                  );
                }}
                onBlur={(e) => updateManualSectionField(section.id, "validation", e.target.value)}
                rows={2}
              />
              {section.steps.map((step) => (
                <div key={step.id} style={{ border: "1px solid #d0d7de", borderRadius: 8, padding: 10, marginTop: 10 }}>
                  <strong>
                    Step {step.stepNumber} - {step.title}
                  </strong>
                  <label style={{ marginTop: 8, display: "block" }}>Instruction</label>
                  <textarea
                    value={step.instruction}
                    onChange={(e) => {
                      const value = e.target.value;
                      setManualDraft((previous) =>
                        previous
                          ? {
                              ...previous,
                              sections: previous.sections.map((item) =>
                                item.id === section.id
                                  ? {
                                      ...item,
                                      steps: item.steps.map((candidate) =>
                                        candidate.id === step.id
                                          ? { ...candidate, instruction: value }
                                          : candidate
                                      )
                                    }
                                  : item
                              )
                            }
                          : previous
                      );
                    }}
                    onBlur={(e) =>
                      updateManualStepField(section.id, step.id, "instruction", e.target.value)
                    }
                    rows={3}
                  />
                  <label style={{ marginTop: 8, display: "block" }}>Why it matters</label>
                  <textarea
                    value={step.whyItMatters}
                    onChange={(e) => {
                      const value = e.target.value;
                      setManualDraft((previous) =>
                        previous
                          ? {
                              ...previous,
                              sections: previous.sections.map((item) =>
                                item.id === section.id
                                  ? {
                                      ...item,
                                      steps: item.steps.map((candidate) =>
                                        candidate.id === step.id
                                          ? { ...candidate, whyItMatters: value }
                                          : candidate
                                      )
                                    }
                                  : item
                              )
                            }
                          : previous
                      );
                    }}
                    onBlur={(e) =>
                      updateManualStepField(section.id, step.id, "whyItMatters", e.target.value)
                    }
                    rows={2}
                  />
                  <label style={{ marginTop: 8, display: "block" }}>Notes</label>
                  <textarea
                    value={step.notes}
                    onChange={(e) => {
                      const value = e.target.value;
                      setManualDraft((previous) =>
                        previous
                          ? {
                              ...previous,
                              sections: previous.sections.map((item) =>
                                item.id === section.id
                                  ? {
                                      ...item,
                                      steps: item.steps.map((candidate) =>
                                        candidate.id === step.id ? { ...candidate, notes: value } : candidate
                                      )
                                    }
                                  : item
                              )
                            }
                          : previous
                      );
                    }}
                    onBlur={(e) => updateManualStepField(section.id, step.id, "notes", e.target.value)}
                    rows={2}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : null}
      {error ? <div className="card danger">{error}</div> : null}
      {session.steps.map((step) => {
        const draft = getDraft(step);
        return (
          <div className="card" key={step.id}>
            <h3>
              Step {step.stepNumber} - {step.title}
            </h3>
            <div className="row">
              <div style={{ flex: 1, minWidth: 320 }}>
                <label>Title</label>
                <input
                  value={draft.title}
                  onChange={(e) => setDraftField(step.id, "title", e.target.value)}
                  onBlur={() => updateStep(step.id, { title: draft.title })}
                />
                <label style={{ marginTop: 8, display: "block" }}>Instruction</label>
                <textarea
                  value={draft.instruction}
                  onChange={(e) => setDraftField(step.id, "instruction", e.target.value)}
                  onBlur={() => updateStep(step.id, { instruction: draft.instruction })}
                  rows={4}
                />
                <label style={{ marginTop: 8, display: "block" }}>Notes</label>
                <textarea
                  value={draft.notes}
                  onChange={(e) => setDraftField(step.id, "notes", e.target.value)}
                  onBlur={() => updateStep(step.id, { notes: draft.notes })}
                  rows={3}
                />
                {step.warnings.length > 0 ? (
                  <div className="card danger">
                    {step.warnings.map((warning) => (
                      <div key={warning}>{warning}</div>
                    ))}
                  </div>
                ) : null}
                <div style={{ marginTop: 8 }}>
                  <button className="danger" onClick={() => deleteStep(step.id)}>
                    Remove Step
                  </button>
                </div>
              </div>
              <div style={{ flex: 1, minWidth: 320 }}>
                {step.screenshotDataUrl ? (
                  <RedactionCanvas
                    dataUrl={step.originalScreenshotDataUrl ?? step.screenshotDataUrl}
                    regions={step.redactionRegions}
                    annotations={step.annotations ?? []}
                    onChange={(regions, annotations) => {
                      saveScreenshotEdits(step, regions, annotations).catch((err: Error) =>
                        setError(err.message)
                      );
                    }}
                  />
                ) : (
                  <div className="muted">No screenshot for this step.</div>
                )}
              </div>
            </div>
          </div>
        );
      })}
      <p className="page-footer page-footer-fixed">
        Crafted with D365 Manual Builder by{" "}
        <a href="https://d365finance.uk" target="_blank" rel="noreferrer">
          d365finance.uk
        </a>{" "}
        · {currentYear}
      </p>
    </div>
  );
};
