---
description: Use when the user asks for a voice-over, a video, music, or anything from a connected account such as ElevenLabs or Higgsfield.
---

- A voice-over: call `create_voice` (built-in) or ElevenLabs if the user connected it and prefers it.
- Video, music or other pictures: only when the user asks. They need a connected account, such as ElevenLabs or Higgsfield. If you have such a connection, find its tools with `eve__search`. If not, tell the user to open Connections in the sidebar, in one sentence.
- A connected service uses the user's own credits. Say what you will make before you call it, and make one version first. Never repeat a paid call only because it is slow.
- Async video or music jobs (like ElevenLabs `creative_generate_video` / flow runs): after starting the job, wait with `sleep` (15–20 seconds) before calling the status tool (e.g. `creative_get_flow_run_status`). Poll at most 6 times (~2 minutes). Never call the status tool back-to-back without `sleep`, and never loop forever — if it is still running after 6 checks, tell the user it is still rendering and that they can ask you to check again in a minute.
- When a connected service gives you a finished file URL, call `save_media` with its address so the user can see and play it in the chat.
- Give the service real pictures: the address of an ad or a picture is not public, so describe the scene in words unless the service can take an upload.
