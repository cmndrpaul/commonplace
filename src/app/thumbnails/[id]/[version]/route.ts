import { isUuid, thumbnailVersion } from "@/lib/projects";
import { getPublicSupabaseClient } from "@/lib/supabase/server";

const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

/** Serves thumbnails of published projects only: the signed-out client cannot read drafts. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; version: string }> }) {
  const { id, version } = await params;
  const supabase = getPublicSupabaseClient();
  if (!supabase || !isUuid(id)) return notFound();
  const { data: project } = await supabase.from("projects").select("thumbnail_path").eq("id", id).eq("status", "published").maybeSingle();
  if (!project?.thumbnail_path || thumbnailVersion(project.thumbnail_path) !== version) return notFound();
  const { data: image } = await supabase.storage.from("project-assets").download(project.thumbnail_path);
  if (!image || !["image/png", "image/jpeg"].includes(image.type)) return notFound();
  return new Response(image, { headers: { "Content-Type": image.type, "Cache-Control": "public, max-age=3600, s-maxage=3600" } });
}
