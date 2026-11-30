import { TRPCError } from "@trpc/server";

import { documentAccess, readDocumentIndex } from "../documents";
import { protectedProcedure, publicProcedure, router } from "../index";
import { linksRouter } from "./links";
import { securityRouter } from "./security";
import { todoRouter } from "./todo";

export const appRouter = router({
  auth: router({
    me: protectedProcedure.query(({ ctx }) => ({
      user: ctx.session.user,
    })),
  }),
  documents: protectedProcedure.query(({ ctx }) => {
    if (!documentAccess(ctx.headers, ctx.session.user, ctx.env)) {
      throw new TRPCError({ code: "FORBIDDEN" });
    }
    return readDocumentIndex(ctx.env.DOCUMENTS);
  }),
  healthCheck: publicProcedure.query(() => "OK"),
  links: linksRouter,
  privateData: protectedProcedure.query(({ ctx }) => ({
    message: "This is private",
    user: ctx.session.user,
  })),
  security: securityRouter,
  todo: todoRouter,
});

export type AppRouter = typeof appRouter;
