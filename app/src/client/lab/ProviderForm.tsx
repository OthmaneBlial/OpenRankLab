import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowSquareOutIcon } from "@phosphor-icons/react";
import { providers, type Provider, type LabStatus } from "@/shared/lab";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { labQuery, requestLab } from "./api";
import { Assistant } from "./SetupGuide";

const choices: Record<string, string[]> = {
  GOOGLE_PUBLISHING: ["unknown", "testing", "production", "internal"],
  SERP_PROVIDER: ["treg", "cloro"],
};
export function ProviderForm({
  id,
  lab,
  site,
}: {
  id: Provider;
  lab: LabStatus;
  site: string;
}) {
  const config = providers[id];
  const { configured, managed, revision, verified } = lab.providers[id];
  const [editing, edit] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{
    error: boolean;
    text: string;
    checked?: number;
  }>();
  const tested = configured && result?.checked === revision;
  const connected = verified || (tested && !result.error && id !== "google");
  let badge = connected
    ? "Connected"
    : managed
      ? "Server managed"
      : configured
        ? "Saved"
        : "Not configured";
  if (tested && (result.error || !connected)) {
    badge = result.error
      ? "Check failed"
      : id === "google"
        ? "Format checked"
        : "Connected";
  }
  const query = useQueryClient();
  async function run(
    action: "test" | "save" | "remove",
    form?: HTMLFormElement,
  ) {
    if (
      action === "remove" &&
      !confirm(
        "Remove saved " +
          config.name +
          " credentials? Related features will stop updating.",
      )
    )
      return;
    if (
      action === "test" &&
      id === "maps" &&
      !confirm(
        "This test requests a Google Maps tile session. Continue only if you have approved billing for this API.",
      )
    )
      return;
    if (
      configured &&
      action === "save" &&
      !confirm(
        "Save changes to " +
          config.name +
          "? Leave the secret blank to keep it.",
      )
    )
      return;
    setPending(true);
    setResult(undefined);
    const checked = action === "test" ? revision : undefined;
    try {
      const values: Record<string, string> = {};
      if (form)
        new FormData(form).forEach((value, k) => {
          if (typeof value === "string" && value.trim())
            values[k] = value.trim();
        });
      if (
        id === "google" &&
        configured &&
        values.GOOGLE_CLIENT_ID &&
        !values.GOOGLE_CLIENT_SECRET
      )
        throw new Error(
          "When changing the client ID, also provide its new secret.",
        );
      const response = await requestLab<{ message: string }>(
        "/api/lab/providers",
        { provider: id, action, revision, values },
      );
      if (action !== "test") {
        form?.reset();
        edit(false);
        await query.invalidateQueries({ queryKey: labQuery.queryKey });
        await query.invalidateQueries({
          predicate: (q) =>
            /^gsc|^ga4|^google|^treg|^seoApi/i.test(String(q.queryKey[0])),
        });
      }
      setResult({ checked, error: false, text: response.message });
    } catch (error) {
      setResult({ checked, error: true, text: getStandardErrorMessage(error) });
    } finally {
      if (action === "test")
        await query.invalidateQueries({ queryKey: labQuery.queryKey });
      setPending(false);
    }
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void run("save", e.currentTarget);
  }
  return (
    <section className="lab-stack">
      <div className="lab-title">
        <h3>
          {id === "google" ? "OAuth credentials" : "Provider credentials"}
        </h3>
        <span
          data-ready={connected && !(tested && result.error)}
          className="lab-badge"
        >
          {badge}
        </span>
      </div>
      {id === "treg" ? (
        <ol className="lab-instructions">
          <li>
            <a
              className="lab-external"
              href={config.link}
              target="_blank"
              rel="noreferrer"
            >
              Open Treg billing <ArrowSquareOutIcon size={15} />
            </a>{" "}
            and check the USD balance for your team.
          </li>
          <li>
            <a
              className="lab-external"
              href="https://treg.to/app#orgs/keys"
              target="_blank"
              rel="noreferrer"
            >
              Manage API keys <ArrowSquareOutIcon size={15} />
            </a>{" "}
            for the same team. Create a token named <strong>OpenRankLab</strong>
            .
          </li>
          <li>
            Save the token here. Choose <strong>Test connection</strong> to
            compare the balance for free.
          </li>
        </ol>
      ) : (
        <>
          <p>{config.setup}</p>
          <div className="lab-actions">
            <a
              className="lab-external"
              href={config.link}
              target="_blank"
              rel="noreferrer"
            >
              Open {config.name} <ArrowSquareOutIcon size={15} />
            </a>
          </div>
        </>
      )}
      {id !== "google" && <Assistant id={id} site={site} origin={lab.origin} />}
      {!managed && (!configured || editing) && (
        <form onSubmit={save} autoComplete="off" className="lab-stack">
          {Object.entries(config.fields).map(([field, label]) => {
            const isSecret = /SECRET|PASSWORD|TOKEN|API_KEY/i.test(field);
            const placeholder =
              field === "GOOGLE_CLIENT_ID"
                ? "Web application client ID"
                : field === "OPENROUTER_MODEL"
                  ? "openrouter/free"
                  : "";
            return (
              <label key={field} className="lab-field">
                {label}
                {choices[field] ? (
                  <select
                    name={field}
                    defaultValue={
                      field === "GOOGLE_PUBLISHING"
                        ? lab.publishing
                        : lab.searchProvider
                    }
                  >
                    {choices[field].map((choice) => (
                      <option value={choice} key={choice}>
                        {choice === "unknown"
                          ? "Not sure yet"
                          : choice === "production"
                            ? "In production"
                            : choice[0].toUpperCase() + choice.slice(1)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    autoComplete={isSecret ? "new-password" : "off"}
                    spellCheck="false"
                    name={field}
                    maxLength={2048}
                    type={isSecret ? "password" : "text"}
                    required={!configured}
                    placeholder={
                      configured
                        ? "Leave blank to keep saved value"
                        : placeholder
                    }
                  />
                )}
              </label>
            );
          })}
          {id === "google" && (
            <p>
              Publishing status is a reminder setting. You change the actual
              audience in Google Cloud.
            </p>
          )}
          <div className="lab-actions">
            {configured && (
              <button
                type="button"
                className="lab-btn"
                disabled={pending}
                onClick={() => edit(false)}
              >
                Cancel
              </button>
            )}
            <button
              className="lab-btn lab-primary"
              type="submit"
              disabled={pending}
            >
              {pending ? "Saving…" : "Save credentials"}
            </button>
          </div>
        </form>
      )}
      {configured && !editing && (
        <div className="lab-actions">
          <button
            type="button"
            disabled={pending}
            className="lab-btn lab-primary"
            onClick={() => void run("test")}
          >
            {pending ? "Checking…" : "Test connection"}
          </button>
          {!managed && (
            <>
              <button
                type="button"
                className="lab-btn"
                onClick={() => edit(true)}
                disabled={pending}
              >
                Edit
              </button>
              <button
                type="button"
                disabled={pending}
                className="lab-btn lab-danger"
                onClick={() => void run("remove")}
              >
                Remove
              </button>
            </>
          )}
        </div>
      )}
      {result && (
        <div
          role={result.error ? "alert" : "status"}
          className={result.error ? "lab-error" : "lab-note"}
        >
          {result.text}
        </div>
      )}
      <small>{config.pricing}</small>
    </section>
  );
}
