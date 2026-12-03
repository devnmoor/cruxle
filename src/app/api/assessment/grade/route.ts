import { NextResponse } from "next/server";
import { AssessmentError, gradeForm } from "@/server/assessment";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  try {
    return NextResponse.json(gradeForm(body.token, body.date, body.items, body.problems), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const status = e instanceof AssessmentError ? e.status : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
}
