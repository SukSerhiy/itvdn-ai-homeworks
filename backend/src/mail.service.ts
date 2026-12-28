import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { createTransport } from "nodemailer";

@Injectable()
export class MailService {
  async sendConfirmation(email: string, token: string) {
    const {
      SMTP_HOST: host,
      SMTP_USER: user,
      SMTP_PASS: pass,
      MAIL_FROM: from,
      APP_ORIGIN,
    } = process.env;
    const port = Number(process.env.SMTP_PORT);
    if (
      !host ||
      !port ||
      !from ||
      !APP_ORIGIN ||
      Boolean(user) !== Boolean(pass)
    )
      throw new ServiceUnavailableException("Email delivery unavailable");
    const transport = createTransport({
      host,
      port,
      secure: port === 465,
      requireTLS: process.env.NODE_ENV === "production" || Boolean(user),
      auth: user ? { user, pass } : undefined,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 15000,
    });
    const link = APP_ORIGIN + "/confirm-email#" + token;
    try {
      await transport.sendMail({
        from,
        to: email,
        subject: "Confirm your Dev Radar registration",
        text: [
          "Welcome to Dev Radar!",
          "Open this link to confirm your registration within 24 hours:",
          link,
          "If you did not create this account, ignore this message.",
        ].join("\n\n"),
      });
    } catch {
      throw new ServiceUnavailableException("Email delivery unavailable");
    }
  }
}
