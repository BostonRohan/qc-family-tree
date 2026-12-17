import { describe, expect, it, vi } from "vitest";
import {
  getThemeApplicationUrl,
  hasValidMigrationHistory,
  importPublishedCohort,
  PUBLISHED_MIGRATION_IDS_QUERY,
  type ResidencyTheme,
} from "@/lib/residency-cohort-migration";

const sourceId = "cultureBearerCohort";
const draftId = "drafts.cultureBearerResidencyPage";
const themeKey = "spring";
const themePath = 'themes[_key=="spring"]';
const publishableTheme: ResidencyTheme = {
  season: "Spring 2027",
  title: "Spring theme",
  description: "Spring description",
  applicationUrl: "https://example.com/apply",
};

function mockImport({ hasImportedTheme = false, publishedIds = [] }: {
  hasImportedTheme?: boolean;
  publishedIds?: string[];
} = {}) {
  const commit = vi.fn().mockResolvedValue(undefined);
  const unset = vi.fn(() => ({ commit }));
  const set = vi.fn(() => ({ unset }));
  const ifRevisionId = vi.fn(() => ({ set }));
  const patch = vi.fn(() => ({ ifRevisionId }));
  const fetch = vi.fn(async (query: string) => {
    if (query === PUBLISHED_MIGRATION_IDS_QUERY) return publishedIds;
    if (query.includes("hasImportedTheme")) {
      return {
        _rev: "draft-revision",
        theme: { _key: themeKey, cohortToImport: { _ref: sourceId } },
        hasImportedTheme,
      };
    }
    return { _id: sourceId, enabled: true, applicationUrl: publishableTheme.applicationUrl };
  });
  const client = { withConfig: () => ({ fetch }), patch } as unknown as Parameters<typeof importPublishedCohort>[0];
  return { client, patch, set, commit };
}

describe("cohort retirement", () => {
  it("allows retrying a canceled draft import and never archives its ID before publication", async () => {
    const first = mockImport();
    await importPublishedCohort(first.client, draftId, themeKey, sourceId);

    expect(first.set).toHaveBeenCalledWith(expect.objectContaining({
      [`${themePath}.migratedCohortId`]: sourceId,
      migratedCohortIds: [],
    }));
    expect(hasValidMigrationHistory({ migratedCohortIds: [], themes: [] }, [])).toBe(true);

    const canceled = mockImport();
    expect(await importPublishedCohort(canceled.client, draftId, themeKey, sourceId)).toBeUndefined();
    expect(canceled.commit).toHaveBeenCalledOnce();
  });

  it("blocks duplicate imports from another draft theme or the published page", async () => {
    for (const options of [{ hasImportedTheme: true }, { publishedIds: [sourceId] }]) {
      const { client, patch } = mockImport(options);
      expect(await importPublishedCohort(client, draftId, themeKey, sourceId)).toMatch(/already been imported/);
      expect(patch).not.toHaveBeenCalled();
    }
  });

  it("rejects orphaned draft IDs while preserving retirement after a published theme is removed", () => {
    expect(hasValidMigrationHistory({ migratedCohortIds: [sourceId], themes: [] }, [])).toBe(false);
    expect(hasValidMigrationHistory({ themes: [{ migratedCohortId: sourceId }] }, [])).toBe(true);
    expect(hasValidMigrationHistory({}, [sourceId])).toBe(false);
    expect(hasValidMigrationHistory({ migratedCohortIds: [sourceId] }, [sourceId])).toBe(true);
  });
});

describe("theme application links", () => {
  it("keeps a prepared URL hidden until applications are explicitly open", () => {
    expect(getThemeApplicationUrl(publishableTheme)).toBeUndefined();
    expect(getThemeApplicationUrl({ ...publishableTheme, applicationStatus: "closed" })).toBeUndefined();
    expect(getThemeApplicationUrl({ ...publishableTheme, applicationStatus: "open" })).toBe(publishableTheme.applicationUrl);
    expect(getThemeApplicationUrl({ ...publishableTheme, applicationStatus: "open", applicationUrl: undefined })).toBeUndefined();
  });
});
