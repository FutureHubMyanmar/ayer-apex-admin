import { withAuth } from "next-auth/middleware";

// Every dashboard page requires a signed-in user. API routes check the session themselves.
export default withAuth({ pages: { signIn: "/login" } });

export const config = { matcher: ["/dashboard/:path*"] };
