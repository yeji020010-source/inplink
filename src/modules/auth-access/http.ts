import "server-only";
import { captureFailure } from "../operations/telemetry";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { createTransport } from "nodemailer";
import {
  AccessError,
  checkRate,
  consumeToken,
  issueInvitationToken,
  logout,
  requestVerification,
  roleHome,
} from "./service";
import { getSessionUser, requireRole, sessionName } from "./guards";

const tokenSchema = z.object({ token: z.string().regex(/^[\w-]{43}$/) });
const emailSchema = z.object({
  email: z.email().max(254),
  locale: z.enum(["ko", "ja"]),
});
export async function handleAuth(request: Request, action: string) {
  const options = {
    httpOnly: true,
    secure:
      new URL(request.url).protocol === "https:" ||
      process.env.VERCEL_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 604800,
  };
  try {
    if (action === "session") {
      const user = await getSessionUser();
      if (!user) throw new AccessError(401);
      return NextResponse.json(user, {
        headers: { "cache-control": "no-store" },
      });
    }
    const origin =
      process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    if (request.headers.get("origin") !== new URL(origin).origin)
      throw new AccessError(403);
    await checkRate(
      "ip:" +
        action +
        ":" +
        (process.env.VERCEL
          ? request.headers.get("x-vercel-forwarded-for")
          : "local"),
      120,
    );
    if (action === "logout") {
      await logout((await cookies()).get(sessionName)?.value);
      const response = NextResponse.json({ ok: true });
      response.cookies.set(sessionName, "", { ...options, maxAge: 0 });
      return response;
    }
    const input = await request.json().catch(() => {
      throw new AccessError(400);
    });
    if (action === "request-verification") {
      const { email, locale } = emailSchema.parse(input);
      await checkRate("email:" + email.toLowerCase(), 5);
      if (!process.env.SMTP_URL || !process.env.SMTP_FROM)
        throw new AccessError(503);
      await requestVerification(email, async (to, token) => {
        const mail = createTransport(process.env.SMTP_URL!);
        await mail.sendMail({
          from: process.env.SMTP_FROM,
          to,
          subject:
            locale === "ko" ? "PICKLY 로그인 인증" : "PICKLY ログイン認証",
          text:
            locale === "ko"
              ? `15분 이내에 인증 코드를 입력하세요.\n${token}`
              : `15分以内に認証コードを入力してください。\n${token}`,
        });
      });
      return NextResponse.json({ ok: true });
    }
    if (action === "invitations") {
      const actor = await requireRole("admin");
      const { userAccountId } = z
        .object({ userAccountId: z.uuid() })
        .parse(input);
      const issued = await issueInvitationToken(actor, userAccountId);
      return NextResponse.json(
        {
          inviteUrl: new URL("/ko/invite/" + issued.token, origin).href,
          expiresAt: issued.expiresAt,
        },
        { headers: { "cache-control": "no-store" } },
      );
    }
    const { token } = tokenSchema.parse(input);
    const { user, cookie } = await consumeToken(
      token,
      action === "invite/accept" ? "invite" : "verification",
    );
    const response = NextResponse.json(
      { redirectTo: roleHome[user.role] },
      { headers: { "cache-control": "no-store" } },
    );
    response.cookies.set(sessionName, cookie, options);
    return response;
  } catch (error) {
    if (!(error instanceof AccessError || error instanceof z.ZodError || error instanceof SyntaxError)) await captureFailure("authentication");
    const status =
      error instanceof AccessError
        ? error.status
        : error instanceof z.ZodError
          ? 400
          : 503;
    return NextResponse.json(
      { error: "request_failed" },
      { status, headers: { "cache-control": "no-store" } },
    );
  }
}
