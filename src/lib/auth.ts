import { AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { writeAccessLog } from "@/lib/server/access-log";
import { DASHBOARD_NETWORK_HEADER, trustedDashboardAccount } from "@/lib/server/trusted-dashboard-network";
import { rolePermissions } from "@/lib/service-permissions";
import { allowMaxDemoLogin, MAX_DEMO_ADMIN, maxDemoAdminOnly, readMaxDemoLogin } from "@/lib/server/max-demo-login";

export const authOptions: AuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        trustedNetwork: { label: "Trusted network", type: "hidden" },
        maxDemo: { label: "Local demo", type: "hidden" },
      },
      async authorize(credentials, req) {
        const trustedNetwork = credentials?.trustedNetwork === "true";
        const submittedEmail = credentials?.email?.trim().toLowerCase();
        if (maxDemoAdminOnly() && (trustedNetwork || (submittedEmail && submittedEmail !== MAX_DEMO_ADMIN))) return null;
        let demo = null;
        if (credentials?.maxDemo === "true") {
          if (trustedNetwork || !allowMaxDemoLogin(req.headers?.host, req.headers?.["x-forwarded-for"])) return null;
          demo = await readMaxDemoLogin();
          if (!demo) return null;
        }
        const email = trustedNetwork
          ? trustedDashboardAccount(req.headers?.[DASHBOARD_NETWORK_HEADER])
          : demo?.email ?? submittedEmail;
        const password = demo?.password ?? credentials?.password;
        if (!email || (!trustedNetwork && !password)) return null;

        const ip = (req?.headers?.["x-forwarded-for"] as string | undefined)?.split(",")[0] ?? null;
        const user = await prisma.user.findUnique({ where: { email }, include: { role: true } });
        const valid = user && user.status === "Active" && user.role?.status === "Active"
          && (trustedNetwork || (password && await compare(password, user.password)));

        if (!user || !valid) {
          await writeAccessLog(user?.name ?? email, "Failed Login", ip, "Failed");
          return null;
        }

        await prisma.user.update({ where: { id: user.id }, data: { lastLogin: new Date() } });
        await writeAccessLog(user.name, trustedNetwork ? "Logged In (Trusted Network)" : "Logged In", ip, "Success");

        return { id: user.id, email: user.email, name: user.name, role: user.role?.name ?? "Staff" };
      },
    }),
  ],
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        // Resolve current access on every session read so disabling an account or
        // changing a role takes effect without waiting for its JWT to expire.
        const current = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { status: true, email: true, role: { select: { name: true, status: true, permissions: true } } },
        });
        session.user.id = token.id as string;
        session.user.active = current?.status === "Active" && current.role?.status === "Active"
          && (!maxDemoAdminOnly() || current.email === MAX_DEMO_ADMIN);
        session.user.role = session.user.active ? current?.role?.name : undefined;
        session.user.permissions = session.user.active ? rolePermissions(current?.role?.permissions) : [];
      }
      return session;
    },
  },
};
