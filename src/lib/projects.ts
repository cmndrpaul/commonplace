import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { getViewer } from "@/lib/auth";
import { getPublicSupabaseClient, getSupabasePublicConfig } from "@/lib/supabase/server";
import type { ProjectCategory } from "@/lib/projects/constants";
import { PROJECT_CATEGORIES } from "@/lib/projects/constants";

export const PROJECTS_TAG = "projects";

export type ProjectSummary = {
  id: string;
  title: string;
  description: string;
  category: string;
  createdAt: string;
  thumbnailUrl: string | null;
  authorName: string | null;
  likeCount: number;
};

type ProjectFilters = { query?: string; category?: string; limit?: number; page?: number; userId?: string; projectIds?: string[] };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);

/** Stored files are named "<uuid>-<name>", so this changes whenever the thumbnail is replaced. */
export function thumbnailVersion(path: string) {
  return path.split("/")[1]?.match(/^[0-9a-f]{8}/i)?.[0] ?? "0";
}

/** A stable address, unlike a signed URL, so resized thumbnails can actually be cached. */
function publicThumbnailUrl(projectId: string, path: string) {
  return `/thumbnails/${projectId}/${thumbnailVersion(path)}`;
}

// Throws on failure so that an outage is never stored in the cache.
async function queryProjects({ query, category, userId, projectIds, limit = 24, page = 1 }: ProjectFilters) {
  const supabase = getPublicSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");

  let request = supabase.from("projects").select("id, title, description, category, created_at, thumbnail_path, author:profiles!projects_user_id_fkey(username, display_name)", { count: "exact" }).eq("status", "published").order("created_at", { ascending: false }).range((page - 1) * limit, page * limit - 1);
  if (userId) request = request.eq("user_id", userId);
  if (projectIds) request = request.in("id", projectIds);
  if (category) request = request.eq("category", category as ProjectCategory);
  if (query) request = request.textSearch("search_document", query, { type: "websearch", config: "english" });

  const { data, error, count } = await request;
  if (error?.code === "PGRST103") return { projects: [] as ProjectSummary[], totalCount: 0 }; // Page number past the end.
  if (error) throw new Error(error.message);
  if (!data.length) return { projects: [] as ProjectSummary[], totalCount: count ?? 0 };

  const { data: likeCounts } = await supabase.from("project_like_counts").select("project_id, like_count").in("project_id", data.map((project) => project.id));
  const likes = new Map(likeCounts?.map((item) => [item.project_id, item.like_count]) ?? []);

  const projects: ProjectSummary[] = data.map((project) => ({
    id: project.id,
    title: project.title,
    description: project.description.slice(0, 300), // Cards show two lines; descriptions can be 5,000 characters.
    category: project.category,
    createdAt: project.created_at,
    thumbnailUrl: project.thumbnail_path ? publicThumbnailUrl(project.id, project.thumbnail_path) : null,
    authorName: project.author?.display_name || project.author?.username || null,
    likeCount: likes.get(project.id) ?? 0,
  }));
  return { projects, totalCount: count ?? projects.length };
}

const queryProjectsCached = unstable_cache(queryProjects, ["projects"], { tags: [PROJECTS_TAG], revalidate: 60 });

export async function getProjects(options: ProjectFilters = {}) {
  const configured = Boolean(getSupabasePublicConfig());
  if (!configured) return { projects: [] as ProjectSummary[], configured, available: false, totalCount: 0 };

  const page = Math.min(10_000, Math.max(1, options.page ?? 1));
  const query = options.query?.trim().replace(/[%,.()]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || undefined;
  const category = PROJECT_CATEGORIES.find((item) => item === options.category);
  const filters = { ...options, page, query, category };
  // Only cache the finite, commonly visited lists; free-form searches would grow the cache without limit.
  const cacheable = !query && !options.projectIds && page <= 20;
  try {
    const result = await (cacheable ? queryProjectsCached(filters) : queryProjects(filters));
    return { ...result, configured, available: true };
  } catch (error) {
    console.error("Could not load projects:", error instanceof Error ? error.message : error);
    return { projects: [] as ProjectSummary[], configured, available: false, totalCount: 0 };
  }
}

export const getProjectDetails = cache(async (projectId: string) => {
  if (!isUuid(projectId)) return null;
  const { supabase, user } = await getViewer();
  if (!supabase) return null;
  const [{ data: project }, { data: comments }, { data: likeCount }, { data: liked }, { data: bookmarked }] = await Promise.all([
    supabase.from("projects").select("id, user_id, title, description, category, status, thumbnail_path, file_path, project_url, created_at, author:profiles!projects_user_id_fkey(username, display_name)").eq("id", projectId).maybeSingle(),
    supabase.from("comments").select("id, user_id, body, created_at, author:profiles!comments_user_id_fkey(username, display_name)").eq("project_id", projectId).order("created_at", { ascending: false }).limit(50),
    supabase.from("project_like_counts").select("like_count").eq("project_id", projectId).maybeSingle(),
    user ? supabase.from("likes").select("id").eq("project_id", projectId).eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
    user ? supabase.from("bookmarks").select("id").eq("project_id", projectId).eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  if (!project) return null;

  // Draft thumbnails are private, so the owner gets a short-lived signed URL instead of the public address.
  const isDraft = project.status === "draft";
  let thumbnailUrl = project.thumbnail_path && !isDraft ? publicThumbnailUrl(project.id, project.thumbnail_path) : null;
  if (project.thumbnail_path && isDraft) {
    const { data } = await supabase.storage.from("project-assets").createSignedUrl(project.thumbnail_path, 600);
    thumbnailUrl = data?.signedUrl ?? null;
  }

  return {
    project,
    author: { name: project.author?.display_name ?? "Community member", username: project.author?.username ?? null },
    thumbnailUrl,
    downloadUrl: project.file_path ? `/projects/${project.id}/download` : null,
    likeCount: likeCount?.like_count ?? 0,
    liked: Boolean(liked),
    bookmarked: Boolean(bookmarked),
    isOwner: user?.id === project.user_id,
    viewerId: user?.id ?? null,
    comments: comments?.map((comment) => ({ ...comment, authorName: comment.author?.display_name || comment.author?.username || "Community member" })) ?? [],
  };
});
