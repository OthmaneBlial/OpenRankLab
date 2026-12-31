import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowUpRightIcon,
  GithubLogoIcon,
  PlugsIcon,
  BookOpenIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Panel } from "@/client/components/optic";
import { WorkspacePage } from "@/client/features/settings/optic/layout";
import { PROJECT_URL } from "@/client/lib/support";
import { pageHead } from "@/client/lib/pageHead";

export const Route = createFileRoute("/_app/support")({
  head: () => pageHead("Help & Community"),
  component: SupportPage,
});

function SupportPage() {
  return (
    <WorkspacePage
      title="Help & Community"
      description="Set up your installation, troubleshoot connections or report a problem with OpenRankLab."
    >
      <div className="o-ws-channels">
        <Channel
          icon={<PlugsIcon aria-hidden />}
          title="Integrations"
          description="Check Google access, connect a Treg team or configure another provider."
          href="/integrations"
          cta="Manage connections"
        />
        <Channel
          icon={<BookOpenIcon aria-hidden />}
          title="Setup guide"
          description="Follow an example from your first project to your first report."
          href={`${PROJECT_URL}#choose-your-integrations`}
          cta="Read the guide"
        />
        <Channel
          icon={<GithubLogoIcon aria-hidden />}
          title="GitHub Issues"
          description="Use a neutral example. Remove domains, account details and keys before sharing."
          href={`${PROJECT_URL}/issues`}
          cta="Open an issue"
        />
      </div>
    </WorkspacePage>
  );
}

/** One way to reach us: what it's for, then the one action. */
function Channel({
  icon,
  title,
  description,
  href,
  cta,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  href: string;
  cta: string;
}) {
  return (
    <Panel className="o-ws-channel" as="article">
      <span className="o-ws-channel-ic">{icon}</span>
      <h2 className="o-panel-title">{title}</h2>
      <p>{description}</p>
      <div className="o-ws-channel-act">
        <a
          className="o-btn o-btn-secondary"
          href={href}
          target="_blank"
          rel="noreferrer"
        >
          {cta}
          <ArrowUpRightIcon aria-hidden />
        </a>
      </div>
    </Panel>
  );
}
