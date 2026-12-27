import { NextResponse } from "next/server";
import { isUuid } from "@/lib/projects";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/** Signs the file when it is clicked, so the link keeps working however long the page has been open. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();
  const { data: project } = supabase && isUuid(id) ? await supabase.from("projects").select("file_path").eq("id", id).maybeSingle() : { data: null };
  const { data: file } = supabase && project?.file_path ? await supabase.storage.from("project-assets").createSignedUrl(project.file_path, 60, { download: true }) : { data: null };
  if (!file) return new NextResponse("This file is not available.", { status: 404, headers: { "Cache-Control": "no-store" } });
  return NextResponse.redirect(file.signedUrl, { status: 302, headers: { "Cache-Control": "no-store" } });
}
