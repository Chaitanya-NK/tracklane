import { afterEach, describe, expect, it, vi } from "vitest";

const sent: unknown[] = [];

vi.mock("@aws-sdk/client-sesv2", () => {
  class SendEmailCommand {
    constructor(readonly input: unknown) {}
  }
  class SESv2Client {
    config = { region: async () => "ap-south-1" };
    async send(command: SendEmailCommand) {
      sent.push(command.input);
      return { MessageId: "test-id" };
    }
  }
  return { SESv2Client, SendEmailCommand };
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  sent.length = 0;
});

describe("sendEmail with EMAIL_TRANSPORT=ses", () => {
  it("sends a raw MIME message through SES", async () => {
    vi.stubEnv("EMAIL_TRANSPORT", "ses");
    vi.stubEnv("MAIL_FROM", "Tracklane <tracklane@chaitanya-nk.com>");
    const { sendEmail } = await import("./mailer");
    await sendEmail("ana@example.com", { subject: "Hello", html: "<p>Hi</p>", text: "Hi" });

    expect(sent).toHaveLength(1);
    const input = sent[0] as { Content: { Raw: { Data: Uint8Array } } };
    const raw = Buffer.from(input.Content.Raw.Data).toString("utf8");
    expect(raw).toContain("Subject: Hello");
    expect(raw).toContain("To: ana@example.com");
    expect(raw).toContain("From: Tracklane <tracklane@chaitanya-nk.com>");
  });
});
