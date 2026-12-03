Postgres 19 shipped on November 19, 2026. In under 10 minutes, we walk through the production features that matter, three classic rakes that are finally gone, honest observability (including ASH and AAS), and five major breaking-change groups to check before you upgrade.

Every SQL statement, setting, view column, and wait-event name is checked against the REL_19_0 git tag in the Postgres source tree.

How REPACK (CONCURRENTLY) and pg_repack hold up on massive multi-TiB tables under heavy write load is still yet to be tested and studied. If this video hits 19 likes, we will run a full DBLab Forge benchmark study to find the real practical limits and publish the numbers. Drop a comment on what you want us to cover next.

Chapters
00:00 Postgres 19 in 10 minutes
00:36 November 19, 2026 and stability-first reverts
00:59 VACUUM FULL vs pg_repack
01:27 Native REPACK (CONCURRENTLY) + Antonin Houska
02:03 Multi-TiB study and 19-likes challenge
02:19 Autovacuum priority scoring and parallel workers
02:48 Query plan advice and postgres_fdw
03:16 Replication: FOR ALL SEQUENCES, EXCEPT, and live logical slot
03:49 Read-your-writes: WAIT FOR LSN
04:01 Get-or-create before 19 + Haki Benita
04:27 ON CONFLICT DO SELECT and IGNORE NULLS
04:47 COPY JSON, ON_ERROR SET_NULL, and jsonpath
05:00 Rake #1: jit = off by default
05:29 Rake #2: vacuumdb partitioned parents
05:40 Rake #3: NOT IN + Lukas Eder
06:05 64-bit MultiXact member offsets
06:37 log_lock_waits, pg_stat_lock, and pg_stat_recovery
06:59 Vacuum progress, pg_stat_statements, and EXPLAIN (IO, WAL)
07:13 ASH / AAS explained and gaps.wait.events
08:08 Major speedups under the hood
08:42 pgbench --continue-on-error
08:52 Breaking groups 1-3: io_workers, locks, and JSON_ARRAY
09:18 Breaking groups 4-5: auth, btree_gist, and Buffer waits
09:40 Testing Postgres 19 and 19-likes study

PostgresFM Episodes Mentioned
- Antonin Houska (pg_squeeze & native REPACK): https://postgres.fm/episodes/pg_squeeze
- Haki Benita (Get or Create in Postgres): https://postgres.fm/episodes/get-or-create
- Lukas Eder (jOOQ & SQL traps): https://postgres.fm/episodes/jooq
- Postgres 19 release discussion: https://postgres.fm/episodes/postgres-19
- MultiXact member space exhaustion: https://postgres.fm/episodes/multixact-member-space-exhaustion

Docs & References
- Postgres 19 Release Notes: https://www.postgresql.org/docs/19/release-19.html
- REPACK documentation: https://www.postgresql.org/docs/19/sql-repack.html
- pg_plan_advice documentation: https://www.postgresql.org/docs/19/pgplanadvice.html
- CREATE PUBLICATION documentation: https://www.postgresql.org/docs/19/sql-createpublication.html
- WAIT (WAIT FOR LSN) documentation: https://www.postgresql.org/docs/19/sql-wait.html
- INSERT ... ON CONFLICT DO SELECT: https://www.postgresql.org/docs/19/sql-insert.html
- pgbench --continue-on-error: https://www.postgresql.org/docs/19/pgbench.html
- Haki Benita - How to Get or Create in PostgreSQL: https://hakibenita.com/postgresql-get-or-create
- Lukas Eder (jOOQ) - SQL incompatibilities: NOT IN and NULL values: https://blog.jooq.org/sql-incompatibilities-not-in-and-null-values/
- Wait-event coverage gaps: https://gaps.wait.events
