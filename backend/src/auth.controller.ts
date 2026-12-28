import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import {
  AuthService,
  credentials,
  registration,
  lifetime,
} from "./auth.service";
const secure = process.env.NODE_ENV === "production";
const key = secure ? "__Host-radar" : "radar";
const options = { httpOnly: true, secure, sameSite: "lax", path: "/" } as const;
function token(req: Request): string | undefined {
  const value = req.cookies[key];
  return typeof value === "string" ? value : undefined;
}
@Controller("api/auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post("register")
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  register(@Body() body: unknown) {
    const data = registration.safeParse(body);
    if (!data.success)
      throw new BadRequestException("Invalid registration data");
    return this.auth.register(data.data);
  }
  @Post("confirm")
  @HttpCode(204)
  confirm(@Body("token") value: unknown) {
    if (typeof value !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(value))
      throw new BadRequestException("Invalid confirmation link");
    return this.auth.confirm(value);
  }
  @Post("login")
  @HttpCode(204)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async login(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const data = credentials.safeParse(body);
    if (!data.success)
      throw new BadRequestException("Invalid email or password");
    const id = await this.auth.login(data.data, token(req));
    res.cookie(key, id, { ...options, maxAge: lifetime });
  }
  @Get("me")
  me(@Req() req: Request) {
    return this.auth.current(token(req));
  }
  @Post("logout")
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(token(req));
    res.clearCookie(key, options);
  }
}
