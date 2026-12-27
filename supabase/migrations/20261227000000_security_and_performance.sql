-- Safe to run on a database that already has the initial schema, with or without data.
begin;

-- SECURITY: the storage read policy trusts projects.file_path / thumbnail_path. Without this check, a user
-- calling the API directly could publish a project pointing at another member's private file and read it.
-- "not valid" enforces it for every new or changed row without failing on existing ones.
alter table public.projects add constraint projects_file_path_owner_check
  check (file_path is null or split_part(file_path, '/', 1) = user_id::text) not valid;
alter table public.projects add constraint projects_thumbnail_path_owner_check
  check (thumbnail_path is null or split_part(thumbnail_path, '/', 1) = user_id::text) not valid;

-- SECURITY: match the 5 MB limit the app enforces (the bucket allowed 20 MB).
update storage.buckets set file_size_limit = 5242880 where id = 'project-assets';

-- SECURITY: do not reveal like counts for drafts.
create or replace view public.project_like_counts with (security_invoker = false) as
select likes.project_id, count(*)::integer as like_count
from public.likes
join public.projects on projects.id = likes.project_id and projects.status = 'published'
group by likes.project_id;

-- SPEED: "(select auth.uid())" is evaluated once per query instead of once per row.
alter policy "Users update their own profile" on public.profiles using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
alter policy "Published projects and owners are readable" on public.projects using (status = 'published' or (select auth.uid()) = user_id);
alter policy "Users create their own projects" on public.projects with check ((select auth.uid()) = user_id);
alter policy "Users update their own projects" on public.projects using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter policy "Users delete their own projects" on public.projects using ((select auth.uid()) = user_id);
alter policy "Comments on published projects are readable" on public.comments using (
  (select auth.uid()) = user_id or exists (select 1 from public.projects where projects.id = comments.project_id and projects.status = 'published')
);
alter policy "Signed-in users comment on published projects" on public.comments with check (
  (select auth.uid()) = user_id and exists (select 1 from public.projects where projects.id = comments.project_id and projects.status = 'published')
);
alter policy "Users update their own comments" on public.comments using ((select auth.uid()) = user_id) with check (
  (select auth.uid()) = user_id and exists (select 1 from public.projects where projects.id = comments.project_id and projects.status = 'published')
);
alter policy "Users delete their own comments" on public.comments using ((select auth.uid()) = user_id);
alter policy "Users read their own likes" on public.likes using ((select auth.uid()) = user_id);
alter policy "Users add their own likes" on public.likes with check (
  (select auth.uid()) = user_id and exists (select 1 from public.projects where projects.id = likes.project_id and projects.status = 'published')
);
alter policy "Users remove their own likes" on public.likes using ((select auth.uid()) = user_id);
alter policy "Users read their own bookmarks" on public.bookmarks using ((select auth.uid()) = user_id);
alter policy "Users bookmark published projects" on public.bookmarks with check (
  (select auth.uid()) = user_id and exists (select 1 from public.projects where projects.id = bookmarks.project_id and projects.status = 'published')
);
alter policy "Users remove their own bookmarks" on public.bookmarks using ((select auth.uid()) = user_id);

-- SPEED: foreign keys without an index make deleting a user or project scan the whole table.
create index if not exists comments_user_idx on public.comments (user_id);
create index if not exists likes_user_idx on public.likes (user_id);
create index if not exists bookmarks_project_idx on public.bookmarks (project_id);

commit;
