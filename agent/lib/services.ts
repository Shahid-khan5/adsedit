// Outside services a person can connect with their own account. Add one here and it works everywhere.
export type Service = { name: string; about: string; mcp: string; authServer: string; scope: string };

export const services: Record<string, Service> = {
  elevenlabs: {
    name: "ElevenLabs",
    about: "Studio voice-overs, custom sound effects, background music, and video clips using your own ElevenLabs credits.",
    mcp: "https://api.elevenlabs.io/v1/mcp-creative",
    authServer: "https://api.us.elevenlabs.io",
    scope: "text_to_speech voice_generation image_video_generation flows user_read",
  },
  higgsfield: {
    name: "Higgsfield",
    about: "Cinematic video ads, motion shots, and styled product visuals using your own Higgsfield credits.",
    mcp: "https://mcp.higgsfield.ai/mcp",
    authServer: "https://mcp.higgsfield.ai",
    scope: "openid email offline_access",
  },
};
