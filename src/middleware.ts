import { getToken } from "next-auth/jwt";
import { withAuth, type NextMiddlewareWithAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

// Every dashboard page requires a signed-in user. API routes check the session themselves.
const dashboardAuth = withAuth({ pages: { signIn: "/login" } });

const middleware: NextMiddlewareWithAuth = async (req, event) => {
  if (req.nextUrl.pathname !== "/login") return dashboardAuth(req, event);

  // Server Components can read cookies but cannot persist NextAuth's cleanup
  // when a session expires or was encrypted with a previous secret.
  const secure = process.env.NEXTAUTH_URL?.startsWith("https://") ?? !!process.env.VERCEL;
  const cookieName = secure ? "__Secure-next-auth.session-token" : "next-auth.session-token";
  const parts = req.cookies.getAll().filter(({ name }) =>
    name === cookieName || (name.startsWith(cookieName + ".") && /^\d+$/.test(name.slice(cookieName.length + 1)))
  );
  if (!parts.length || !(process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET)) return NextResponse.next();
  if (await getToken({ req, cookieName })) return NextResponse.next();

  for (const { name } of parts) req.cookies.delete(name);
  const response = NextResponse.next({ request: { headers: req.headers } });
  for (const { name } of parts) {
    response.cookies.set(name, "", { path: "/", maxAge: 0, secure, httpOnly: true, sameSite: "lax" });
  }
  return response;
};

export default middleware;
export const config = { matcher: ["/login", "/dashboard/:path*"] };
