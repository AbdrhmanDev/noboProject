import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, MessagesSquare, RotateCcw, Send } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import AppLayout from "../../../components/AppLayout";
import { useI18n } from "../../../i18n/I18nContext";
import { ROUTES } from "../../../utils/routes";
import { ASSISTANT_ANSWERS, ASSISTANT_TOPICS, SUGGESTED_QUESTIONS } from "../data/assistantAnswers";
import { matchAnswer } from "../utils/matchAnswer";

// Sample support chat: answers come from the local knowledge base (data/assistantAnswers.js) by
// keyword match. When the backend exposes an assistant endpoint, `reply` is the one place to swap
// for the real call -- the conversation UI stays the same.
const REPLY_DELAY_MS = 450;
const byId = Object.fromEntries(ASSISTANT_ANSWERS.map((answer) => [answer.id, answer]));
let nextId = 1;

function BotAnswer({ answer, onOpen }) {
  return (
    <>
      <div className="rounded-[16px] rounded-ee-[4px] bg-inset px-4 py-3 text-[15px] leading-7 text-ink">
        <p>{answer.intro}</p>
        <ol className="mt-1 list-decimal ps-5">
          {answer.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {answer.note && <p className="mt-1">{answer.note}</p>}
      </div>
      {answer.link && (
        <button
          type="button"
          onClick={() => onOpen(answer.link.to)}
          // Inline colour: GlobalStyle's light-theme `button` rule would override text-accent.
          style={{ color: "var(--color-accent)" }}
          className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-sm font-bold transition hover:bg-hover"
        >
          {answer.link.label}
          <ArrowLeft size={15} className="ltr:-scale-x-100" />
        </button>
      )}
    </>
  );
}

export default function SupportAssistantPage({ onLogout }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const greeting = { id: 0, role: "bot", kind: "greeting" };
  const [messages, setMessages] = useState([greeting]);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const [feedback, setFeedback] = useState({});
  const logRef = useRef(null);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, typing]);

  const reply = (botMessage) => {
    setTyping(true);
    window.setTimeout(() => {
      setTyping(false);
      setMessages((current) => [...current, { id: nextId++, role: "bot", ...botMessage }]);
    }, REPLY_DELAY_MS);
  };

  const ask = (text, answer) => {
    const question = text.trim();
    if (!question || typing) return;
    setMessages((current) => [...current, { id: nextId++, role: "user", text: question }]);
    setDraft("");
    const found = answer ?? matchAnswer(question);
    reply(found ? { kind: "answer", answer: found } : { kind: "notFound" });
  };

  const openTopic = (topic) => {
    if (typing) return;
    setMessages((current) => [...current, { id: nextId++, role: "user", text: topic.label }]);
    reply({ kind: "topic", topic });
  };

  const restart = () => {
    setMessages([greeting]);
    setFeedback({});
    setDraft("");
  };

  const questionButton = (answer) => (
    <button
      key={answer.id}
      type="button"
      onClick={() => ask(answer.question, answer)}
      disabled={typing}
      className="min-h-10 rounded-full border border-line bg-surface px-3.5 text-sm font-semibold text-muted transition hover:bg-hover hover:text-ink disabled:opacity-50"
    >
      {answer.question}
    </button>
  );

  const renderBot = (message) => {
    if (message.kind === "greeting") {
      return <div className="rounded-[16px] rounded-ee-[4px] bg-inset px-4 py-3 text-[15px] leading-7 text-ink">{t("support.assistant.greeting")}</div>;
    }
    if (message.kind === "topic") {
      const questions = ASSISTANT_ANSWERS.filter((answer) => answer.topic === message.topic.id);
      return (
        <>
          <div className="rounded-[16px] rounded-ee-[4px] bg-inset px-4 py-3 text-[15px] leading-7 text-ink">{t("support.assistant.topicIntro")}</div>
          <div className="mt-2 flex flex-wrap gap-2">{questions.map(questionButton)}</div>
        </>
      );
    }
    if (message.kind === "notFound") {
      return (
        <>
          <div className="rounded-[16px] rounded-ee-[4px] bg-inset px-4 py-3 text-[15px] leading-7 text-ink">{t("support.assistant.notFound")}</div>
          <div className="mt-2 flex flex-wrap gap-2">{SUGGESTED_QUESTIONS.map((id) => questionButton(byId[id]))}</div>
        </>
      );
    }
    const vote = feedback[message.id];
    return (
      <>
        <BotAnswer answer={message.answer} onOpen={navigate} />
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-subtle">
          {vote ? (
            <span>{t("support.assistant.thanks")}</span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              {t("support.assistant.helpful")}
              {["yes", "no"].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFeedback((current) => ({ ...current, [message.id]: value }))}
                  className="min-h-8 min-w-10 rounded-lg border border-line bg-surface px-2 text-[13px] font-semibold text-muted transition hover:bg-hover"
                >
                  {t(`support.assistant.${value}`)}
                </button>
              ))}
            </span>
          )}
          <span>{t("support.assistant.source", { source: message.answer.source })}</span>
        </div>
      </>
    );
  };

  return (
    <AppLayout onLogout={onLogout} activePath={ROUTES.SUPPORT_ASSISTANT}>
      <div className="mx-auto grid max-w-[1180px] gap-3.5 lg:h-[calc(100dvh-7.5rem)] lg:min-h-[560px] lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="flex h-[78dvh] min-h-0 flex-col overflow-hidden rounded-[18px] border border-line bg-surface lg:h-auto">
          <header className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
              <MessagesSquare size={20} />
            </span>
            <div className="min-w-0">
              <h1 className="flex items-center gap-2 text-[17px] font-extrabold text-ink">
                {t("nav.supportAssistant")}
                <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-bold text-warning">{t("support.assistant.sampleBadge")}</span>
              </h1>
              <p className="truncate text-[13px] text-subtle">{t("support.assistant.subtitle")}</p>
            </div>
            <button
              type="button"
              onClick={restart}
              className="ms-auto inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-sm font-bold text-muted transition hover:bg-hover"
            >
              <RotateCcw size={15} />
              <span className="hidden sm:inline">{t("support.assistant.newChat")}</span>
            </button>
          </header>

          <div ref={logRef} className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-4 py-5 sm:px-5" aria-live="polite">
            {messages.map((message) =>
              message.role === "user" ? (
                <div key={message.id} className="max-w-[88%] self-start rounded-[16px] rounded-es-[4px] bg-accent px-3.5 py-2.5 text-[15px] leading-7" style={{ color: "#fff" }}>
                  {message.text}
                </div>
              ) : (
                <div key={message.id} className="max-w-[88%] self-end sm:max-w-[78%]">
                  {renderBot(message)}
                </div>
              ),
            )}
            {typing && (
              <div className="self-end rounded-[16px] bg-inset px-4 py-3" aria-label={t("support.assistant.typing")}>
                <span className="flex gap-1">
                  {[0, 1, 2].map((dot) => (
                    <span key={dot} className="h-2 w-2 animate-pulse rounded-full bg-subtle" style={{ animationDelay: `${dot * 150}ms` }} />
                  ))}
                </span>
              </div>
            )}
          </div>

          {messages.length === 1 && (
            <div className="flex flex-wrap gap-2 px-4 pb-3 sm:px-5">{SUGGESTED_QUESTIONS.map((id) => questionButton(byId[id]))}</div>
          )}

          <form
            className="flex gap-2 border-t border-line p-3"
            onSubmit={(event) => {
              event.preventDefault();
              ask(draft);
            }}
          >
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t("support.assistant.placeholder")}
              aria-label={t("support.assistant.placeholder")}
              className="h-[50px] min-w-0 flex-1 rounded-[14px] border border-line bg-inset px-4 text-base text-ink outline-none transition focus:border-accent"
            />
            <button
              type="submit"
              disabled={!draft.trim() || typing}
              style={{ color: "#fff" }}
              className="inline-flex h-[50px] shrink-0 items-center gap-2 rounded-[14px] bg-accent px-5 text-[15px] font-extrabold transition hover:brightness-110 disabled:opacity-50"
            >
              <Send size={16} className="rtl:-scale-x-100" />
              <span className="hidden sm:inline">{t("support.assistant.send")}</span>
            </button>
          </form>
        </section>

        <aside className="grid content-start gap-3.5">
          <section className="rounded-[18px] border border-line bg-surface p-4">
            <h2 className="mb-2 text-[15px] font-extrabold text-ink">{t("support.assistant.topics")}</h2>
            <div className="grid gap-0.5">
              {ASSISTANT_TOPICS.map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => openTopic(topic)}
                  disabled={typing}
                  className="flex min-h-11 items-center justify-between rounded-[10px] px-2.5 text-start text-sm font-semibold text-ink transition hover:bg-inset disabled:opacity-50"
                >
                  {topic.label}
                  <span className="text-xs font-semibold text-subtle">{ASSISTANT_ANSWERS.filter((answer) => answer.topic === topic.id).length}</span>
                </button>
              ))}
            </div>
          </section>
          <section className="rounded-[18px] border border-line bg-surface p-4">
            <h2 className="text-[15px] font-extrabold text-ink">{t("support.assistant.humanTitle")}</h2>
            <p className="mt-1 text-[13px] leading-6 text-subtle">{t("support.assistant.humanText")}</p>
            {/* Design only: no support number yet, so it doesn't open WhatsApp. When there is one,
                make it a link to https://wa.me/<number>. */}
            <button
              type="button"
              aria-disabled="true"
              title={t("support.assistant.whatsappSoon")}
              style={{ color: "#fff", background: "#25D366" }}
              className="mt-3 flex min-h-12 w-full cursor-default items-center justify-center gap-2 rounded-xl text-[15px] font-extrabold"
            >
              <FaWhatsapp size={22} aria-hidden="true" />
              {t("support.assistant.whatsapp")}
            </button>
            <p className="mt-1.5 text-center text-xs text-subtle">{t("support.assistant.whatsappSoon")}</p>
          </section>
          <p className="px-1 text-xs leading-5 text-subtle">{t("support.assistant.sampleNotice")}</p>
        </aside>
      </div>
    </AppLayout>
  );
}
