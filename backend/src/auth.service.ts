import { MailService } from "./mail.service";
import {
  BadRequestException,
  ForbiddenException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Prisma, PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { hash, verify, argon2id } from "argon2";
import { z } from "zod";

export const credentials = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).email(),
  password: z
    .string()
    .min(1)
    .refine((value) => Array.from(value).length <= 128),
});
function validPassword(value: string) {
  const length = Array.from(value).length;
  return (
    length >= 8 &&
    length <= 128 &&
    !/\s/u.test(value) &&
    /\p{Lu}/u.test(value) &&
    /\p{Ll}/u.test(value) &&
    /\p{Nd}/u.test(value) &&
    /[\p{P}\p{S}]/u.test(value)
  );
}
export const registration = credentials
  .extend({
    name: z.string().trim().min(1).max(80),
    password: z.string().refine(validPassword),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword);
export const lifetime = 24 * 60 * 60 * 1000;
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const passwordHash = (password: string) =>
  hash(password, {
    type: argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

@Injectable()
export class AuthService {
  private readonly dummy = passwordHash(randomBytes(32).toString("hex"));
  constructor(
    private readonly db: PrismaClient,
    private readonly mail: MailService,
  ) {}
  async register({ email, name, password }: z.infer<typeof registration>) {
    const token = randomBytes(32).toString("base64url");
    const confirmationDigest = digest(token);
    const data = {
      name,
      email,
      passwordHash: await passwordHash(password),
      confirmationDigest,
      confirmationExpiresAt: new Date(Date.now() + lifetime),
    };
    try {
      // Only expired, unconfirmed registrations may be restarted.
      const renewed = await this.db.user.updateMany({
        where: {
          email,
          confirmationDigest: { not: null },
          confirmationExpiresAt: { lte: new Date() },
          emailVerifiedAt: null,
        },
        data,
      });
      if (!renewed.count) await this.db.user.create({ data });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        throw new ConflictException("Email already registered");
      throw error;
    }
    try {
      await this.mail.sendConfirmation(email, token);
    } catch (error) {
      await this.db.user.updateMany({
        where: { confirmationDigest },
        data: { confirmationExpiresAt: new Date() },
      });
      throw error;
    }
  }
  async confirm(token: string) {
    const result = await this.db.user.updateMany({
      where: {
        confirmationDigest: digest(token),
        confirmationExpiresAt: { gt: new Date() },
      },
      data: {
        emailVerifiedAt: new Date(),
        confirmationDigest: null,
        confirmationExpiresAt: null,
      },
    });
    if (!result.count)
      throw new BadRequestException("Invalid or expired confirmation link");
  }
  async login(
    { email, password }: z.infer<typeof credentials>,
    previous?: string,
  ) {
    const user = await this.db.user.findUnique({ where: { email } });
    const valid = await verify(
      user?.passwordHash ?? (await this.dummy),
      password,
    );
    if (!user || !valid)
      throw new UnauthorizedException("Invalid email or password");
    // Existing accounts have no pending confirmation.
    if (user.confirmationDigest)
      throw new ForbiddenException({ code: "EMAIL_UNCONFIRMED" });
    const token = randomBytes(32).toString("base64url");
    await this.db.$transaction([
      this.db.session.deleteMany({
        where: {
          OR: [
            { expiresAt: { lte: new Date() } },
            ...(previous ? [{ digest: digest(previous) }] : []),
          ],
        },
      }),
      this.db.session.create({
        data: {
          digest: digest(token),
          userId: user.id,
          expiresAt: new Date(Date.now() + lifetime),
        },
      }),
    ]);
    return token;
  }
  async current(token?: string) {
    if (!token) throw new UnauthorizedException();
    const session = await this.db.session.findUnique({
      where: { digest: digest(token) },
      select: {
        expiresAt: true,
        user: { select: { name: true, email: true } },
      },
    });
    if (!session || session.expiresAt.getTime() <= Date.now())
      throw new UnauthorizedException();
    return { ...session.user, expiresAt: session.expiresAt };
  }
  async logout(token?: string) {
    if (token)
      await this.db.session.deleteMany({ where: { digest: digest(token) } });
  }
}
