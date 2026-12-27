type Part = { type?: string; text?: string; toolName?: string; output?: unknown };
type Message = { role: string; content: string | readonly Part[] };

/** Everything the person wrote or picked themselves, with the lines of their files. */
export function userWords(messages: readonly unknown[]): string {
  return (messages as Message[])
    .flatMap(({ role, content }) => {
      if (role === "user") return typeof content === "string" ? [content] : content.map((part) => part.text ?? "");
      if (role === "tool" && typeof content !== "string")
        return content.filter((part) => part.toolName === "ask_question").map((part) => JSON.stringify(part.output));
      return [];
    })
    .filter(Boolean)
    .join("\n");
}

/** True when they answered a question already. */
export const wasAsked = (messages: readonly unknown[]) =>
  (messages as Message[]).some(({ role, content }) => role === "tool" && typeof content !== "string" && content.some((part) => part.toolName === "ask_question"));
