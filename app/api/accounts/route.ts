import { listAccounts } from "@/app/lib/accounts";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ accounts: listAccounts() });
}
