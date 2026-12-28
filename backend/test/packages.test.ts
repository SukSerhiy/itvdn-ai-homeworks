import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { Registry, normalize, readRegistryJson } from "../src/registry";
import { PackagesService } from "../src/packages";

const name = "@scope/" + randomUUID();
const fixture = {
  name,
  "dist-tags": { latest: "1.0.0" },
  versions: {
    "1.0.0": { version: "1.0.0", dependencies: { react: "^19" } },
    "2.0.0": { version: "2.0.0" },
  },
  homepage: "javascript:alert(1)",
  repository: { url: "git+https://github.com/team/tool" },
};
test("normalizes latest independently of version order and filters unsafe links", () => {
  const { info, version } = normalize(fixture, name);
  assert.equal(info.homepage, null);
  assert.equal(info.repository, "https://github.com/team/tool");
  assert.equal(version?.version, "1.0.0");
  assert.equal(version?.license, null);
  assert.deepEqual(version?.dependencies, { react: "^19" });
  assert.equal(normalize({ name, versions: {} }, name).info.latest, null);
  assert.throws(() => normalize({}, name));
  assert.throws(() => normalize({ ...fixture, versions: {} }, name));
});
test("search encodes scope and offset and maps registry failures", async (t) => {
  const registry = new Registry();
  const mock = t.mock.method(globalThis, "fetch", async (url: string) => {
    const params = new URL(url).searchParams;
    assert.equal(params.get("text"), name);
    assert.equal(params.get("from"), "10");
    return Response.json({ objects: [{ package: { name } }], total: 11 });
  });
  assert.deepEqual(await registry.search(name, 2), {
    items: [{ name, description: null, version: null }],
    more: false,
  });
  for (const status of [429, 503, 404]) {
    mock.mock.mockImplementation(async () => new Response(null, { status }));
    await assert.rejects(
      registry.details(name),
      status === 404 ? NotFoundException : ServiceUnavailableException,
    );
  }
  mock.mock.mockImplementation(async () => {
    throw new DOMException("Timeout", "TimeoutError");
  });
  await assert.rejects(registry.search(name, 1), ServiceUnavailableException);
});
test("reuses fresh metadata, upserts on refresh and labels stale data", async (t) => {
  const db = new PrismaClient();
  t.after(async () => {
    await db.package.deleteMany({ where: { name } });
    await db.$disconnect();
  });
  const mock = t.mock.method(globalThis, "fetch", async () =>
    Response.json(fixture),
  );
  const service = new PackagesService(db, new Registry());
  const expire = () =>
    db.package.update({ where: { name }, data: { fetchedAt: new Date(0) } });
  await service.details(name);
  assert.equal((await service.details(name)).stale, false);
  assert.equal(mock.mock.callCount(), 1);
  await expire();
  await service.details(name);
  assert.equal(mock.mock.callCount(), 2);
  assert.equal(await db.packageVersion.count({ where: { name } }), 1);
  await expire();
  mock.mock.mockImplementation(async () =>
    Response.json({ ...fixture, versions: {} }),
  );
  for (let i = 0; i < 2; i++) {
    const result = await service.details(name);
    assert.equal(result.stale, true);
    assert.equal(result.fetchedAt?.getTime(), 0);
    assert.equal(result.version?.version, "1.0.0");
  }
  mock.mock.mockImplementation(async () => new Response(null, { status: 429 }));
  assert.equal((await service.details(name)).stale, true);
});
test("limits decoded bytes across chunks and cancels oversized streams", async () => {
  const bytes = new TextEncoder().encode('"ї"');
  let cancelled = false;
  function response() {
    return new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(bytes.slice(0, 2));
          controller.enqueue(bytes.slice(2));
        },
        cancel() {
          cancelled = true;
        },
      }),
    );
  }
  await assert.rejects(readRegistryJson(response(), 3), /too large/);
  assert.equal(cancelled, true);
  assert.equal(await readRegistryJson(new Response(bytes), 4), "ї");
});
