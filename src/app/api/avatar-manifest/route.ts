import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const publicDir = path.join(process.cwd(), "public");
  const a = fs.existsSync(path.join(publicDir, "avatars", "avatar-a.glb"));
  const b = fs.existsSync(path.join(publicDir, "avatars", "avatar-b.glb"));
  const emotes = fs.existsSync(path.join(publicDir, "animations", "emotes.glb"));

  return NextResponse.json(
    { a, b, emotes },
    { headers: { "Cache-Control": "no-store" } }
  );
}

