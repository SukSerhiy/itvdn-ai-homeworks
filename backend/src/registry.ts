import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { z } from "zod";

export const packageName = z
  .string()
  .max(214)
  .regex(/^(?:@[\w~-][\w.~-]*\/)?[\w~-][\w.~-]*$/);
const field = z.string().trim().min(1).nullable().catch(null);
const summary = z.object({
  name: packageName,
  description: field,
  version: field,
});
const results = z.object({
  objects: z.array(z.object({ package: summary })),
  total: z.number().int().nonnegative(),
});
const metadata = z.object({
  name: packageName,
  description: field,
  homepage: field,
  repository: z.unknown().optional(),
  "dist-tags": z.object({ latest: field }).optional(),
  versions: z.record(z.string(), z.unknown()),
  time: z.record(z.string(), z.unknown()).optional(),
});
const release = z.object({
  version: z.string(),
  license: field,
  deprecated: field,
  dependencies: z.record(packageName, z.string()).optional(),
  description: field,
  homepage: field,
  repository: z.unknown().optional(),
});
function link(value: unknown) {
  const raw =
    typeof value === "string"
      ? value
      : z.object({ url: z.string() }).safeParse(value).data?.url;
  if (!raw) return null;
  try {
    const url = new URL(
      raw.replace(/^git\+/, "").replace(/^git:\/\//, "https://"),
    );
    return ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}
function date(value: unknown) {
  return typeof value === "string" && Number.isFinite(Date.parse(value))
    ? new Date(value)
    : null;
}
export function normalize(input: unknown, name: string) {
  const p = metadata.parse(input);
  if (p.name !== name) throw Error("Unexpected package");
  const latest = p["dist-tags"]?.latest ?? null;
  const v =
    latest && Object.hasOwn(p.versions, latest)
      ? release.parse(p.versions[latest])
      : null;
  if (latest && v?.version !== latest) throw Error("Unexpected version");
  return {
    info: {
      name,
      latest,
      description: v?.description ?? p.description,
      homepage: link(v?.homepage) ?? link(p.homepage),
      repository: link(v?.repository) ?? link(p.repository),
      created: date(p.time?.created),
      fetchedAt: new Date(),
    },
    version: v
      ? {
          name,
          version: v.version,
          published: date(p.time?.[v.version]),
          license: v.license,
          deprecated: v.deprecated,
          dependencies: v.dependencies ?? {},
        }
      : null,
  };
}
// Count decoded bytes even when the registry streams compressed JSON.
export async function readRegistryJson(
  response: Response,
  limit = 32 * 1024 * 1024,
): Promise<unknown> {
  if (!response.body) throw Error("Missing registry body");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw Error("Registry response too large");
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}
@Injectable()
export class Registry {
  private async get<T>(path: string, parse: (value: unknown) => T) {
    try {
      const response = await fetch("https://registry.npmjs.org/" + path, {
        signal: AbortSignal.timeout(8000),
        redirect: "error",
      });
      if (!response.ok) {
        await response.body?.cancel();
        if (response.status === 404 && !path.startsWith("-/"))
          throw new NotFoundException("Package not found");
        throw Error();
      }
      return parse(await readRegistryJson(response));
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException("npm Registry unavailable");
    }
  }
  search(q: string, page: number) {
    const size = 10,
      from = (page - 1) * size;
    return this.get(
      "-/v1/search?" +
        new URLSearchParams({
          text: q,
          size: String(size),
          from: String(from),
        }),
      (value) => {
        const { objects, total } = results.parse(value);
        return {
          items: objects.map((item) => item.package),
          more:
            objects.length > 0 && from + objects.length < total && page < 1000,
        };
      },
    );
  }
  details(name: string) {
    return this.get(encodeURIComponent(name), (value) =>
      normalize(value, name),
    );
  }
}
