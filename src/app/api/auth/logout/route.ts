import { clearSessionToken } from "@/lib/server-auth";

export async function POST() {
  await clearSessionToken();
  return Response.json({ success: true });
}
