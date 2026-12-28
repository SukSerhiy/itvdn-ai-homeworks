import { PackagesController, PackagesService } from "./packages";
import { Registry } from "./registry";
import { MailService } from "./mail.service";
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory, APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { PrismaClient } from "@prisma/client";
import cookieParser from "cookie-parser";
import type { NextFunction, Request, Response } from "express";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }])],
  controllers: [AuthController, PackagesController],
  providers: [
    PackagesService,
    Registry,
    AuthService,
    MailService,
    PrismaClient,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
class AppModule {}
export async function createApp() {
  const origin = process.env.APP_ORIGIN;
  if (
    !origin ||
    new URL(origin).origin !== origin ||
    (process.env.NODE_ENV === "production" && !origin.startsWith("https://"))
  )
    throw Error("Set APP_ORIGIN to the exact frontend origin");
  const app = await NestFactory.create(AppModule);
  app.use(cookieParser());
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader("Cache-Control", "no-store");
    if (
      !["GET", "HEAD"].includes(req.method) &&
      (req.headers.origin !== origin || !req.is("application/json"))
    ) {
      res.status(403).json({ code: "REQUEST_REJECTED" });
      return;
    }
    next();
  });
  return app;
}
