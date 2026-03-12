"use client";

import { ArrowUpRight, Bot, SendHorizontal } from "lucide-react";
import { FormEvent, useState } from "react";

import { BackendNotice } from "@/components/ui/backend-notice";
import { PageHeader } from "@/components/ui/page-header";
import { PageTransition } from "@/components/ui/page-transition";
import { askAssistant, getApiErrorMessage } from "@/lib/api";
import type { ChatMessage } from "@/lib/types";

const quickPrompts = [
  "When will peak demand occur?",
  "Which zone consumes the most energy?",
  "How can the city reduce energy consumption?",
];

export default function AssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Control center assistant online. Ask about peak demand, zone performance, or how to optimize city energy usage.",
    },
  ]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitPrompt(prompt: string) {
    if (!prompt.trim() || loading) {
      return;
    }

    setMessages((current) => [...current, { role: "user", content: prompt }]);
    setQuestion("");
    setLoading(true);

    try {
      const response = await askAssistant(prompt);
      const assistantText = [response.answer, ...response.hints.map((hint) => `- ${hint}`)].join("\n");
      setMessages((current) => [...current, { role: "assistant", content: assistantText }]);
      setError(null);
    } catch (currentError) {
      setError(getApiErrorMessage(currentError));
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: "I could not reach the backend assistant service. Reconnect the API and try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitPrompt(question);
  }

  return (
    <PageTransition>
      <div className="space-y-8 pb-8">
        <PageHeader
          eyebrow="AI Assistant"
          title="Talk to the energy copilot"
          description="A lightweight operations assistant that interprets demand trends, highlights the most stressed zones, and suggests practical energy-saving actions."
        />

        {error ? (
          <BackendNotice
            tone="error"
            title="Assistant backend unavailable"
            message={error}
          />
        ) : null}

        <section className="grid gap-6 xl:grid-cols-[0.72fr_1.28fr]">
          <div className="glass-panel rounded-[30px] p-6">
            <div className="mb-6 flex items-center gap-3">
              <Bot className="h-5 w-5 text-sky-300" />
              <div>
                <h3 className="text-xl font-semibold text-white">Suggested prompts</h3>
                <p className="text-sm text-slate-400">Fast operational questions for city operators.</p>
              </div>
            </div>
            <div className="space-y-3">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => void submitPrompt(prompt)}
                  disabled={loading}
                  className="flex w-full items-center justify-between rounded-2xl border border-white/8 bg-white/4 px-4 py-4 text-left text-sm text-slate-200 transition hover:border-sky-400/25 hover:bg-sky-400/8 disabled:opacity-60"
                >
                  <span>{prompt}</span>
                  <ArrowUpRight className="h-4 w-4 text-sky-300" />
                </button>
              ))}
            </div>
          </div>

          <div className="glass-panel rounded-[30px] p-6">
            <div className="scroll-fade h-[420px] space-y-4 overflow-y-auto pr-2">
              {messages.map((message, index) => (
                <div key={`${message.role}-${index}`} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[80%] rounded-[26px] px-5 py-4 text-sm leading-7 ${
                      message.role === "user"
                        ? "bg-sky-400/15 text-sky-50"
                        : "border border-white/8 bg-white/4 text-slate-200"
                    }`}
                  >
                    <div className="whitespace-pre-line">{message.content}</div>
                  </div>
                </div>
              ))}
              {loading ? (
                <div className="flex justify-start">
                  <div className="rounded-[26px] border border-white/8 bg-white/4 px-5 py-4 text-sm text-slate-400">
                    Analyzing grid context...
                  </div>
                </div>
              ) : null}
            </div>

            <form onSubmit={handleSubmit} className="mt-6 flex gap-3">
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Ask about peak demand, zones, or optimization"
                className="flex-1 rounded-full border border-white/10 bg-slate-950/60 px-5 py-4 text-sm outline-none transition focus:border-sky-400/35"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-full border border-sky-300/25 bg-sky-400/15 px-5 py-4 text-sm font-medium text-white transition hover:bg-sky-400/22 disabled:opacity-60"
              >
                <SendHorizontal className="h-4 w-4" />
                Send
              </button>
            </form>
          </div>
        </section>
      </div>
    </PageTransition>
  );
}
