import { NextResponse } from "next/server";
import { currentAccess } from "@/server/billing";

export async function GET() {
  const access = await currentAccess();
  return NextResponse.json(access ?? { error: "Couldn't check your access." }, { status: access ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
