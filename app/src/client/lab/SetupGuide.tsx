import { useState } from "react";
import {
  ArrowSquareOutIcon,
  CopyIcon,
  CheckIcon,
  SparkleIcon,
} from "@phosphor-icons/react";
import {
  callbacks,
  frameworks,
  guideSteps,
  setupPrompt,
  type Guide,
  type Framework,
} from "@/shared/setup";
import type { Provider } from "@/shared/lab";

function Copy({ text, label }: { text: string; label: string }) {
  const [state, update] = useState<"ready" | "done" | "blocked">("ready");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      update("done");
      setTimeout(() => update("ready"), 2400);
    } catch {
      update("blocked");
    }
  }
  return (
    <button
      className="lab-btn"
      type="button"
      onClick={() => void copy()}
      aria-label={label}
      aria-live="polite"
    >
      {state === "done" ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
      {state === "blocked"
        ? "Select and copy manually"
        : state === "done"
          ? "Copied"
          : "Copy"}
    </button>
  );
}
export function Redirects({ origin }: { origin: string }) {
  const links = callbacks(origin);
  return (
    <section className="lab-stack">
      <strong>Authorized redirect URIs</strong>
      <p>
        Copy these two addresses into the Google Cloud Web application client.
      </p>
      {(["gsc", "ga4"] as const).map((id) => (
        <div key={id} className="lab-copyline">
          <code>{links[id]}</code>
          <Copy
            text={links[id]}
            label={
              "Copy " +
              (id === "gsc" ? "Search Console" : "Google Analytics") +
              " redirect URI"
            }
          />
        </div>
      ))}
      <details>
        <summary>Read-only data scopes</summary>
        <p>Use openid and email with the scope for each selected service.</p>
        {["webmasters.readonly", "analytics.readonly"].map((scope) => (
          <div key={scope} className="lab-copyline">
            <code>https://www.googleapis.com/auth/{scope}</code>
            <Copy
              text={"https://www.googleapis.com/auth/" + scope}
              label={"Copy " + scope}
            />
          </div>
        ))}
      </details>
    </section>
  );
}
type Props = { site: string; origin: string };
export function Assistant({
  id,
  site,
  origin,
  framework,
}: { id: Guide | Provider; framework?: Framework } & Props) {
  const [open, toggle] = useState(false);
  const prompt = setupPrompt(id, site, origin, framework);
  return (
    <div>
      <button
        className="lab-btn lab-ai"
        type="button"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <SparkleIcon size={17} />
        {id === "google" ? "Configure Google Cloud with AI" : "Set up with AI"}
      </button>
      {open && (
        <div className="lab-prompt lab-stack">
          <strong>Use Codex or Claude Code with browser control</strong>
          <p>
            Review and copy the instructions below. They include your public
            addresses. Keep credentials and consent in your browser.
          </p>
          <textarea
            readOnly
            value={prompt}
            aria-label="Personalized setup prompt"
            rows={8}
            onFocus={(e) => e.currentTarget.select()}
          />
          <div>
            <Copy text={prompt} label="Copy setup prompt" />
          </div>
        </div>
      )}
    </div>
  );
}
export function SetupGuide({ id, site, origin }: { id: Guide } & Props) {
  const [index, show] = useState(0);
  const [framework, pick] = useState<Framework>("Detect automatically");
  const steps = guideSteps(id, site, framework);
  const current = steps[index];
  return (
    <section className="lab-stack">
      <details className="lab-guide" open={id === "google"}>
        <summary>
          {id === "google"
            ? "Create an OAuth client step by step"
            : id === "gsc"
              ? "New to Search Console? Set up your site"
              : "New to Analytics? Set up GA4"}
        </summary>
        {id === "ga4" && (
          <label className="lab-field">
            Website platform
            <select
              value={framework}
              onChange={(event) =>
                pick(
                  frameworks.find((f) => f === event.target.value) ??
                    frameworks[0],
                )
              }
            >
              {frameworks.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
        )}
        <div className="lab-track" role="group" aria-label="Guide steps">
          {steps.map((step, i) => (
            <button
              type="button"
              key={step.title}
              aria-label={step.title}
              aria-pressed={i <= index}
              aria-current={index === i ? "step" : undefined}
              onClick={() => show(i)}
            />
          ))}
        </div>
        <div aria-live="polite" className="lab-stack">
          <small>
            Step {index + 1} of {steps.length}
          </small>
          <h3>{current.title}</h3>
          <p>{current.body}</p>
          {current.href && (
            <a href={current.href} rel="noreferrer" target="_blank">
              {current.action} <ArrowSquareOutIcon size={14} />
            </a>
          )}
          {id === "google" && index === 1 && (
            <div className="lab-tags">
              <a
                href="https://console.cloud.google.com/apis/library/searchconsole.googleapis.com"
                rel="noreferrer"
                target="_blank"
              >
                Search Console API
              </a>
              <a
                href="https://console.cloud.google.com/apis/library/analyticsadmin.googleapis.com"
                rel="noreferrer"
                target="_blank"
              >
                Analytics Admin API
              </a>
              <a
                href="https://console.cloud.google.com/apis/library/analyticsdata.googleapis.com"
                rel="noreferrer"
                target="_blank"
              >
                Analytics Data API
              </a>
            </div>
          )}
        </div>
        <div className="lab-actions">
          <button
            className="lab-btn"
            type="button"
            disabled={!index}
            onClick={() => show(index - 1)}
          >
            Previous
          </button>
          {index + 1 < steps.length ? (
            <button
              className="lab-btn lab-primary"
              type="button"
              onClick={() => show(index + 1)}
            >
              Next step
            </button>
          ) : (
            <button className="lab-btn" type="button" onClick={() => show(0)}>
              Review steps
            </button>
          )}
        </div>
      </details>
      <Assistant id={id} site={site} origin={origin} framework={framework} />
    </section>
  );
}
