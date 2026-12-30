import nodemailer, { type Transporter } from "nodemailer";
import type { RenderedEmail } from "./layout";

let transporter: Promise<Transporter> | undefined;

/**
 * EMAIL_TRANSPORT picks how mail leaves:
 * - "smtp" (default): SMTP_HOST/PORT/USER/PASSWORD. In development that's Mailpit.
 * - "ses": Amazon SES with the AWS credentials of the environment, e.g. an EC2 server's
 *   role, so no password is stored anywhere. AWS_REGION picks the region.
 */
async function createTransporter(): Promise<Transporter> {
  if (process.env["EMAIL_TRANSPORT"] === "ses") {
    const { SESv2Client, SendEmailCommand } = await import("@aws-sdk/client-sesv2");
    const sesClient = new SESv2Client({ region: process.env["AWS_REGION"] ?? "ap-south-1" });
    return nodemailer.createTransport({ SES: { sesClient, SendEmailCommand } });
  }
  const port = Number(process.env["SMTP_PORT"] ?? 1025);
  return nodemailer.createTransport({
    host: process.env["SMTP_HOST"] ?? "localhost",
    port,
    secure: port === 465,
    auth: process.env["SMTP_USER"]
      ? { user: process.env["SMTP_USER"], pass: process.env["SMTP_PASSWORD"] ?? "" }
      : undefined,
  });
}

function getTransporter(): Promise<Transporter> {
  transporter ??= createTransporter().catch((error: unknown) => {
    transporter = undefined; // try again next time
    throw error;
  });
  return transporter;
}

/** Send a rendered email. In development every message lands in Mailpit (port 8025). */
export async function sendEmail(to: string, email: RenderedEmail): Promise<void> {
  await (
    await getTransporter()
  ).sendMail({
    from: process.env["MAIL_FROM"] ?? "Tracklane <no-reply@tracklane.local>",
    to,
    subject: email.subject,
    html: email.html,
    text: email.text,
  });
}
