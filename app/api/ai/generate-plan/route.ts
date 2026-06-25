import { NextResponse } from "next/server";
import { openAICompatibleProvider } from "@/lib/ai/openaiCompatible";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const input = await request.json();
    const plan = await openAICompatibleProvider.generateStudyPlan(input);
    return NextResponse.json({ plan });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "AI plan generation failed" },
      { status: 500 }
    );
  }
}
