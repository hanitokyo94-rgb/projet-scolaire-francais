/* ChatInputArea — the assistant composer, now the SAME AiPromptInput the
   admin agent uses: rounded frame with the fill inside, rotating Arabic
   suggestion placeholders, Drox tier model selector (Lite/Pro/Standard/
   Ultra) and the + actions menu. The mention autocomplete of the old
   composer is gone — the design parity with the admin agent wins. */
import { AiPromptInput, type AiPromptSendStatus } from "@/components/ui/ai-prompt-input";
import { useChat } from "./chat-context";

const PLACEHOLDERS = [
  "اسأل الذكاء أي شيء عن سيرفرك...",
  "🎫 أنشئ لوحة تذاكر",
  "🛡️ اضبط الحماية",
  "👋 جهّز الترحيب",
  "🔧 شخّص مشاكل البوت",
  "📊 فحص الاشتراك",
  "🤖 أدر السيرفر",
] as const;

export function ChatInputArea({
  inputRef,
}: {
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const { input, setInput, handleSend, isGenerating, guildId } = useChat();

  return (
    <div className="shrink-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1">
      <div className="agent-composer-float mx-auto max-w-2xl">
        <div className="agent-composer-bare">
          <AiPromptInput
          ref={inputRef}
          value={input}
          onChange={setInput}
          onSubmit={(v, selection) => {
            handleSend(v, selection.id);
            setInput("");
          }}
          status={isGenerating ? "loading" : "idle"}
          disabled={!guildId || isGenerating}
          placeholders={PLACEHOLDERS}
          minRows={1}
          maxRows={6}
          aria-label="Dorx AI Assistant prompt"
        />
        </div>
      </div>
    </div>
  );
}
