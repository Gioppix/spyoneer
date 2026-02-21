import {
    McpUseProvider,
    useWidget,
    useCallTool,
    type WidgetMetadata,
} from "mcp-use/react";
import { z } from "zod";
import { useState, useEffect, useRef } from "react";

// ─── Schema & types ───────────────────────────────────────────────────────────

const propsSchema = z.object({
    initialQuestion: z.string(),
});

type Props = z.infer<typeof propsSchema>;

interface Message {
    role: "user" | "assistant";
    content: string;
}

export const widgetMetadata: WidgetMetadata = {
    description: "Interactive Claude chat widget",
    props: propsSchema,
    exposeAsTool: false,
    metadata: {
        invoking: "Opening chat…",
        invoked: "Chat ready",
    },
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function AnthropicChat() {
    const { props, isPending } = useWidget<Props>();
    const { callToolAsync, isPending: isAsking } = useCallTool("ask-anthropic");

    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState("");
    const [initialized, setInitialized] = useState(false);
    const bottomRef = useRef<HTMLDivElement>(null);

    // Auto-scroll on new messages
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isAsking]);

    // Send the initial question as soon as props arrive
    useEffect(() => {
        if (isPending || initialized) return;
        setInitialized(true);

        const firstQuestion = props.initialQuestion;
        const userMsg: Message = { role: "user", content: firstQuestion };
        setMessages([userMsg]);

        callToolAsync({ messages: [userMsg] })
            .then((result) => {
                const reply = (result.structuredContent as { reply: string } | undefined)?.reply ?? "";
                setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
            })
            .catch(() => {
                setMessages((prev) => [
                    ...prev,
                    { role: "assistant", content: "Error reaching Claude. Please try again." },
                ]);
            });
    }, [isPending, initialized, props.initialQuestion, callToolAsync]);

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        const text = input.trim();
        if (!text || isAsking) return;

        setInput("");
        const userMsg: Message = { role: "user", content: text };
        const nextMessages = [...messages, userMsg];
        setMessages(nextMessages);

        try {
            const result = await callToolAsync({ messages: nextMessages });
            const reply = (result.structuredContent as { reply: string } | undefined)?.reply ?? "";
            setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
        } catch {
            setMessages((prev) => [
                ...prev,
                { role: "assistant", content: "Error reaching Claude. Please try again." },
            ]);
        }
    };

    // ── Loading state ─────────────────────────────────────────────────────────
    if (isPending) {
        return (
            <McpUseProvider autoSize>
                <div style={s.loading}>Opening chat…</div>
            </McpUseProvider>
        );
    }

    const canSend = input.trim().length > 0 && !isAsking;

    // ── Chat UI ───────────────────────────────────────────────────────────────
    return (
        <McpUseProvider autoSize>
            <style>{dotCss}</style>

            <div style={s.shell}>
                {/* Header */}
                <div style={s.header}>
                    <span style={s.headerTitle}>Claude</span>
                    {isAsking && <span style={s.headerSub}>typing…</span>}
                </div>

                {/* Message feed */}
                <div style={s.feed}>
                    {messages.map((msg, i) => (
                        <div
                            key={i}
                            style={{
                                ...s.row,
                                justifyContent: msg.role === "user" ? "flex-end" : "flex-start",
                            }}
                        >
                            {msg.role === "assistant" && <div style={s.avatar}>C</div>}
                            <div style={msg.role === "user" ? s.bubbleUser : s.bubbleAssistant}>
                                {msg.content}
                            </div>
                        </div>
                    ))}

                    {/* Typing indicator while waiting for Claude */}
                    {isAsking && (
                        <div style={{ ...s.row, justifyContent: "flex-start" }}>
                            <div style={s.avatar}>C</div>
                            <div style={s.typingBubble}>
                                <span className="dot" />
                                <span className="dot" />
                                <span className="dot" />
                            </div>
                        </div>
                    )}

                    <div ref={bottomRef} />
                </div>

                {/* Input */}
                <form onSubmit={handleSend} style={s.inputRow}>
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Ask a follow-up…"
                        disabled={isAsking}
                        style={{ ...s.input, background: isAsking ? "#f3f4f6" : "#fff" }}
                    />
                    <button
                        type="submit"
                        disabled={!canSend}
                        style={{
                            ...s.sendBtn,
                            background: canSend ? "#4f46e5" : "#d1d5db",
                            cursor: canSend ? "pointer" : "not-allowed",
                        }}
                    >
                        Send
                    </button>
                </form>
            </div>
        </McpUseProvider>
    );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s: Record<string, React.CSSProperties> = {
    loading: {
        padding: 24,
        textAlign: "center",
        color: "#6b7280",
        fontFamily: "system-ui, sans-serif",
    },
    shell: {
        fontFamily: "system-ui, -apple-system, sans-serif",
        display: "flex",
        flexDirection: "column",
        height: 520,
        border: "1px solid #e5e7eb",
        borderRadius: 16,
        overflow: "hidden",
        background: "#fff",
    },
    header: {
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "12px 18px",
        background: "#1e1b4b",
        color: "#fff",
        fontSize: 14,
        fontWeight: 600,
    },
    headerTitle: { flex: 1 },
    headerSub: { fontSize: 12, opacity: 0.6, fontWeight: 400 },
    feed: {
        flex: 1,
        overflowY: "auto",
        padding: "16px 14px",
        display: "flex",
        flexDirection: "column",
        gap: 12,
        background: "#f9fafb",
    },
    row: { display: "flex", alignItems: "flex-end", gap: 8 },
    avatar: {
        width: 28,
        height: 28,
        borderRadius: "50%",
        background: "#4f46e5",
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 12,
        fontWeight: 700,
        flexShrink: 0,
    },
    bubbleUser: {
        maxWidth: "72%",
        padding: "10px 14px",
        borderRadius: "18px 18px 4px 18px",
        background: "#4f46e5",
        color: "#fff",
        fontSize: 14,
        lineHeight: 1.55,
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
        boxShadow: "0 1px 3px rgba(0,0,0,.12)",
    },
    bubbleAssistant: {
        maxWidth: "72%",
        padding: "10px 14px",
        borderRadius: "18px 18px 18px 4px",
        background: "#fff",
        color: "#111827",
        fontSize: 14,
        lineHeight: 1.55,
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
        boxShadow: "0 1px 3px rgba(0,0,0,.08)",
    },
    typingBubble: {
        padding: "12px 16px",
        borderRadius: "18px 18px 18px 4px",
        background: "#fff",
        display: "flex",
        gap: 5,
        alignItems: "center",
        boxShadow: "0 1px 3px rgba(0,0,0,.08)",
    },
    inputRow: {
        display: "flex",
        gap: 8,
        padding: "12px 14px",
        background: "#fff",
        borderTop: "1px solid #e5e7eb",
    },
    input: {
        flex: 1,
        padding: "9px 14px",
        border: "1px solid #d1d5db",
        borderRadius: 20,
        fontSize: 14,
        outline: "none",
        color: "#111827",
    },
    sendBtn: {
        padding: "9px 20px",
        border: "none",
        borderRadius: 20,
        fontSize: 14,
        fontWeight: 600,
        color: "#fff",
    },
};

const dotCss = `
.dot {
  display: inline-block;
  width: 7px; height: 7px;
  border-radius: 50%;
  background: #9ca3af;
  animation: dotBounce 1.3s ease-in-out infinite;
}
.dot:nth-child(2) { animation-delay: .2s; }
.dot:nth-child(3) { animation-delay: .4s; }
@keyframes dotBounce {
  0%, 80%, 100% { transform: translateY(0); }
  40%           { transform: translateY(-6px); }
}
`;
