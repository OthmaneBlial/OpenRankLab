import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ChatCircleTextIcon,
  ChartLineIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { z } from "zod";
import {
  Btn,
  CopyButton,
  PageFrame,
  PageHead,
  Panel,
  PanelHead,
  SectionMessage,
  Seg,
} from "@/client/components/optic";
import { Field, FieldLabel } from "@/client/components/ui/field";
import { Input } from "@/client/components/ui/input";
import { Textarea } from "@/client/components/ui/textarea";
import { MarkdownAnswer } from "@/client/features/ai-search/components/MarkdownAnswer";
import { projectsQueryOptions } from "@/client/features/projects/projectQueries";
import { useTimestampedSearchHistory } from "@/client/hooks/useTimestampedSearchHistory";
import { ownBrandName } from "@/shared/ai-visibility";
import {
  PROMPT_EXPLORER_MAX_PROMPT_LENGTH,
  PROMPT_EXPLORER_MAX_BRAND_LENGTH,
} from "@/types/schemas/ai-search";
import { checkFreePrompt } from "@/serverFunctions/free-prompts";

const savedAnswer = z.object({
  prompt: z.string(),
  brand: z.string(),
  domain: z.string(),
  text: z.string(),
  model: z.string().nullable(),
  branded: z.boolean(),
  mentioned: z.boolean(),
  linked: z.boolean(),
  domains: z.array(z.string()),
});

export function FreePromptChecks({
  projectId,
  tracking,
  initialPrompt,
  initialBrand,
}: {
  projectId: string;
  tracking: boolean;
  initialPrompt?: string;
  initialBrand?: string;
}) {
  const { data: projects } = useQuery(projectsQueryOptions());
  const project = projects?.find((row) => row.id === projectId);
  const { history, isLoaded, addSearch } = useTimestampedSearchHistory({
    storageKey: "free-prompt-answers:" + projectId,
    bodySchema: savedAnswer,
    maxItems: 50,
    // Repeated questions are separate observations.
    isSame: () => false,
  });
  const [prompt, setPrompt] = useState(initialPrompt ?? "");
  const [alias, setAlias] = useState(initialBrand);
  const [source, setSource] = useState<"free" | "paste">("free");
  const [pasted, setPasted] = useState("");
  const brand =
    alias ?? history[0]?.brand ?? (project ? ownBrandName(project) : "");
  const manual = source === "paste";
  const check = useMutation({
    mutationFn: () =>
      checkFreePrompt({
        data: { projectId, prompt, brand, pasted: manual ? pasted : undefined },
      }),
    meta: { errorToast: false },
    retry: false,
    onSuccess: addSearch,
  });
  const forBrand = history.filter(
    (row) =>
      row.brand.toLowerCase() === brand.trim().toLowerCase() &&
      row.domain === project?.domain,
  );
  const visible = tracking
    ? history
    : forBrand
        .filter((row) => !prompt.trim() || row.prompt === prompt.trim())
        .slice(0, 1);
  const comparable = forBrand.filter((row) => row.model && !row.branded);
  return (
    <PageFrame
      head={
        <PageHead
          title={tracking ? "Prompt Tracking" : "Prompt Explorer"}
          description={
            tracking ? (
              "Follow mentions and links in the answers you check. Each check starts with a click."
            ) : (
              <>
                See if the answer mentions your brand or links to{" "}
                <bdi className="wrap-anywhere">{project?.domain}</bdi>.
              </>
            )
          }
          actions={
            <Link
              className="o-btn o-btn-secondary"
              to={
                tracking
                  ? "/p/$projectId/prompt-explorer"
                  : "/p/$projectId/ai-visibility"
              }
              params={{ projectId }}
            >
              {tracking ? "Prompt Explorer" : "Prompt Tracking"}
            </Link>
          }
        />
      }
    >
      {tracking && (
        <Panel labelledBy="mention-summary">
          <PanelHead title="Visibility in free answers" id="mention-summary" />
          <div className="grid gap-3 px-(--o-pad) pb-4">
            <dl className="grid grid-cols-3 gap-3">
              {[
                ["Free checks", comparable.length],
                ["Mentions", comparable.filter((row) => row.mentioned).length],
                [
                  "With site links",
                  comparable.filter((row) => row.linked).length,
                ],
              ].map(([label, value]) => (
                <div key={label} className="o-metric">
                  <dt>{label}</dt>
                  <dd>
                    <span className="o-v">{value}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-(--o-ink-2) wrap-anywhere">
              {comparable.length === 0
                ? "To start, ask OpenRouter Free a question without naming"
                : "Only OpenRouter Free answers count. Questions must omit"}{" "}
              <bdi>{brand || "your brand"}</bdi> and {project?.domain}. Pasted
              answers appear only in history.
            </p>
          </div>
        </Panel>
      )}
      <Panel labelledBy="check-title">
        <SectionMessage
          size="page"
          icon={tracking ? ChartLineIcon : ChatCircleTextIcon}
          titleId="check-title"
          title={tracking ? "Check a prompt" : "Check an answer"}
          actions={
            <form
              className="grid w-full max-w-2xl gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (!check.isPending && isLoaded) check.mutate();
              }}
            >
              <Seg
                label="Answer source"
                value={source}
                onChange={(v) => {
                  setSource(v);
                  check.reset();
                }}
                options={[
                  {
                    value: "free",
                    label: "OpenRouter Free",
                    disabled: check.isPending,
                  },
                  {
                    value: "paste",
                    label: "Paste answer",
                    disabled: check.isPending,
                  },
                ]}
              />
              <Field>
                <FieldLabel htmlFor="question">Question</FieldLabel>
                <Textarea
                  id="question"
                  value={prompt}
                  readOnly={check.isPending}
                  dir="auto"
                  required
                  maxLength={PROMPT_EXPLORER_MAX_PROMPT_LENGTH}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="What would a customer ask?"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="check-brand">Brand to check</FieldLabel>
                <Input
                  id="check-brand"
                  value={brand}
                  dir="auto"
                  required
                  minLength={2}
                  readOnly={check.isPending}
                  maxLength={PROMPT_EXPLORER_MAX_BRAND_LENGTH}
                  onChange={(e) => setAlias(e.target.value)}
                />
              </Field>
              {manual && (
                <Field>
                  <FieldLabel htmlFor="pasted-answer">
                    Answer to analyze on this device
                  </FieldLabel>
                  <Textarea
                    id="pasted-answer"
                    value={pasted}
                    readOnly={check.isPending}
                    autoFocus
                    dir="auto"
                    required
                    maxLength={16000}
                    onChange={(e) => setPasted(e.target.value)}
                  />
                </Field>
              )}
              <div className="flex flex-wrap gap-2">
                <Btn
                  type="submit"
                  variant="primary"
                  className="min-w-30 aria-busy:opacity-100!"
                  pending={check.isPending}
                  disabled={
                    !isLoaded ||
                    !prompt.trim() ||
                    prompt.length > PROMPT_EXPLORER_MAX_PROMPT_LENGTH ||
                    brand.trim().length < 2 ||
                    brand.length > PROMPT_EXPLORER_MAX_BRAND_LENGTH ||
                    (manual && !pasted.trim())
                  }
                >
                  {check.isPending
                    ? "Checking…"
                    : manual
                      ? "Analyze locally"
                      : tracking
                        ? "Run free check"
                        : "Ask for free"}
                </Btn>
                <Link
                  className="o-btn o-btn-secondary"
                  to="/p/$projectId/ai-visibility/research"
                  params={{ projectId }}
                >
                  Find questions
                </Link>
              </div>
              {check.isError && (
                <div role="alert" className="flex items-start gap-2">
                  <WarningIcon
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0 text-(--o-warn)"
                  />
                  {manual ? (
                    "Couldn’t analyze this answer. Check the fields and try again."
                  ) : (
                    <div>
                      OpenRouter Free is unavailable. Try again later or{" "}
                      <button
                        type="button"
                        className="cursor-pointer text-(--o-accent-text) underline underline-offset-2"
                        onClick={() => {
                          setSource("paste");
                          check.reset();
                        }}
                      >
                        paste an answer
                      </button>{" "}
                      to analyze it locally.
                    </div>
                  )}
                </div>
              )}
            </form>
          }
        >
          Only the question goes to OpenRouter Free. No live web search. Pasted
          answers stay on this device. This browser keeps the last 50 checks for
          this project.
        </SectionMessage>
      </Panel>
      {visible.length > 0 && (
        <Panel labelledBy="check-history">
          <PanelHead
            title={tracking ? "Check history" : "Latest answer"}
            id="check-history"
            count={tracking ? history.length : undefined}
          />
          <div aria-live="polite" className="divide-y divide-(--o-line)">
            {visible.map((row, i) => (
              <div
                key={row.timestamp}
                className="grid gap-2 px-(--o-pad) py-4 wrap-anywhere first:pt-0"
              >
                <p className="text-(--o-ink-2)">
                  {row.model
                    ? "OpenRouter Free · " + row.model
                    : "Pasted answer"}{" "}
                  · {new Date(row.timestamp).toLocaleString()}
                </p>
                <h3 className="font-semibold" dir="auto">
                  {row.prompt}
                </h3>
                <p>
                  <bdi>{row.brand}</bdi>{" "}
                  {row.mentioned ? "mentioned" : "not mentioned"} ·{" "}
                  {row.linked ? "Site linked" : "No site link"}
                  {row.branded ? " · Branded prompt" : ""}
                </p>
                <details open={!tracking || (i === 0 && check.isSuccess)}>
                  <summary className="cursor-pointer">Answer and links</summary>
                  <div
                    className="my-3 max-w-3xl overflow-x-auto [&_a]:text-(--o-accent-text)!"
                    dir="auto"
                  >
                    <MarkdownAnswer text={row.text} />
                  </div>
                  {row.domains.length > 0 && (
                    <p className="text-(--o-ink-2)">
                      Linked domains (unverified) · {row.domains.join(", ")}
                    </p>
                  )}
                </details>
                <div className="flex flex-wrap gap-2">
                  {tracking && (
                    <Link
                      className="o-btn o-btn-secondary o-sm"
                      to="/p/$projectId/prompt-explorer"
                      params={{ projectId }}
                      search={{ q: row.prompt, hb: row.brand }}
                    >
                      Reuse question
                    </Link>
                  )}
                  <CopyButton
                    label="Copy answer"
                    value={row.text}
                    successMessage="Answer copied"
                  />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </PageFrame>
  );
}
