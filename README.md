# pgfilm

Procedurally generated short films about Postgres: every frame is drawn by code, the music is synthesized from the same beat grid, and every on-screen claim is verified against primary sources.

[![Postgres history: 1970 → 2026 — watch on YouTube](films/postgres-history/assets/poster.jpg)](https://youtu.be/WUmvqHlWx_4)

| Film | Length | Folder | Watch |
|---|---|---|---|
| Postgres 19 in 10 minutes | 9:55 | [films/pg19-in-10-minutes](films/pg19-in-10-minutes) | Source, subtitles, and thumbnail in folder |
| Postgres history: 1970 → 2026 | 2:42 | [films/postgres-history](films/postgres-history) | [YouTube](https://youtu.be/WUmvqHlWx_4) · [on X](https://x.com/samokhvalov/status/2103920825581842567) · [on LinkedIn](https://www.linkedin.com/posts/samokhvalov_this-one-is-about-postgres-40-years-1986-ugcPost-7509685236369252353-XYly/) · [download](https://github.com/NikolayS/pgfilm/releases/tag/postgres-history-2026-09-26) |

Each film is self-contained in `films/<name>/` (source, audio pipeline, assets, subtitles, verification notes). Rendered videos are attached to GitHub Releases (they exceed git's file-size limits).

See [docs/explainer-playbook.md](docs/explainer-playbook.md) for the reusable production pipeline (OpenAI realtime narration, Playwright + GSAP 1080p60 rendering with adaptive shutter motion blur, `-14 LUFS` sidechain mix, and QA gates).

## License

Copyright 2026 Nikolay Samokhvalov and contributors.

Licensed under the [Apache License 2.0](LICENSE). This covers the project's original source code, documentation, and generated film and audio content. Third-party assets and dependencies retain their own licenses; see each film's README for asset credits.
