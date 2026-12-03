import { NextResponse } from "next/server";
import { AssessmentError, checkRun } from "@/server/assessment";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  try {
    return NextResponse.json(checkRun(body.token, body.problemId, body.results), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const status = e instanceof AssessmentError ? e.status : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
}
