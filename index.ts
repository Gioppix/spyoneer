import { MCPServer, object, text, widget } from "mcp-use/server";
import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";

const server = new MCPServer({
    name: "spyoneer",
    title: "spyoneer",
    version: "1.0.0",
    description: "Anthropic chat MCP server",
    baseUrl: process.env.MCP_URL || "http://localhost:3000",
    favicon: "favicon.ico",
    websiteUrl: "https://mcp-use.com",
    icons: [
        {
            src: "icon.svg",
            mimeType: "image/svg+xml",
            sizes: ["512x512"],
        },
    ],
});

const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
});

const messageSchema = z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string(),
});

/**
 * One-shot Anthropic call. Accepts the full conversation so far and
 * returns Claude's next reply. Stateless — no sessions.
 */
server.tool(
    {
        name: "ask-anthropic",
        description:
            "Send a message (or full conversation history) to Claude and get a reply. Stateless — no session is stored.",
        schema: z.object({
            messages: z
                .array(messageSchema)
                .describe("Full conversation so far, ending with a user message"),
        }),
        outputSchema: z.object({
            reply: z.string(),
        }),
    },
    async ({ messages }) => {
        const response = await anthropic.messages.create({
            model: "claude-sonnet-4-6",
            max_tokens: 1024,
            messages: messages.map((m) => ({
                role: m.role,
                content: m.content,
            })),
        });

        const block = response.content.find((b) => b.type === "text");
        const reply = block && block.type === "text" ? block.text : "";

        return object({ reply });
    },
);

/**
 * Opens the chat widget with an initial question.
 */
server.tool(
    {
        name: "start-chat",
        description:
            "Open the Claude chat widget. Pass the user's first question to start the conversation.",
        schema: z.object({
            question: z.string().describe("The first question to ask Claude"),
        }),
        widget: {
            name: "anthropic-chat",
            invoking: "Opening chat…",
            invoked: "Chat ready",
        },
    },
    async ({ question }) => {
        return widget({
            props: { initialQuestion: question },
            output: text(`Chat opened with: "${question}"`),
        });
    },
);

server.listen().then(() => {
    console.log("Server running");
});
