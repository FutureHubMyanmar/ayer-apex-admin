import { employeeWebAccount } from "@/lib/server/employee-web-account";
import { AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { writeAccessLog } from "@/lib/server/access-log";
import { rolePermissions } from "@/lib/service-permissions";
import { sidebarVisibilityKeys } from "@/lib/sidebar-visibility";

export const authOptions: AuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        const email = credentials?.email?.trim().toLowerCase();
        const password = credentials?.password;
        if (!email || !password) return null;

        const ip = (req?.headers?.["x-forwarded-for"] as string | undefined)?.split(",")[0] ?? null;
        const user = await prisma.user.findUnique({ where: { email }, include: { role: true, staff: { select: { status: true } } } }) ?? await employeeWebAccount(email, password);
        const valid = user && (!user.staff || user.staff.status === "Active") && user.status === "Active" && user.role?.status === "Active"
          && await compare(password, user.password);

        if (!user || !valid) {
          await writeAccessLog(user?.name ?? email, "Failed Login", ip, "Failed");
          return null;
        }

        await prisma.user.update({ where: { id: user.id }, data: { lastLogin: new Date() } });
        await writeAccessLog(user.name, "Logged In", ip, "Success");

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
        token.passwordLogin = true;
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
          select: { status: true, staff: { select: { status: true } }, role: { select: { name: true, status: true, permissions: true, hiddenSidebar: true } } },
        });
        session.user.id = token.id as string;
        session.user.active = token.passwordLogin === true && current?.status === "Active" && (!current.staff || current.staff.status === "Active") && current.role?.status === "Active";
        session.user.role = session.user.active ? current?.role?.name : undefined;
        session.user.hiddenSidebar = sidebarVisibilityKeys(current?.role?.hiddenSidebar ?? []);
        session.user.permissions = session.user.active ? rolePermissions(current?.role?.permissions) : [];
      }
      return session;
    },
  },
};
