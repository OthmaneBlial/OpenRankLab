import { queryOptions } from "@tanstack/react-query";
import type { LabStatus, Workspace } from "@/shared/lab";

export async function requestLab<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(
    path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (response.status === 401) {
    window.location.replace("/login");
    throw new Error("Your session expired. Sign in again.");
  }
  if (!response.ok) {
    const value: unknown = await response.json().catch(() => null);
    if (
      value &&
      typeof value === "object" &&
      "error" in value &&
      typeof value.error === "string"
    )
      throw new Error(value.error);
    throw new Error(
      "OpenRankLab could not finish this action. Retry in a moment.",
    );
  }
  return response.json<T>();
}
export const labQuery = queryOptions({
  queryKey: ["installation"],
  queryFn: () => requestLab<LabStatus>("/api/lab"),
  staleTime: 60_000,
  retry: 1,
});
export const saveWorkspace = (
  changes: Partial<Omit<Workspace, "onboarded">> & { onboarded?: true },
) => requestLab<{ ok: true }>("/api/lab/workspace", changes);
