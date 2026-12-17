import { useEffect, useState } from "react";
import { set, useDocumentStore, type ObjectInputProps } from "sanity";
import {
  hasValidMigrationHistory,
  PUBLISHED_MIGRATION_IDS_QUERY,
  RESIDENCY_PAGE_DOCUMENT,
} from "@/lib/residency-cohort-migration";

export function ResidencyPageInput(props: ObjectInputProps) {
  const documentStore = useDocumentStore();
  const [publishedIds, setPublishedIds] = useState<string[]>();
  const { onChange, readOnly, value } = props;

  useEffect(() => {
    const subscription = documentStore.listenQuery(
      { fetch: PUBLISHED_MIGRATION_IDS_QUERY, listen: RESIDENCY_PAGE_DOCUMENT },
      {},
      { apiVersion: "2025-08-08", perspective: "published" },
    ).subscribe({
      next: setPublishedIds,
      error: () => setPublishedIds(undefined),
    });
    return () => subscription.unsubscribe();
  }, [documentStore]);

  useEffect(() => {
    if (publishedIds && value && !readOnly && !hasValidMigrationHistory(value, publishedIds)) {
      onChange(set(publishedIds, ["migratedCohortIds"]));
    }
  }, [onChange, publishedIds, readOnly, value]);

  return props.renderDefault(props);
}
