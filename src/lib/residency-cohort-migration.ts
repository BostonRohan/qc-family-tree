import type { useClient } from "sanity";

export type ResidencySchedule = {
  applicationOpening?: string;
  applicationClosing?: string;
  residencyDates?: string;
  showcaseDates?: string;
};

type ApplicationLinks = {
  applicationUrl?: string;
  applicationButtonLabel?: string;
  additionalInformationUrl?: string;
  additionalInformationButtonLabel?: string;
};

export type PublishedResidencyCohort = ResidencySchedule & ApplicationLinks & {
  _id: string;
  enabled?: boolean;
};

export type ResidencyTheme = ApplicationLinks & {
  season: string;
  title: string;
  description: string;
  schedule?: ResidencySchedule;
  applicationStatus?: "open" | "closed";
  featured?: boolean;
  migratedCohortId?: string;
};

export function getCohortImport(cohort: PublishedResidencyCohort, theme: Partial<ResidencyTheme>) {
  if (theme.migratedCohortId) return null;

  const schedule = {
    ...theme.schedule,
    ...(cohort.applicationOpening ? { applicationOpening: cohort.applicationOpening } : {}),
    ...(cohort.applicationClosing ? { applicationClosing: cohort.applicationClosing } : {}),
    ...(cohort.residencyDates ? { residencyDates: cohort.residencyDates } : {}),
    ...(cohort.showcaseDates ? { showcaseDates: cohort.showcaseDates } : {}),
  };
  const applicationUrl = cohort.applicationUrl ?? theme.applicationUrl;
  const applicationButtonLabel = cohort.applicationButtonLabel ?? theme.applicationButtonLabel;
  const additionalInformationUrl = cohort.additionalInformationUrl ?? theme.additionalInformationUrl;
  const additionalInformationButtonLabel = cohort.additionalInformationButtonLabel ?? theme.additionalInformationButtonLabel;
  return {
    migratedCohortId: cohort._id,
    schedule,
    applicationStatus: theme.applicationStatus ?? (applicationUrl && cohort.enabled ? "open" : "closed"),
    ...(applicationUrl ? { applicationUrl } : {}),
    ...(applicationButtonLabel ? { applicationButtonLabel } : {}),
    ...(additionalInformationUrl ? { additionalInformationUrl } : {}),
    ...(additionalInformationButtonLabel ? { additionalInformationButtonLabel } : {}),
  };
}

export type ResidencyThemeDraft = Partial<ResidencyTheme> & {
  _key: string;
  cohortToImport?: { _ref: string };
};

export const RESIDENCY_PAGE_DOCUMENT = '*[_id == "cultureBearerResidencyPage"]';
export const RETIRED_COHORT_QUERY = `count(${RESIDENCY_PAGE_DOCUMENT}[
  $id in coalesce(migratedCohortIds, []) || count(themes[migratedCohortId == $id]) > 0
]) > 0`;
export const RETIRED_COHORT_MESSAGE = "This cohort has been migrated. Manage future seasons in Seasonal Themes on the Culture Bearer Residency Page.";

const DRAFT_INPUT = `*[_id == $id][0]{
  _rev, "theme": themes[_key == $key][0],
  "migratedIds": array::compact(coalesce(migratedCohortIds, []) + coalesce(themes[].migratedCohortId, []))
}`;

const PUBLISHED_SOURCE = `*[_id == $id && _type == "cultureBearerCohort"][0]{
  _id, enabled, applicationOpening, applicationClosing, residencyDates, showcaseDates,
  applicationUrl, applicationButtonLabel, additionalInformationUrl, additionalInformationButtonLabel
}`;

export async function importPublishedCohort(
  client: ReturnType<typeof useClient>,
  draftId: string,
  themeKey: string,
  sourceId: string,
) {
  const [draft, source] = await Promise.all([
    client.withConfig({ useCdn: false, perspective: "raw" }).fetch<{
      _rev: string;
      theme: ResidencyThemeDraft | null;
      migratedIds: string[];
    } | null>(DRAFT_INPUT, { id: draftId, key: themeKey, sourceId }),
    client.withConfig({ useCdn: false, perspective: "published" }).fetch<PublishedResidencyCohort | null>(
      PUBLISHED_SOURCE, { id: sourceId },
    ),
  ]);
  if (!draft?.theme || draft.theme.cohortToImport?._ref !== sourceId) {
    return "Wait for Studio to finish saving your cohort selection, then try again.";
  }
  if (draft.migratedIds.includes(sourceId) || draft.theme.migratedCohortId) {
    return "This season or source cohort has already been imported.";
  }
  if (!source) {
    return "Publish the source cohort before importing it.";
  }
  const migration = getCohortImport(source, draft.theme);
  if (!migration) return;

  const path = `themes[_key==${JSON.stringify(themeKey)}]`;
  const fields = Object.fromEntries(Object.entries(migration).map(([key, value]) => [`${path}.${key}`, value]));
  await client.patch(draftId)
    .ifRevisionId(draft._rev)
    .set({ ...fields, migratedCohortIds: [...new Set([...draft.migratedIds, sourceId])] })
    .unset([`${path}.cohortToImport`])
    .commit();
}
