import { ArrowSquareOutIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { btnClass } from "@/client/components/optic";
import { GoogleGlyph } from "@/client/features/gsc/GoogleGlyph";
import { googleConnectionOptions } from "@/client/features/integrations/googleProviders";

export function SubmittedPagesLink({
  projectId,
  compact = false,
}: {
  projectId: string | null;
  compact?: boolean;
}) {
  const { data } = useQuery({
    ...googleConnectionOptions("gsc", projectId ?? ""),
    enabled: Boolean(projectId && import.meta.env.OPENSEO_SAVED_SEARCHES),
  });
  const site = data?.propertyDetail ?? data?.property;
  if (
    !import.meta.env.OPENSEO_SAVED_SEARCHES ||
    !projectId ||
    !data?.connected ||
    !site ||
    !/^(sc-domain:|https?:\/\/)/.test(site)
  )
    return null;

  const params = new URLSearchParams({
    resource_id: site,
    hl: "en",
    pages: "ALL_SUBMITTED_URLS",
  });
  return (
    <a
      href={`https://search.google.com/search-console/index?${params}`}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        btnClass("quiet", "sm"),
        compact ? "o-icon-btn" : "mt-1 w-full",
      )}
      title={`Search Console · Pages submitted to Google · ${site}`}
    >
      <GoogleGlyph className="size-4" />
      <span className={compact ? "sr-only" : undefined}>
        Pages submitted to Google
      </span>
      {!compact && <ArrowSquareOutIcon className="ml-auto" aria-hidden />}
    </a>
  );
}
