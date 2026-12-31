import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ArrowClockwiseIcon,
  CheckCircleIcon,
  ArrowRightIcon,
} from "@phosphor-icons/react";
import { labQuery } from "@/client/lab/api";
import { LabHeader } from "@/client/lab/Navigation";
import { ProviderForm } from "@/client/lab/ProviderForm";
import { Redirects, SetupGuide } from "@/client/lab/SetupGuide";
import {
  getLastProjectId,
  setLastProjectId,
} from "@/client/lib/active-project";
import { rememberLastProject } from "@/serverFunctions/projects";
import { projectsQueryOptions } from "@/client/features/projects/projectQueries";
import { GoogleConnectionCard } from "@/client/features/integrations/GoogleConnectionCard";
import {
  googleConnectionOptions,
  googleProviders,
} from "@/client/features/integrations/googleProviders";
import { startGoogleLink } from "@/client/features/integrations/startGoogleLink";
import { pageHead } from "@/client/lib/pageHead";
import type { GoogleLinkProvider } from "@/shared/google-link";
import {
  providerIds,
  providers,
  type Provider,
  type LabStatus,
} from "@/shared/lab";
import { grantNotice } from "@/shared/setup";

export const Route = createFileRoute("/integrations")({
  component: Integrations,
  head: () => pageHead("Integrations"),
});
type Section = Provider | GoogleLinkProvider;
const menu: Section[] = [
  "google",
  "gsc",
  "ga4",
  ...providerIds.filter((id) => id !== "google"),
];
const title = (id: Section) =>
  id === "gsc"
    ? "Search Console"
    : id === "ga4"
      ? "Google Analytics 4"
      : providers[id].name;
function Integrations() {
  const params = new URLSearchParams(location.search);
  const id = menu.find((name) => params.get("setup") === name) ?? "google";
  const onboarding = params.has("onboarding");
  const selected = params.get("site") ?? getLastProjectId();
  const lab = useQuery(labQuery);
  const sites = useQuery(projectsQueryOptions());
  const project = sites.data?.find((p) => p.id === selected) ?? sites.data?.[0];
  function url(tab: Section, site = project?.id) {
    const search = new URLSearchParams({ setup: tab });
    if (site) search.set("site", site);
    if (onboarding) search.set("onboarding", "1");
    return "/integrations?" + search.toString();
  }
  const back = onboarding ? "/welcome?step=3" : "/";
  const info = lab.data;
  const googleReport = id === "gsc" || id === "ga4";
  const site = project?.domain ?? "";
  return (
    <div className="lab-page">
      <LabHeader back={back} />
      <main className="lab-hub">
        <div className="lab-title">
          <div>
            <h1>Integrations</h1>
            <p>
              Choose the services you want to use. Your keys stay on your
              server.
            </p>
          </div>
          {project && (
            <label className="lab-field">
              Website project
              <select
                value={project.id}
                onChange={(e) => {
                  const projectId = e.target.value;
                  setLastProjectId(projectId);
                  void rememberLastProject({ data: { projectId } })
                    .catch(() => undefined)
                    .then(() => location.assign(url(id, projectId)));
                }}
              >
                {sites.data?.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.domain ?? item.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div className="lab-columns">
          <nav className="lab-nav" aria-label="Integrations">
            {menu.map((item) => (
              <a
                href={url(item)}
                key={item}
                aria-current={item === id ? "page" : undefined}
              >
                {title(item)}
                {item !== "gsc" &&
                  item !== "ga4" &&
                  info?.providers[item].configured && (
                    <CheckCircleIcon size={16} aria-label="Configured" />
                  )}
              </a>
            ))}
            {project && (
              <a href={`/p/${project.id}/settings/integrations`}>
                More analytics &amp; site tools <ArrowRightIcon size={15} />
              </a>
            )}
            <a href="/welcome">
              Setup wizard <ArrowRightIcon size={15} />
            </a>
          </nav>
          <article className="lab-card lab-stack" key={id}>
            <h2>{title(id)}</h2>
            {lab.isError ? (
              <p role="alert" className="lab-error">
                Unable to read settings.{" "}
                <button onClick={() => void lab.refetch()}>Retry</button>
              </p>
            ) : !info ? (
              <p role="status">Reading settings…</p>
            ) : googleReport ? (
              <GoogleSetup
                id={id}
                site={site}
                projectId={project?.id}
                lab={info}
                clientUrl={url("google")}
              />
            ) : (
              <>
                <p>{providers[id].description}</p>
                {id === "google" && (
                  <>
                    <SetupGuide site={site} origin={info.origin} id="google" />
                    <Redirects origin={info.origin} />
                  </>
                )}
                <ProviderForm id={id} lab={info} site={site} />
                {id === "google" && (
                  <>
                    <Expiration lab={info} />
                    <div className="lab-actions">
                      <a className="lab-btn" href={url("gsc")}>
                        Search Console <ArrowRightIcon size={16} />
                      </a>
                      <a className="lab-btn" href={url("ga4")}>
                        Google Analytics 4 <ArrowRightIcon size={16} />
                      </a>
                    </div>
                  </>
                )}
              </>
            )}
            {sites.isError && (
              <p role="alert" className="lab-error">
                The website list could not load.{" "}
                <button onClick={() => void sites.refetch()}>Retry</button>
              </p>
            )}
            {onboarding && (
              <div>
                <a href={back}>Continue setup →</a>
              </div>
            )}
          </article>
        </div>
      </main>
    </div>
  );
}
function Expiration({ lab, id }: { lab: LabStatus; id?: GoogleLinkProvider }) {
  const grants = lab.grants.filter(
    (g) =>
      !id ||
      g.provider ===
        (id === "gsc" ? "google-search-console" : "google-analytics"),
  );
  const notices = [
    ...new Set(
      grants.map((g) => grantNotice(g, lab.publishing)).filter(Boolean),
    ),
  ];
  return (
    <div
      className="lab-note"
      data-warning={lab.publishing === "testing" || notices.length > 0}
    >
      <strong>Keep Google connected</strong>
      {notices.map((notice) => (
        <p key={notice}>{notice}</p>
      ))}
      <p>
        OpenRankLab refreshes access automatically. External apps in Testing
        normally need new consent after seven days. For lasting access, review{" "}
        <a
          href="https://console.cloud.google.com/auth/audience"
          target="_blank"
          rel="noreferrer"
        >
          Google Cloud → Audience
        </a>
        , meet any publishing requirements and reconnect after moving to
        production.
      </p>
    </div>
  );
}
function GoogleSetup({
  id,
  site,
  projectId,
  lab,
  clientUrl,
}: {
  id: GoogleLinkProvider;
  site: string;
  projectId?: string;
  lab: LabStatus;
  clientUrl: string;
}) {
  const ready = lab.providers.google.configured;
  return (
    <>
      <p>
        {id === "gsc"
          ? "Track the searches and pages that bring visitors from Google."
          : "Understand visits, engagement and key events from organic search."}
      </p>
      {!site && (
        <p className="lab-note">
          The guide uses example.com until you{" "}
          <a href="/welcome">add a website</a>. Use your own domain to verify
          ownership.
        </p>
      )}
      {!ready ? (
        <div className="lab-note">
          <strong>Set up Google Cloud first</strong>
          <p>
            Use your own OAuth client for this installation. You can connect an
            existing property after saving it.
          </p>
          <a className="lab-btn lab-primary" href={clientUrl}>
            Configure Google Cloud <ArrowRightIcon size={16} />
          </a>
        </div>
      ) : (
        projectId && <Property id={id} projectId={projectId} />
      )}
      <SetupGuide site={site} origin={lab.origin} id={id} />
      {ready && <Expiration lab={lab} id={id} />}
    </>
  );
}
function Property({
  id,
  projectId,
}: {
  id: GoogleLinkProvider;
  projectId: string;
}) {
  const config = googleProviders[id];
  const query = useQueryClient();
  const connection = useQuery(googleConnectionOptions(id, projectId));
  const [refreshing, refresh] = useState(false);
  async function reload() {
    refresh(true);
    try {
      await query.invalidateQueries({
        queryKey: [config.accountsKey, projectId],
      });
      await Promise.all(
        config
          .dependentKeys(projectId)
          .map((queryKey) => query.invalidateQueries({ queryKey })),
      );
      await connection.refetch();
      await query.invalidateQueries({ queryKey: labQuery.queryKey });
    } finally {
      refresh(false);
    }
  }
  return (
    <div className="lab-stack o-workspace">
      <GoogleConnectionCard provider={id} projectId={projectId} prominent />
      <div className="lab-actions">
        <button
          type="button"
          className="lab-btn"
          disabled={refreshing}
          onClick={() => void reload()}
        >
          <ArrowClockwiseIcon size={16} />
          {refreshing ? "Refreshing…" : "Refresh properties"}
        </button>
        {connection.data?.connected && (
          <>
            <button
              type="button"
              className="lab-btn"
              onClick={() => void startGoogleLink(id, location.href)}
            >
              Reconnect
            </button>
            <a className="lab-btn lab-primary" href={`/p/${projectId}`}>
              Open dashboard
            </a>
          </>
        )}
      </div>
    </div>
  );
}
