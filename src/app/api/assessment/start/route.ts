import { NextResponse } from "next/server";
import { isForm, startForm } from "@/server/assessment";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!isForm(body.form)) return NextResponse.json({ error: "Unknown test form." }, { status: 400 });
  try {
    return NextResponse.json(startForm(body.form), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
