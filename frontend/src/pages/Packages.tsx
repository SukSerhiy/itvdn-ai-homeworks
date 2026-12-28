import {
  Link,
  useSearch,
  useParams,
  useNavigate,
} from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Box, Search } from "lucide-react";
import { packagesApi, type Details, type Results } from "../lib/packages";

const card =
  "rounded-xl border border-line bg-white p-5 [overflow-wrap:anywhere]";
const button =
  "cursor-pointer rounded-lg bg-accent px-4 py-2 font-semibold text-white hover:bg-indigo-800";
function Failure({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <p role="alert" className={card}>
      {error.message}{" "}
      <button className="text-accent underline" onClick={() => retry()}>
        Retry
      </button>
    </p>
  );
}
export function Packages() {
  const { q = "", page = 1 } = useSearch({ from: "/packages" });
  const navigate = useNavigate();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ["packages", q, page],
    enabled: !!q,
    retry: false,
    queryFn: ({ signal }) =>
      packagesApi<Results>(
        "?" + new URLSearchParams({ q, page: String(page) }),
        signal,
      ),
  });
  return (
    <section className="space-y-5">
      <h1 className="text-4xl font-bold tracking-tight">Packages</h1>
      <form
        key={q}
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const value = String(
            new FormData(e.currentTarget).get("query"),
          ).trim();
          if (value && value === q && page === 1) {
            void refetch();
            return;
          }
          void navigate({ to: "/packages", search: { q: value, page: 1 } });
        }}
      >
        <label className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-line bg-white px-4 focus-within:border-accent">
          <Search size={20} />
          <input
            className="w-full min-w-0"
            name="query"
            type="search"
            defaultValue={q}
            maxLength={214}
            aria-label="Package name or keywords"
            placeholder="Name or keywords"
          />
        </label>
        <button className={button}>Search</button>
      </form>
      {!q ? (
        <p className="text-muted">
          Enter a package name or keywords to search npm.
        </p>
      ) : error ? (
        <Failure error={error} retry={refetch} />
      ) : isPending ? (
        <p role="status">Searching npm…</p>
      ) : (
        <>
          {!data.items.length && <p>No packages found.</p>}
          <ul className="space-y-3">
            {data.items.map((item) => (
              <li key={item.name}>
                <Link
                  to="/packages/$name"
                  params={{ name: item.name }}
                  className={card + " block hover:border-accent"}
                >
                  <span className="mr-3 text-lg font-bold text-accent">
                    {item.name}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-1 text-sm">
                    {item.version ?? "Unavailable"}
                  </span>
                  <p className="mt-2 text-muted">
                    {item.description ?? "Unavailable"}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
          {(page > 1 || data.more) && (
            <nav
              aria-label="Results"
              className="flex items-center justify-center gap-4"
            >
              {page > 1 && (
                <Link
                  className={button}
                  to="/packages"
                  search={{ q, page: page - 1 }}
                >
                  Previous
                </Link>
              )}
              Page {page}
              {data.more && (
                <Link
                  className={button}
                  to="/packages"
                  search={{ q, page: page + 1 }}
                >
                  Next
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </section>
  );
}
const date = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleString() : "Unavailable";
export function PackageDetails() {
  const { name } = useParams({ from: "/packages/$name" });
  const { data, error, isPending, refetch, isFetching } = useQuery({
    queryKey: ["package", name],
    retry: false,
    queryFn: ({ signal }) =>
      packagesApi<Details>("/details?" + new URLSearchParams({ name }), signal),
  });
  const v = data?.version;
  return (
    <section className="space-y-5 [overflow-wrap:anywhere]">
      <h1 className="text-sm font-semibold text-muted">Package Details</h1>
      {error ? (
        <Failure error={error} retry={refetch} />
      ) : isPending ? (
        <p role="status">Loading package…</p>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <Box className="size-14 shrink-0 rounded-xl bg-indigo-100 p-3 text-accent" />
            <div>
              <h2 className="text-3xl font-bold">{data.name}</h2>
              <p className="text-muted">{data.description ?? "Unavailable"}</p>
            </div>
          </div>
          {data.stale && (
            <p role="alert" className="rounded-lg bg-amber-100 p-4">
              Stale data. npm Registry is unavailable.{" "}
              <button
                disabled={isFetching}
                className="underline"
                onClick={() => refetch()}
              >
                Retry
              </button>
            </p>
          )}
          {v?.deprecated && (
            <p className="rounded-lg bg-orange-100 p-4">
              Deprecated — {v.deprecated}
            </p>
          )}
          <dl className={card + " grid gap-4 sm:grid-cols-2 lg:grid-cols-4"}>
            {[
              ["Latest version", data.latest],
              ["License", v?.license],
              ["Registry", "npm Registry"],
              ["Last updated", date(data.fetchedAt)],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="font-semibold">{value ?? "Unavailable"}</dd>
              </div>
            ))}
          </dl>
          <div className="grid gap-5 md:grid-cols-2">
            <div className={card + " space-y-4"}>
              <h3 className="text-xl font-bold">Publication dates</h3>
              <p>First published · {date(data.created)}</p>
              <p>Latest tag · {date(v?.published)}</p>
              {Object.entries({
                Documentation: data.homepage,
                Repository: data.repository,
              }).map(([label, url]) => (
                <p key={label}>
                  {url ? (
                    <a
                      className="font-semibold text-accent underline"
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {label} ↗
                    </a>
                  ) : (
                    label + " · Unavailable"
                  )}
                </p>
              ))}
            </div>
            <div className={card}>
              <h3 className="mb-3 text-xl font-bold">Direct dependencies</h3>
              {!v ? (
                "Unavailable"
              ) : !Object.keys(v.dependencies).length ? (
                "No direct dependencies"
              ) : (
                <ul className="divide-y divide-line">
                  {Object.entries(v.dependencies).map(([dep, range]) => (
                    <li key={dep} className="flex justify-between gap-3 py-3">
                      <span>{dep}</span>
                      <code className="rounded bg-slate-100 px-2">{range}</code>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
