import { afterEach, describe, expect, it, vi } from "vitest";

type Mailer = typeof import("../src/common/utils/mailer");

async function loadMailer(): Promise<Mailer> {
  return vi.importActual<Mailer>("../src/common/utils/mailer");
}

describe("sendMail", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts the email to the Brevo API", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const { sendMail } = await loadMailer();

    await sendMail("user@example.com", "Hello", "<p>Hi</p>");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({ "api-key": "test", "content-type": "application/json" });
    expect(JSON.parse(init.body as string)).toEqual({
      sender: { email: "test@example.com" },
      to: [{ email: "user@example.com" }],
      subject: "Hello",
      htmlContent: "<p>Hi</p>",
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("rejects when Brevo replies with a non-2xx status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response('{"message":"Key not found"}', { status: 401 })),
    );
    const { sendMail } = await loadMailer();

    await expect(sendMail("user@example.com", "Hello", "<p>Hi</p>")).rejects.toThrow("401");
  });

  it("rejects when the request itself fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    const { sendMail } = await loadMailer();

    await expect(sendMail("user@example.com", "Hello", "<p>Hi</p>")).rejects.toThrow(
      "network down",
    );
  });
});
