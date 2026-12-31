import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { tregRecovery } from "./PaidSearchActions";

it("offers the right Treg recovery without initiating a paid request", () => {
  expect(
    renderToStaticMarkup(tregRecovery("DATAFORSEO_AUTH_FAILED")),
  ).toContain('href="/integrations?setup=treg"');
  expect(renderToStaticMarkup(tregRecovery("TREG_NO_CREDIT"))).toContain(
    'href="https://treg.to/app#orgs/billing"',
  );
  expect(renderToStaticMarkup(tregRecovery("TREG_UNAVAILABLE"))).toContain(
    'href="https://treg.to/catalog"',
  );
  expect(tregRecovery("RATE_LIMITED")).toBeNull();
});
