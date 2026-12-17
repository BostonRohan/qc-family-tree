import { useEffect, useState } from "react";
import { getPublishedId, useDocumentStore, useFormValue, type ObjectInputProps } from "sanity";
import { IntentLink } from "sanity/router";
import {
  RESIDENCY_PAGE_DOCUMENT,
  RETIRED_COHORT_MESSAGE,
  RETIRED_COHORT_QUERY,
} from "@/lib/residency-cohort-migration";

export function NextCohortInput(props: ObjectInputProps) {
  const documentStore = useDocumentStore();
  const documentId = useFormValue(["_id"]);
  const cohortId = typeof documentId === "string" ? getPublishedId(documentId) : undefined;
  const [result, setResult] = useState<{ cohortId: string; status: "active" | "retired" | "error" }>();

  useEffect(() => {
    if (!cohortId) return;
    const subscription = documentStore.listenQuery(
      { fetch: RETIRED_COHORT_QUERY, listen: RESIDENCY_PAGE_DOCUMENT },
      { id: cohortId },
      { apiVersion: "2025-08-08", perspective: "published" },
    ).subscribe({
      next: (retired: boolean) => setResult({ cohortId, status: retired ? "retired" : "active" }),
      error: () => setResult({ cohortId, status: "error" }),
    });
    return () => subscription.unsubscribe();
  }, [cohortId, documentStore]);

  const status = result?.cohortId === cohortId ? result?.status : undefined;
  if (status === "active") return props.renderDefault(props);
  if (status === "error") {
    return <p role="alert">Could not check whether this cohort was migrated. Reload Studio to try again.</p>;
  }
  if (status !== "retired") return <p role="status">Checking cohort status…</p>;

  return (
    <div>
      <h2>Next Cohort editor retired</h2>
      <p>{RETIRED_COHORT_MESSAGE}</p>
      <IntentLink
        intent="edit"
        params={{ id: "cultureBearerResidencyPage", type: "cultureBearerResidencyPage" }}
        style={{ textDecoration: "underline" }}
      >
        Open Culture Bearer Residency Page
      </IntentLink>
    </div>
  );
}
