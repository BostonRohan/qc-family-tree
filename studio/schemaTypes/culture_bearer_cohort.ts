import { defineField, defineType, getPublishedId } from "sanity";
import { RETIRED_COHORT_MESSAGE, RETIRED_COHORT_QUERY } from "@/lib/residency-cohort-migration";
import { NextCohortInput } from "../components/NextCohortInput";

export const cultureBearerCohortType = defineType({
  name: "cultureBearerCohort",
  title: "Culture Bearer Next Cohort",
  type: "document",
  components: { input: NextCohortInput },
  validation: (rule) => rule.custom(async (_, context) => {
    const id = context.document?._id;
    if (!id) return true;
    const retired = await context.getClient({ apiVersion: "2025-08-08" })
      .withConfig({ useCdn: false, perspective: "published" })
      .fetch<boolean>(RETIRED_COHORT_QUERY, { id: getPublishedId(id) });
    return retired ? RETIRED_COHORT_MESSAGE : true;
  }),
  fields: [
    defineField({ name: "enabled", title: "Show next cohort", type: "boolean", initialValue: false }),
    defineField({ name: "title", title: "Application title", type: "string", validation: (rule) => rule.required() }),
    defineField({ name: "applicationOpening", title: "Application opening copy", type: "string" }),
    defineField({ name: "applicationClosing", title: "Application closing copy", type: "string" }),
    defineField({ name: "residencyDates", title: "Residency dates", type: "string", validation: (rule) => rule.required() }),
    defineField({ name: "showcaseDates", title: "Showcase dates", type: "string", validation: (rule) => rule.required() }),
    defineField({ name: "applicationUrl", title: "Application URL", type: "url" }),
    defineField({ name: "additionalInformationUrl", title: "Additional information URL", type: "url" }),
    defineField({ name: "applicationButtonLabel", title: "Application button label", type: "string", initialValue: "Apply" }),
    defineField({ name: "additionalInformationButtonLabel", title: "Additional information button label", type: "string", initialValue: "Additional info" }),
  ],
});
