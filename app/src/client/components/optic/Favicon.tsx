// Render a local monogram. A third-party favicon service would receive the
// complete list of projects and competitors every time a dashboard opened.
export function Favicon({
  domain,
  letter,
}: {
  domain: string;
  letter?: string;
  size?: 32 | 64;
}) {
  const host = domain
    .replace(/^https?:\/\//i, "")
    .split("/")[0]
    .replace(/^www\./i, "");
  return (
    <span className="o-favi" aria-hidden>
      {letter ?? host.charAt(0).toUpperCase()}
    </span>
  );
}
