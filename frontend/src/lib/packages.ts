type Summary = {
  name: string;
  version: string | null;
  description: string | null;
};
export type Results = { items: Summary[]; more: boolean };
export type Details = {
  name: string;
  description: string | null;
  latest: string | null;
  created: string | null;
  homepage: string | null;
  repository: string | null;
  fetchedAt: string;
  stale: boolean;
  version: {
    published: string | null;
    license: string | null;
    deprecated: string | null;
    dependencies: Record<string, string>;
  } | null;
};
export async function packagesApi<T>(
  path: string,
  signal: AbortSignal,
): Promise<T> {
  const response = await fetch("/api/packages" + path, { signal });
  if (!response.ok)
    throw new Error(
      response.status === 404 && path.startsWith("/details?")
        ? "Package not found"
        : response.status === 400
          ? "Invalid package query"
          : "Unable to load npm data.",
    );
  return response.json();
}
