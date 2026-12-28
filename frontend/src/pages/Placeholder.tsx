import { Link, useMatches } from "@tanstack/react-router";
export function Placeholder() {
  const data = useMatches().at(-1)?.staticData;
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight md:text-[40px] md:leading-tight">
        {data?.title}
      </h1>
      <p className="mt-1 text-lg text-muted">{data?.description}</p>
    </>
  );
}
export function NotFound() {
  return (
    <>
      <h1 className="mb-4 text-3xl font-bold">404 — Page not found</h1>
      <Link className="text-accent underline" to="/">
        Back to Dashboard
      </Link>
    </>
  );
}
