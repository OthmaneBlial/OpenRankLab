import { useState } from "react";
import { z } from "zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { SparkleIcon, ChartLineIcon } from "@phosphor-icons/react";
import {
  Btn,
  CopyButton,
  PageFrame,
  PageHead,
  Panel,
  PanelHead,
  SectionMessage,
} from "@/client/components/optic";
import { Field, FieldLabel } from "@/client/components/ui/field";
import { Input } from "@/client/components/ui/input";
import { ONE_CLICK_INSTALLS } from "@/client/features/ai-mcp/agentInstalls";
import { plural } from "@/client/features/local-seo/LocalParts";
import { ProjectMarketFields } from "@/client/features/projects/ProjectMarketFields";
import type { ProjectMarket } from "@/client/features/projects/types";
import { useProjectMarket } from "@/client/features/projects/useProjectMarket";
import { formatPeriod } from "@/client/features/search-performance/chartMath";
import {
  buildFilterInput,
  reportQueryOptions,
  tableQueryOptions,
} from "@/client/features/search-performance/searchPerformanceQueries";
import { generateAiVisibilityPrompts } from "@/serverFunctions/ai-visibility";
import { aiMarketLabel } from "@/shared/ai-visibility";
import { aiPromptSuggestionsSchema } from "@/types/schemas/aiPromptSuggestions";

const draftSchema = aiPromptSuggestionsSchema.extend({ market: z.string() });

export function FreePromptResearch({ projectId }: { projectId: string }) {
  const project = useProjectMarket(projectId);
  const [selected, setSelected] = useState<ProjectMarket>();
  const market = selected ?? project;
  const [topic, setTopic] = useState("");
  const storageKey = `free-prompts:${projectId}`;
  const [draft, setDraft] = useState(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      return saved ? draftSchema.parse(JSON.parse(saved)) : undefined;
    } catch {
      return undefined;
    }
  });
  const generate = useMutation({
    mutationFn: ({ locationCode, languageCode }: ProjectMarket) =>
      generateAiVisibilityPrompts({
        data: {
          projectId,
          locationCode,
          languageCode,
          topic: topic.trim() || undefined,
          excludePrompts: draft?.prompts ?? [],
        },
      }),
    meta: { errorToast: false },
    retry: false,
    onSuccess: (result, target) => {
      const next = { ...result, market: aiMarketLabel(target) };
      setDraft(next);
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // The current results still work when storage is unavailable.
      }
    },
  });
  const { data: report } = useQuery(
    reportQueryOptions(projectId, buildFilterInput({ scope: "generativeAi" })),
  );
  const { data: searches } = useQuery(
    tableQueryOptions(projectId, "query", 1, 100, buildFilterInput({})),
  );
  const top = searches?.connected ? searches.rows : [];
  const filter = topic.trim().toLowerCase();
  const matches = top.filter(({ key }) => key.toLowerCase().includes(filter));
  const examples = (matches.length ? matches : top).slice(0, 5);
  return (
    <PageFrame
      head={
        <PageHead
          title="Prompt Research"
          description="Compare AI suggestions with the searches that bring visitors to your site."
        />
      }
    >
      <Panel labelledBy="draft-title">
        <SectionMessage
          size="page"
          icon={SparkleIcon}
          titleId="draft-title"
          title="Generate questions for free"
          actions={
            <form
              className="grid w-full max-w-2xl gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (market && !generate.isPending) generate.mutate(market);
              }}
            >
              <Field>
                <FieldLabel htmlFor="draft-topic">Topic (optional)</FieldLabel>
                <Input
                  id="draft-topic"
                  value={topic}
                  maxLength={100}
                  onChange={(event) => setTopic(event.target.value)}
                  placeholder="Use my project description"
                />
              </Field>
              {market && (
                <ProjectMarketFields value={market} onChange={setSelected} />
              )}
              <div className="flex flex-wrap gap-2">
                <Btn
                  variant="primary"
                  type="submit"
                  className="min-w-41 aria-busy:opacity-100!"
                  pending={generate.isPending}
                  disabled={!market}
                >
                  {generate.isPending ? "Generating…" : "Generate free prompts"}
                </Btn>
                <Link
                  className="o-btn o-btn-secondary"
                  to="/p/$projectId/search-performance"
                  params={{ projectId }}
                  search={{
                    tab: "queries",
                    queryText: topic.trim() || undefined,
                  }}
                >
                  {topic.trim()
                    ? "Find matching Google searches"
                    : "View Google searches"}
                </Link>
              </div>
              {generate.isError && (
                <p role="alert">
                  OpenRouter Free couldn’t generate questions. Try again later
                  or use your Google searches without spending tokens.
                </p>
              )}
            </form>
          }
        >
          OpenRouter Free uses your topic and project context to suggest up to
          five questions. The last set stays in this tab. Google searches work
          without tokens. Paid tracking stays off.
        </SectionMessage>
      </Panel>
      {draft && (
        <Panel labelledBy="draft-results">
          <PanelHead
            id="draft-results"
            title="Generated questions"
            count={draft.prompts.length}
            actions={
              <CopyButton
                label="Copy all"
                value={draft.prompts.join("\n")}
                successMessage="Questions copied"
              />
            }
          />
          <div className="px-(--o-pad) pb-3 text-(--o-ink-2) wrap-anywhere">
            <bdi>{draft.topic}</bdi> · {draft.market}. Explore fills in a
            question for you to review. A chat link sends that question to the
            selected service.
          </div>
          <PromptRows
            projectId={projectId}
            rows={draft.prompts.map((key) => ({ key }))}
          />
        </Panel>
      )}
      {examples.length > 0 && (
        <Panel labelledBy="search-examples">
          <PanelHead
            id="search-examples"
            title="Google searches"
            actions={
              <CopyButton
                label="Copy searches"
                value={examples.map(({ key }) => key).join("\n")}
                successMessage="Searches copied"
              />
            }
          />
          <div className="px-(--o-pad) pb-3 text-(--o-ink-2) wrap-anywhere">
            {matches.length
              ? "Search Console · All markets · Last 28 days."
              : `No match in the top ${top.length} searches. Showing leading searches across all markets for the last 28 days.`}{" "}
            Open a search in a chat to check it yourself.
          </div>
          <PromptRows projectId={projectId} rows={examples} />
        </Panel>
      )}
      <Panel>
        <SectionMessage
          icon={ChartLineIcon}
          title="Google AI search"
          actions={
            <Link
              className="o-btn o-btn-secondary"
              to="/p/$projectId/search-performance"
              params={{ projectId }}
              search={{ scope: "generativeAi", tab: "pages" }}
            >
              View Google AI pages
            </Link>
          }
        >
          {report?.connected ? (
            <>
              {formatPeriod(report.range.startDate, report.range.endDate)} ·{" "}
              <b>{plural(report.totals.clicks, "click")}</b> from{" "}
              {plural(report.totals.impressions, "impression")} across all
              markets.
            </>
          ) : (
            "See the clicks and impressions Google reports for AI Overviews and AI Mode."
          )}
        </SectionMessage>
      </Panel>
    </PageFrame>
  );
}

function PromptRows({
  projectId,
  rows,
}: {
  projectId: string;
  rows: { key: string; clicks?: number; impressions?: number }[];
}) {
  return (
    <ol className="divide-y divide-(--o-line)" aria-live="polite">
      {rows.map(({ key: prompt, clicks, impressions }, i) => {
        const label = `${clicks === undefined ? "question" : "search"} ${i + 1}`;
        return (
          <li
            key={prompt}
            className="grid grid-cols-[20px_minmax(0,1fr)] items-baseline gap-3 px-(--o-pad) py-3 lg:grid-cols-[20px_minmax(0,1fr)_auto] lg:items-center"
          >
            <span className="w-5 shrink-0 text-(--o-ink-3) tabular-nums">
              {i + 1}
            </span>
            <span className="wrap-anywhere">
              <bdi>{prompt}</bdi>
              {clicks !== undefined && impressions !== undefined && (
                <span className="block text-(--o-ink-2)">
                  {plural(clicks, "click")} ·{" "}
                  {plural(impressions, "impression")}
                </span>
              )}
            </span>
            <div className="col-start-2 flex flex-wrap items-center gap-1.5 sm:gap-2 lg:col-start-3">
              <Link
                to="/p/$projectId/prompt-explorer"
                params={{ projectId }}
                search={{ q: prompt }}
                className="o-btn o-btn-secondary o-sm"
                aria-label={`Explore ${label}`}
              >
                Explore
              </Link>
              {ONE_CLICK_INSTALLS.map(({ name, Icon, newChatUrl }) => (
                <a
                  key={name}
                  href={newChatUrl(prompt)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${label} in ${name}`}
                  className="o-btn o-btn-secondary o-sm"
                >
                  <Icon aria-hidden className="max-sm:hidden!" />
                  {name}
                </a>
              ))}
              <CopyButton
                iconOnly
                label={`Copy ${label}`}
                variant="quiet"
                value={prompt}
                successMessage="Copied"
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
