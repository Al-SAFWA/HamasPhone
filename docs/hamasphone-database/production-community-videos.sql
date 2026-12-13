-- Community videos: public playback; only authenticated staff may upload.
-- Does not alter the existing image bucket or its policies.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('restore-videos','restore-videos',true,20971520,array['video/mp4','video/webm'])
on conflict (id) do nothing;
create policy restore_videos_public_read on storage.objects for select to anon,authenticated using (bucket_id='restore-videos');
create policy restore_videos_staff_insert on storage.objects for insert to authenticated with check (bucket_id='restore-videos' and public.is_staff());
