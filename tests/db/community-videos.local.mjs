import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create schema storage;
create table storage.buckets(id text primary key,name text,public bool,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id text,bucket_id text); alter table storage.objects enable row level security;
create function public.is_staff() returns boolean language sql stable as $$ select current_setting('test.staff',true)='yes' $$;
grant usage on schema storage to anon,authenticated; grant select,insert on storage.objects to anon,authenticated;`);
await db.exec(readFileSync("docs/hamasphone-database/production-community-videos.sql", "utf8"));
const b = (await db.query("select * from storage.buckets where id='restore-videos'")).rows[0];
assert.equal(b.public, true);
assert.equal(Number(b.file_size_limit), 20971520);
assert.deepEqual(b.allowed_mime_types, ["video/mp4", "video/webm"]);
await db.exec("set role authenticated; set test.staff='no'");
await assert.rejects(db.exec("insert into storage.objects values ('no','restore-videos')"));
await db.exec(
  "set test.staff='yes'; insert into storage.objects values ('ok','restore-videos'); reset role; set role anon"
);
assert.equal((await db.query("select count(*)::int n from storage.objects")).rows[0].n, 1);
await assert.rejects(db.exec("insert into storage.objects values ('bad','restore-videos')"));
console.log("PASS: videos public read, staff-only insert, bucket limit and MIME");
await db.close();
