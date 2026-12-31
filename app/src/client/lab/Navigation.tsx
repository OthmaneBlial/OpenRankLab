import { OpticFinish } from "@/client/features/optic/OpticFinish";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import {
  GlobeIcon,
  ArrowRightIcon,
  ChartLineUpIcon,
  GearSixIcon,
  MoonIcon,
  SunIcon,
  MonitorIcon,
  SignOutIcon,
  PlugsConnectedIcon,
} from "@phosphor-icons/react";
import { useThemePreference } from "@/client/lib/theme";
import { grantNotice } from "@/shared/setup";
import { IntegrationMark } from "./IntegrationMark";
import { labQuery, saveWorkspace } from "./api";

export function ThemeButton() {
  const { themePreference, setThemePreference } = useThemePreference();
  const next =
    themePreference === "system"
      ? "dark"
      : themePreference === "dark"
        ? "light"
        : "system";
  const Icon =
    themePreference === "system"
      ? MonitorIcon
      : themePreference === "dark"
        ? MoonIcon
        : SunIcon;
  return (
    <button
      className="lab-icon"
      type="button"
      onClick={() => setThemePreference(next)}
      aria-label={`Theme: ${themePreference}. Switch to ${next}`}
      title={`Switch to ${next} theme`}
    >
      <Icon size={17} aria-hidden />
    </button>
  );
}
export function SignOut() {
  return (
    <form method="post" action="/logout">
      <button
        type="submit"
        className="lab-icon"
        aria-label="Sign out"
        title="Sign out"
      >
        <SignOutIcon size={17} aria-hidden />
      </button>
    </form>
  );
}
export function ModeSwitcher({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={compact ? "lab-modes lab-mini" : "lab-modes"}
      role="group"
      aria-label="Workspace"
    >
      <a aria-label="Website SEO" href="/" aria-current="true">
        {compact ? "SEO" : "Website SEO"}
      </a>
      <a aria-label="Mobile App ASO" href="/aso">
        {compact ? "ASO" : "App ASO"}
      </a>
    </div>
  );
}
export function SetupLinks({ projectId }: { projectId: string | null }) {
  const { data } = useQuery(labQuery);
  const attention = data?.grants.some((g) => grantNotice(g, data.publishing));
  const setup = projectId
    ? "/integrations?site=" + encodeURIComponent(projectId)
    : "/integrations";
  return (
    <div className="lab-tools">
      <a href={setup} className="lab-setup">
        <PlugsConnectedIcon size={17} aria-hidden />
        Integrations
        {attention && (
          <span aria-label="Check Google access" className="lab-dot" />
        )}
      </a>
      <ThemeButton />
      <SignOut />
    </div>
  );
}
export function RestorePreferences({
  dashboard = false,
}: {
  dashboard?: boolean;
}) {
  const { data } = useQuery(labQuery);
  const { setThemePreference } = useThemePreference();
  const theme = data?.workspace.theme;
  useEffect(() => {
    if (theme) setThemePreference(theme, false);
  }, [theme, setThemePreference]);
  useEffect(() => {
    if (dashboard && data?.workspace.mode === "aso")
      void saveWorkspace({ mode: "seo" }).catch(() => {});
  }, [dashboard, data?.workspace.mode]);
  return null;
}
export function LabHeader({ back }: { back?: string }) {
  return (
    <header className="lab-header">
      <a href="/" className="lab-brand">
        <img src="/mark.svg" alt="" width="28" height="28" />
        OpenRankLab
      </a>
      <div className="lab-tools">
        {back && (
          <a href={back} className="lab-setup">
            <GearSixIcon size={17} aria-hidden />{" "}
            {back === "/" ? "Dashboard" : "Continue setup"}
          </a>
        )}
        <ThemeButton />
        <SignOut />
      </div>
      <OpticFinish />
      <RestorePreferences />
    </header>
  );
}

const links = [
  [
    "gsc",
    GlobeIcon,
    "Google Search Console",
    "See which searches bring visitors to your site.",
  ],
  [
    "ga4",
    ChartLineUpIcon,
    "Google Analytics 4",
    "Measure visits, engagement and key events.",
  ],
  [
    "treg",
    PlugsConnectedIcon,
    "Treg",
    "Check your balance for keyword and backlink research.",
  ],
  ["", PlugsConnectedIcon, "All integrations", "Google Cloud, Treg and more."],
] as const;
export function IntegrationLinks({
  seo,
  setup,
  projectId,
}: {
  seo: boolean;
  projectId?: string;
  setup: string;
}) {
  return (
    <div className="lab-links">
      {links.map(
        ([key, Icon, name, description]) =>
          (seo || !key) && (
            <a key={name} href={setup + (key ? "&setup=" + key : "")}>
              <Icon aria-hidden />
              <span>
                <strong>{name}</strong>
                <small>{description}</small>
              </span>
              {key ? (
                <IntegrationMark id={key} projectId={projectId} />
              ) : (
                <ArrowRightIcon aria-hidden />
              )}
            </a>
          ),
      )}
    </div>
  );
}
