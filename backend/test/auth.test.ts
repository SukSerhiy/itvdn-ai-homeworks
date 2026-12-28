import { MailService } from "../src/mail.service";
import { credentials, registration } from "../src/auth.service";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { createApp } from "../src/app";

test("registration, session lifecycle and access control", async (t) => {
  const app = await createApp();
  const db = app.get(PrismaClient);
  await app.listen(0, "127.0.0.1");
  const base = (await app.getUrl()) + "/api/auth/";
  const email = randomUUID() + "@example.org";
  let token = "";
  t.mock.method(
    app.get(MailService),
    "sendConfirmation",
    async (recipient: string, value: string) => {
      assert.equal(recipient, email);
      token = value;
    },
  );
  const password = "Abcdef1!";
  const login = { email, password };
  const data = { ...login, name: "Ada", confirmPassword: password };
  t.after(async () => {
    await db.user.deleteMany({ where: { email } });
    await db.$disconnect();
    await app.close();
  });
  const origin = process.env.APP_ORIGIN!;
  const post = (path: string, body: unknown, cookie = "", source = origin) =>
    fetch(base + path, {
      method: "POST",
      headers: { "content-type": "application/json", origin: source, cookie },
      body: JSON.stringify(body),
    });
  const me = (cookie = "") => fetch(base + "me", { headers: { cookie } });
  assert.equal((await me()).status, 401);
  assert.equal(
    (await post("register", data, "", "https://example.org")).status,
    403,
  );
  for (const invalid of [
    { name: " " },
    { email: "bad" },
    { confirmPassword: "wrong" },
    { password: "short", confirmPassword: "short" },
  ]) {
    assert.equal((await post("register", { ...data, ...invalid })).status, 400);
  }
  assert.equal(
    (
      await post("register", {
        ...data,
        email: " " + email.toUpperCase() + " ",
      })
    ).status,
    201,
  );
  assert.equal((await post("register", data)).status, 409);
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  assert.match(user.passwordHash, /^\$argon2id\$/);
  const blocked = await post("login", login, "", "https://example.org");
  assert.equal(blocked.status, 403);
  assert.equal((await blocked.json()).code, "REQUEST_REJECTED");
  const unconfirmed = await post("login", login);
  assert.equal(unconfirmed.status, 403);
  assert.equal((await unconfirmed.json()).code, "EMAIL_UNCONFIRMED");
  assert.equal(token.length, 43);
  assert.notEqual(user.confirmationDigest, token);
  assert.equal((await post("confirm", { token: "a".repeat(43) })).status, 400);
  await db.user.update({
    where: { email },
    data: { confirmationExpiresAt: new Date(0) },
  });
  assert.equal((await post("confirm", { token })).status, 400);
  const old = token;
  assert.equal((await post("register", data)).status, 201);
  assert.notEqual(old, token);
  assert.equal((await post("confirm", { token })).status, 204);
  assert.equal((await post("confirm", { token })).status, 400);
  const wrong = await post("login", { ...login, password: password + "x" });
  const unknown = await post("login", { ...login, email: "missing-" + email });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.headers.get("set-cookie"), null);
  assert.deepEqual(await wrong.json(), await unknown.json());
  async function signIn() {
    const result = await post("login", login);
    assert.equal(result.status, 204);
    const header = result.headers.get("set-cookie")!;
    assert.match(header, /HttpOnly/);
    assert.match(header, /SameSite=Lax/);
    return header.split(";")[0];
  }
  const cookie = await signIn();
  const profile = await (await me(cookie)).json();
  assert.deepEqual(profile, {
    email,
    name: "Ada",
    expiresAt: profile.expiresAt,
  });
  assert.equal((await me(cookie)).status, 200);
  assert.equal((await post("logout", {}, cookie)).status, 204);
  assert.equal((await me(cookie)).status, 401);
  const second = await signIn();
  await db.session.updateMany({
    where: { userId: user.id },
    data: { expiresAt: new Date(0) },
  });
  assert.equal((await me(second)).status, 401);
  for (let i = 0; i < 5; i++) await post("login", {});
  assert.equal((await post("login", login)).status, 429);
});

test("password policy applies to new accounts and preserves existing login", () => {
  const check = (password: string) =>
    registration.safeParse({
      name: "Ada",
      email: "ada@example.org",
      password,
      confirmPassword: password,
    }).success;
  for (const password of [
    "Abcde1!",
    "abcdef1!",
    "ABCDEF1!",
    "Abcdefg!",
    "Abcdef12",
    "Abc def1!",
    " Abcdef1!",
    "Abcdef1! ",
    "Abc\tdef1!",
    "Aa1!" + "x".repeat(125),
  ])
    assert.equal(check(password), false, password);
  for (const password of ["Абвгде1!", "Aa1!" + "x".repeat(124)])
    assert.equal(check(password), true);
  assert.ok(
    credentials.safeParse({
      email: "ada@example.org",
      password: " previous password ",
    }).success,
  );
});
