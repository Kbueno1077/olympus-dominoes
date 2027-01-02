"use client";

type ReleaseLink = {
  id: string;
  label: string;
};

export default function ReleaseNavigation({
  releases,
}: {
  releases: ReleaseLink[];
}) {
  return (
    <nav
      aria-label="Release versions"
      className="lg:sticky lg:top-[calc(var(--app-header-height,64px)+1.5rem)] lg:col-start-1 lg:row-start-2 lg:self-start"
    >
      <details className="group rounded-lg border border-solid border-[rgb(var(--border))] bg-surface lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-primary [&::-webkit-details-marker]:hidden">
          Jump to version
          <span
            aria-hidden="true"
            className="mr-1 size-2 -translate-y-0.5 rotate-45 border-0 border-b border-r border-solid group-open:translate-y-0.5 group-open:rotate-[225deg]"
          />
        </summary>
        <ul className="m-0 max-h-64 list-none overflow-y-auto border-0 border-t border-solid border-[rgb(var(--border))] p-2">
          {releases.map(({ id, label }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                onClick={(event) => {
                  const menu = event.currentTarget.closest("details");
                  if (menu) menu.open = false;
                }}
                className="block rounded px-2 py-2 text-sm text-text no-underline hover:bg-primary/[0.08] hover:text-primary"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </details>

      <div className="hidden lg:block">
        <p className="m-0 mb-3 text-sm font-semibold text-primary">Versions</p>
        <ul className="m-0 max-h-[calc(100dvh-var(--app-header-height,64px)-5.5rem)] list-none overflow-y-auto border-0 border-l border-solid border-[rgb(var(--border))] p-0">
          {releases.map(({ id, label }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="block rounded-r px-3 py-1.5 text-sm tabular-nums text-muted no-underline hover:bg-primary/[0.08] hover:text-primary focus-visible:outline-offset-[-2px]"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
