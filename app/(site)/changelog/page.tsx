import type { Metadata } from "next";
import Link from "next/link";
import { APP_UI_SIGNATURE, WRITING_APP_VERSION } from "@/lib/analytics/dbMeta";
import { SCHEMA_VERSION } from "@/lib/analytics/schemaVersion";
import { CHANGELOG } from "@/lib/changelog/releases";
import ReleaseNavigation from "./ReleaseNavigation";

export const metadata: Metadata = {
  title: "Changelog | Olympus Dominoes",
  description:
    "Release notes for the Olympus Dominoes companion website — what changed in each version.",
};

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

const releases = CHANGELOG.map((release) => {
  const isUnreleased = release.version === "unreleased";
  return {
    ...release,
    id: isUnreleased ? "unreleased" : `v${release.version}`,
    label: isUnreleased ? "Unreleased" : `v${release.version}`,
    schema: release.schema ?? (isUnreleased ? SCHEMA_VERSION : null),
    dateLabel:
      release.version === WRITING_APP_VERSION ? formatDate(release.date) : null,
  };
});

export default function ChangelogPage() {
  return (
    <article
      aria-labelledby="changelog-title"
      className="mx-auto grid w-full max-w-[60rem] gap-y-6 px-4 pb-10 pt-6 text-text sm:px-8 sm:pt-10 lg:grid-cols-[9rem_minmax(0,1fr)] lg:gap-x-10"
    >
      <header className="border-0 border-b border-solid border-[rgb(var(--border))] pb-5 lg:col-start-2">
        <Link
          href="/"
          transitionTypes={["nav-back"]}
          className="inline-flex text-sm font-medium text-primary no-underline underline-offset-4 hover:underline"
        >
          ← Olympus Dominoes
        </Link>
        <h1
          id="changelog-title"
          className="mb-2 mt-3 font-serif text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl"
        >
          Changelog
        </h1>
        <p className="m-0 max-w-prose leading-relaxed text-muted">
          What changed for you on the companion website — new features, UI
          tweaks, and removals — version by version.
        </p>
        <p className="mb-0 mt-3 text-xs font-medium text-muted">
          {APP_UI_SIGNATURE} · schema {SCHEMA_VERSION}
        </p>
      </header>

      <ReleaseNavigation
        releases={releases.map(({ id, label }) => ({ id, label }))}
      />

      <div className="min-w-0 lg:col-start-2 lg:row-start-2">
        <ol role="list" className="m-0 list-none p-0">
          {releases.map((release) => (
            <li
              key={release.id}
              className="border-0 border-b border-solid border-[rgb(var(--border))] py-6 first:pt-0"
            >
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2
                  id={release.id}
                  tabIndex={-1}
                  className="m-0 scroll-mt-[calc(var(--app-header-height,64px)+1.5rem)] font-serif text-2xl font-bold tracking-tight target:text-primary"
                >
                  {release.label}
                </h2>
                {release.dateLabel && (
                  <time
                    dateTime={release.date ?? undefined}
                    className="text-sm text-muted"
                  >
                    {release.dateLabel}
                  </time>
                )}
                {release.schema != null && (
                  <span className="text-xs text-muted">schema {release.schema}</span>
                )}
              </div>
              <p className="mb-2 mt-3 font-medium leading-relaxed text-text">
                {release.summary}
              </p>
              <ul className="m-0 list-disc space-y-1.5 pl-5 leading-relaxed text-muted marker:text-primary">
                {release.highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>

        <p className="m-0 pt-5 text-sm text-muted">
          Release notes start at 4.1.0 (August 2026). Earlier updates were not
          numbered the same way.
        </p>
      </div>
    </article>
  );
}
