import { useState } from "react";
import { useClient, useFormValue, type ObjectInputProps } from "sanity";
import { importPublishedCohort, type ResidencyThemeDraft } from "@/lib/residency-cohort-migration";

export function ResidencyThemeInput(props: ObjectInputProps) {
  const client = useClient({ apiVersion: "2025-08-08" });
  const documentId = useFormValue(["_id"]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const value = props.value as ResidencyThemeDraft | undefined;
  const sourceId = value?.cohortToImport?._ref;
  const themeKey = value?._key;
  const draftId = typeof documentId === "string" && !documentId.startsWith("versions.")
    ? ("drafts." + documentId.replace(/^drafts\./, ""))
    : undefined;

  async function importCohort() {
    if (!sourceId || !themeKey || !draftId || busy || props.readOnly) return;
    setBusy(true);
    setError("");
    try {
      setError((await importPublishedCohort(client, draftId, themeKey, sourceId)) ?? "");
    } catch {
      setError("The import could not be saved. Check whether the draft changed, then try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {props.renderDefault(props)}
      {!value?.migratedCohortId && sourceId && draftId && !props.readOnly && (
        <div style={{ marginTop: "1rem" }}>
          <button type="button" onClick={importCohort} disabled={busy}>
            {busy ? "Importing…" : "Import published cohort"}
          </button>
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </>
  );
}
