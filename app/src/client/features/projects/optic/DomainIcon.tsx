import { Favicon } from "@/client/components/optic/Favicon";
export function DomainIcon({
  domain,
  name,
}: {
  domain: string | null;
  name: string;
}) {
  return <Favicon domain={domain || name} />;
}
