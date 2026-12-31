import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRightIcon,
  CheckIcon,
  GlobeIcon,
  DeviceMobileIcon,
} from "@phosphor-icons/react";
import {
  createProject,
  saveOnboardingWebsite,
} from "@/serverFunctions/projects";
import { projectsQueryOptions } from "@/client/features/projects/projectQueries";
import {
  getLastProjectId,
  setLastProjectId,
} from "@/client/lib/active-project";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { LabHeader, IntegrationLinks } from "@/client/lab/Navigation";
import { labQuery, requestLab, saveWorkspace } from "@/client/lab/api";
import { websiteHost, parseListing } from "@/shared/setup";
import {
  DEFAULT_LOCATION_CODE,
  LOCATION_OPTIONS,
  getLanguageCode,
  getIsoCountryCode,
} from "@/shared/keyword-locations";
import { pageHead } from "@/client/lib/pageHead";
import type { Workspace } from "@/shared/lab";

export const Route = createFileRoute("/welcome")({
  component: Welcome,
  head: () => pageHead("Welcome"),
});
const stages = ["Welcome", "Project", "Integrations", "Analyze"];
function Welcome() {
  const lab = useQuery(labQuery);
  if (lab.isError)
    return (
      <main className="lab-center" role="alert">
        Could not load setup.{" "}
        <button className="lab-btn" onClick={() => void lab.refetch()}>
          Retry
        </button>
      </main>
    );
  if (!lab.data)
    return (
      <main className="lab-center" role="status">
        Opening your workspace…
      </main>
    );
  return <Wizard initial={lab.data.workspace} />;
}
function Wizard({ initial }: { initial: Workspace }) {
  const resume = new URLSearchParams(location.search).get("step") === "3";
  const [step, go] = useState(resume ? 2 : 0);
  const [mode, choose] = useState(initial.mode);
  const seo = mode === "seo";
  const [site, enterSite] = useState("");
  const [listing, enterListing] = useState("");
  const [market, setMarket] = useState(DEFAULT_LOCATION_CODE);
  const [app, setApp] = useState<{ title: string; id: number } | null>(null);
  const [project, setProject] = useState<{
    domain: string | null;
    id: string;
  } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const projects = useQuery({
    ...projectsQueryOptions(),
    enabled: seo && step > 0,
  });
  const active =
    project ??
    projects.data?.find((p) => p.id === getLastProjectId()) ??
    projects.data?.[0];
  const domain = active?.domain;
  const target = seo ? domain : app?.title;
  const setup =
    "/integrations?onboarding=1" +
    (active ? "&site=" + encodeURIComponent(active.id) : "");
  async function busy(fn: () => Promise<void>) {
    setError("");
    setPending(true);
    try {
      await fn();
    } catch (err) {
      setError(getStandardErrorMessage(err, "Check your input and try again."));
    } finally {
      setPending(false);
    }
  }
  async function addSite() {
    const host = websiteHost(site);
    if (!host)
      throw new Error(
        "Enter a public website such as https://example.com, without credentials or query parameters.",
      );
    const entries = projects.data ?? (await projects.refetch()).data;
    if (!entries)
      throw new Error("Could not load your website projects. Please retry.");
    const saved = entries.find((p) => p.domain === host.replace(/^www\./, ""));
    const first = entries.find((p) => !p.domain && p.name === "Default");
    const values = {
      domain: host,
      locationCode: market,
      languageCode: getLanguageCode(market),
    };
    const row =
      saved ??
      (first
        ? await saveOnboardingWebsite({
            data: { ...values, projectId: first.id },
          })
        : await createProject({ data: { ...values, name: host } }));
    setProject(row);
    setLastProjectId(row.id);
    await saveWorkspace({ mode });
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    void busy(async () => {
      if (seo) await addSite();
      else {
        const input = parseListing(listing);
        if (!input)
          throw new Error(
            "Paste a Google Play or App Store link, Android package or numeric Apple ID.",
          );
        const saved = await requestLab<{ title: string; id: number }>(
          "/api/aso/tracked",
          { ...input, country: getIsoCountryCode(market).toLowerCase() },
        );
        await saveWorkspace({ mode, selected_app: saved.id });
        setApp(saved);
      }
      go(2);
    });
  }
  function finish() {
    void busy(async () => {
      await saveWorkspace({ mode, onboarded: true });
      location.assign(seo ? (active ? "/p/" + active.id : "/") : "/aso");
    });
  }
  return (
    <div className="lab-page">
      <LabHeader />
      <main className="lab-welcome">
        <ol className="lab-steps">
          {stages.map((name, i) => (
            <li
              key={name}
              data-complete={i < step}
              aria-current={i === step ? "step" : undefined}
            >
              <span>
                {i < step ? <CheckIcon size={14} aria-hidden /> : i + 1}
              </span>
              {name}
            </li>
          ))}
        </ol>
        <section className="lab-card lab-stage">
          {step === 0 && (
            <>
              <div className="lab-intro">
                <img src="/mark.svg" alt="" width="52" height="52" />
                <div>
                  <h1>Welcome to OpenRankLab</h1>
                  <p>One dashboard. SEO &amp; ASO. Fully self-hosted.</p>
                </div>
              </div>
              <p>
                Where would you like to start? You can switch workspaces at any
                time.
              </p>
              <div className="lab-choices">
                <button
                  type="button"
                  aria-pressed={seo}
                  onClick={() => choose("seo")}
                >
                  <GlobeIcon aria-hidden />
                  <strong>Website SEO</strong>
                  <span>
                    Audit a site, explore search queries and understand visits.
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={!seo}
                  onClick={() => choose("aso")}
                >
                  <DeviceMobileIcon aria-hidden />
                  <strong>Mobile App ASO</strong>
                  <span>
                    Track store rankings, reviews, competitors and listing
                    quality.
                  </span>
                </button>
              </div>
              <div className="lab-actions">
                <button className="lab-btn" disabled={pending} onClick={finish}>
                  Skip setup
                </button>
                <button className="lab-btn lab-primary" onClick={() => go(1)}>
                  Get started <ArrowRightIcon size={17} aria-hidden />
                </button>
              </div>
            </>
          )}
          {step === 1 && (
            <form onSubmit={submit} className="lab-stack">
              <h1>{seo ? "Add your website" : "Add a mobile app"}</h1>
              <p>
                {seo
                  ? "A first audit will check public pages. You can connect Google later."
                  : "Choose a public listing. You don’t need an Apple or Google developer account."}
              </p>
              <label className="lab-field">
                {seo ? "Website URL" : "Store URL or app ID"}
                <input
                  name="target"
                  autoComplete="off"
                  type="text"
                  maxLength={512}
                  required
                  value={seo ? site : listing}
                  onChange={(e) =>
                    (seo ? enterSite : enterListing)(e.target.value)
                  }
                  placeholder={
                    seo ? "https://example.com" : "com.example.app or 284882215"
                  }
                />
              </label>
              {!seo && (
                <div className="lab-example">
                  Try Facebook on{" "}
                  <button
                    type="button"
                    onClick={() => enterListing("284882215")}
                  >
                    iOS
                  </button>{" "}
                  or{" "}
                  <button
                    type="button"
                    onClick={() => enterListing("com.facebook.katana")}
                  >
                    Android
                  </button>
                  .
                </div>
              )}
              <label className="lab-field">
                {seo ? "Default market" : "Store country"}
                <select
                  value={market}
                  onChange={(e) => setMarket(Number(e.target.value))}
                >
                  {LOCATION_OPTIONS.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="lab-actions">
                <button
                  type="button"
                  className="lab-btn"
                  disabled={pending}
                  onClick={() =>
                    void busy(async () => {
                      await saveWorkspace({ mode });
                      go(2);
                    })
                  }
                >
                  Skip for now
                </button>
                <button className="lab-btn lab-primary" disabled={pending}>
                  {pending ? "Checking…" : seo ? "Add website" : "Track app"}
                </button>
              </div>
            </form>
          )}
          {step === 2 && (
            <>
              <h1>Configure integrations</h1>
              <p>
                {seo
                  ? "Connect the services you already use or follow a guided setup. Each service is optional."
                  : "Public app data is ready to use. Google reporting and paid SEO providers are optional."}
              </p>
              <IntegrationLinks
                seo={seo}
                setup={setup}
                projectId={active?.id}
              />
              <div className="lab-actions">
                <button className="lab-btn" onClick={() => go(3)}>
                  Skip for now
                </button>
                <button className="lab-btn lab-primary" onClick={() => go(3)}>
                  Continue <ArrowRightIcon size={17} />
                </button>
              </div>
            </>
          )}
          {step === 3 && (
            <>
              <div className="lab-success">
                <CheckIcon aria-hidden />
              </div>
              <h1>Your workspace is ready</h1>
              <p>
                {target ? (
                  <>
                    <strong>{target}</strong> is saved.{" "}
                  </>
                ) : null}
                {seo
                  ? "Open your dashboard to review site health or add a website when you’re ready."
                  : "Explore public store listings and add keywords to start collecting rank history."}
              </p>
              <div className="lab-actions">
                <button
                  onClick={finish}
                  className="lab-btn lab-primary"
                  disabled={pending}
                >
                  Start analyzing <ArrowRightIcon size={17} />
                </button>
              </div>
            </>
          )}
          {error && (
            <p role="alert" className="lab-error">
              {error}
            </p>
          )}
        </section>
        <footer>
          {step > 0 && (
            <button
              disabled={pending}
              onClick={() => {
                go(step - 1);
                setError("");
              }}
            >
              ← Back
            </button>
          )}
          <span>Your own installation · Only you have access</span>
        </footer>
      </main>
    </div>
  );
}
