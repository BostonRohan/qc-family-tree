import { defineArrayMember, defineField, defineType } from "sanity";
import { hasValidMigrationHistory, PUBLISHED_MIGRATION_IDS_QUERY, type MigrationHistory } from "@/lib/residency-cohort-migration";
import { residencyPageDefaults } from "@/lib/residency-page-content";
import { ResidencyPageInput } from "../components/ResidencyPageInput";
import { ResidencyThemeInput } from "../components/ResidencyThemeInput";

const cardFields = [
  defineField({ name: "title", title: "Title", type: "string", validation: (rule) => rule.required() }),
  defineField({ name: "description", title: "Description", type: "text", rows: 3, validation: (rule) => rule.required() }),
];

const card = defineArrayMember({ name: "card", type: "object", fields: cardFields });
const paragraph = defineArrayMember({ type: "text" });

export const cultureBearerResidencyPageType = defineType({
  name: "cultureBearerResidencyPage",
  title: "Culture Bearer Residency Page",
  type: "document",
  components: { input: ResidencyPageInput },
  validation: (rule) => rule.custom(async (draft, context) => {
    if (!draft) return true;
    const publishedIds = await context.getClient({ apiVersion: "2025-08-08" })
      .withConfig({ useCdn: false, perspective: "published" })
      .fetch<string[]>(PUBLISHED_MIGRATION_IDS_QUERY);
    return hasValidMigrationHistory(draft as MigrationHistory, publishedIds)
      || "Wait for Studio to sync the cohort migration history before publishing.";
  }),
  groups: [
    { name: "overview", title: "Overview", default: true },
    { name: "themes", title: "Seasonal Themes" },
    { name: "applicants", title: "For Applicants" },
    { name: "organization", title: "Organization-in-Residence" },
    { name: "gallery", title: "Gallery" },
  ],
  initialValue: {
    ...residencyPageDefaults,
    themes: residencyPageDefaults.themes.map((theme, index) => ({ ...theme, _type: "theme", _key: `theme-${index}` })),
    welcomeCriteria: residencyPageDefaults.welcomeCriteria.map((item, index) => ({ ...item, _type: "card", _key: `welcome-${index}` })),
    commitments: residencyPageDefaults.commitments.map((item, index) => ({ ...item, _type: "card", _key: `commitment-${index}` })),
    benefits: residencyPageDefaults.benefits.map((item, index) => ({ ...item, _type: "card", _key: `benefit-${index}` })),
    goals: residencyPageDefaults.goals.map((item, index) => ({ ...item, _type: "card", _key: `goal-${index}` })),
  },
  fields: [
    defineField({ name: "migratedCohortIds", type: "array", of: [{ type: "string" }], hidden: true, readOnly: true }),
    defineField({ name: "title", title: "Page title", type: "string", group: "overview" }),
    defineField({ name: "tagline", title: "Hero tagline", type: "string", group: "overview" }),
    defineField({ name: "intro", title: "Introduction", type: "array", of: [paragraph], group: "overview" }),
    defineField({ name: "goalsHeading", title: "Goals heading", type: "string", group: "overview" }),
    defineField({ name: "goals", title: "Goals", type: "array", of: [card], group: "overview" }),
    defineField({ name: "themesHeading", title: "Themes heading", type: "string", group: "themes" }),
    defineField({
      name: "themes",
      title: "Seasonal themes",
      type: "array",
      group: "themes",
      validation: (rule) => rule.custom((themes) => {
        const items = themes as { featured?: boolean; migratedCohortId?: string }[] | undefined;
        if ((items?.filter((theme) => theme.featured).length ?? 0) > 1) {
          return "Feature only one season.";
        }
        const sourceIds = (items ?? []).flatMap((theme) => theme.migratedCohortId ? [theme.migratedCohortId] : []);
        return new Set(sourceIds).size === sourceIds.length || "Import each cohort into only one season.";
      }),
      of: [
        defineArrayMember({
          name: "theme",
          type: "object",
          components: { input: ResidencyThemeInput },
          fields: [
            defineField({ name: "season", title: "Season", type: "string", validation: (rule) => rule.required() }),
            ...cardFields,
            defineField({
              name: "applicationStatus",
              title: "Application status",
              type: "string",
              description: "Set Closed to hide Apply and keep the schedule and information link visible.",
              options: { list: [{ title: "Open", value: "open" }, { title: "Closed", value: "closed" }] },
            }),
            defineField({
              name: "applicationUrl",
              title: "Application link",
              type: "url",
              description: "The Apply button uses this link while applications are open.",
              validation: (rule) => rule.uri({ scheme: ["https", "http"] }).custom((value, context) => {
                const theme = context.parent as { applicationStatus?: string } | undefined;
                return theme?.applicationStatus !== "open" || Boolean(value) || "Add an application link before opening applications.";
              }),
            }),
            defineField({ name: "applicationButtonLabel", title: "Application button label", type: "string" }),
            defineField({
              name: "additionalInformationUrl",
              title: "Additional information link",
              type: "url",
              validation: (rule) => rule.uri({ scheme: ["https", "http"] }),
            }),
            defineField({ name: "additionalInformationButtonLabel", title: "Additional information button label", type: "string" }),
            defineField({
              name: "featured",
              title: "Feature this season",
              type: "boolean",
              description: "Place this season first. If applications are open, use its Apply link in the hero.",
            }),
            defineField({
              name: "cohortToImport",
              title: "Cohort to import",
              type: "reference",
              to: [{ type: "cultureBearerCohort" }],
              weak: true,
              options: { disableNew: true },
              description: "Select a published cohort to copy its dates and links over matching fields in this season’s draft.",
              hidden: ({ parent }) => Boolean(parent?.migratedCohortId),
              validation: (rule) => rule.custom((value) => !value || "Import the selected cohort or clear this selection before publishing."),
            }),
            defineField({
              name: "migratedCohortId",
              title: "Imported cohort ID",
              type: "string",
              readOnly: true,
              hidden: ({ value }) => !value,
            }),
            defineField({
              name: "schedule",
              title: "Application and residency dates",
              type: "object",
              fields: [
                defineField({ name: "applicationOpening", title: "Applications open", type: "string" }),
                defineField({ name: "applicationClosing", title: "Applications close", type: "string" }),
                defineField({ name: "residencyDates", title: "Residency dates", type: "string" }),
                defineField({ name: "showcaseDates", title: "Showcase", type: "string" }),
              ],
            }),
          ],
          preview: { select: { title: "title", subtitle: "season" } },
        }),
      ],
    }),
    defineField({ name: "welcomeHeading", title: "Who should apply heading", type: "string", group: "applicants" }),
    defineField({ name: "welcomeDescription", title: "Who should apply introduction", type: "text", rows: 3, group: "applicants" }),
    defineField({ name: "welcomeCriteria", title: "Who should apply", type: "array", of: [card], group: "applicants" }),
    defineField({ name: "commitmentsHeading", title: "Commitments heading", type: "string", group: "applicants" }),
    defineField({ name: "commitments", title: "Commitments", type: "array", of: [card], group: "applicants" }),
    defineField({ name: "benefitsHeading", title: "Benefits heading", type: "string", group: "applicants" }),
    defineField({ name: "benefitsDescription", title: "Benefits introduction", type: "text", rows: 3, group: "applicants" }),
    defineField({ name: "benefits", title: "Benefits and stipend", type: "array", of: [card], group: "applicants" }),
    defineField({ name: "organizationHeading", title: "Section heading", type: "string", group: "organization" }),
    defineField({ name: "organizationIntro", title: "Introduction", type: "text", rows: 3, group: "organization" }),
    defineField({ name: "organizationName", title: "Organization name", type: "string", group: "organization" }),
    defineField({ name: "organizationUrl", title: "Organization link", type: "url", group: "organization", validation: (rule) => rule.uri({ scheme: ["https", "http"] }) }),
    defineField({ name: "organizationSummary", title: "Organization summary", type: "string", group: "organization" }),
    defineField({ name: "organizationDetails", title: "Organization details", type: "array", of: [paragraph], group: "organization" }),
    defineField({ name: "galleryHeading", title: "Gallery heading", type: "string", group: "gallery" }),
    defineField({ name: "galleryDescription", title: "Gallery description", type: "text", rows: 3, group: "gallery" }),
  ],
});
