import { CheckCircleIcon, KeyIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import {
  googleConnectionOptions,
  type GoogleProvider,
} from "@/client/features/integrations/googleProviders";
import type { Provider } from "@/shared/lab";
import { labQuery } from "./api";

function Validated() {
  return (
    <CheckCircleIcon
      className="lab-checked"
      weight="fill"
      size={19}
      role="img"
      aria-label="Connected"
    />
  );
}

export function IntegrationMark({
  id,
  projectId,
}: {
  id: Provider | GoogleProvider;
  projectId?: string;
}) {
  const { data } = useQuery(labQuery);
  if (!data) return null;
  if (id === "ga4" || id === "gsc") {
    const provider =
      id === "ga4" ? "google-analytics" : "google-search-console";
    const active = data.grants.some(
      (g) =>
        g.provider === provider &&
        g.canRefresh &&
        (g.expires === null || g.expires > Date.now()),
    );
    return projectId && active ? (
      <PropertyMark provider={id} projectId={projectId} />
    ) : null;
  }
  const status = data.providers[id];
  if (!status.configured) return null;
  return status.verified ? (
    <Validated />
  ) : (
    <KeyIcon size={16} role="img" aria-label="Credentials saved" />
  );
}

function PropertyMark({
  provider,
  projectId,
}: {
  provider: GoogleProvider;
  projectId: string;
}) {
  const { data } = useQuery(googleConnectionOptions(provider, projectId));
  return data?.connected && data.googleOAuthConfigured ? <Validated /> : null;
}
