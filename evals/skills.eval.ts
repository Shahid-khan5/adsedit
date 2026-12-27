import { defineEval } from "eve/evals";

export default defineEval({
  description: "Loads the procedure for voice and video when someone asks for a video, and does not claim to have one.",
  tags: ["fast"],
  async test(t) {
    const { session } = await t.send("I sell handmade candles in Seville for 18 euros. I only want one thing from you: a video with music. Can you do that?");
    t.calledSkill("voice-and-video");
    t.log(session.transcript.slice(-600));
    t.notCalledTool("create_voice");
  },
});
