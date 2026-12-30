import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import { PrismaClient } from "../../generated/prisma/client.ts";
import { DATABASE_URL } from "../secrets.ts";

// The Neon serverless driver speaks HTTP for queries and WebSocket for
// interactive transactions (used by cart/orders/stock flows). In Node
// there is no global WebSocket implementation to rely on, so provide one.
neonConfig.webSocketConstructor = ws;

// Stateless-friendly adapter: each query is an HTTP call to Neon's
// pooled endpoint, so Vercel Function instances never exhaust
// connections the way per-instance pg.Pool pools would. DATABASE_URL
// must be the pooled (-pooler) connection string in serverless deploys.
const adapter = new PrismaNeon({ connectionString: DATABASE_URL });

export const prismaClient = new PrismaClient({ adapter }).$extends({
  result: {
    address: {
      formattedAddress: {
        needs: {
          lineOne: true,
          lineTwo: true,
          city: true,
          country: true,
          pincode: true,
        },

        compute(address) {
          const parts = [
            address.lineOne,
            address.lineTwo,
            address.city,
            address.country,
            address.pincode,
          ].filter(Boolean);

          return parts.join(', ');
        },
      },
    },
  },
});

// Only invoked by the local long-lived server entry (src/index.ts) on
// shutdown. In the Vercel Function runtime the client is module-scoped
// and reused across invocations; it must never be disconnected per request.
export async function disconnectDb(): Promise<void> {
  await prismaClient.$disconnect();
}
