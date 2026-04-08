import { ScrollArea } from "@/components/ui/scroll-area";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Bot,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Send,
  Sparkles,
  StopCircle,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { AIMessage } from "../backend.d";
import {
  useCreateAISession,
  useGetAIHistory,
  useListAISessions,
  useSendAIMessage,
} from "../hooks/useQueries";

const USERNAME_KEY = "ghostchat_username";

function getStoredUsername(): string | null {
  return sessionStorage.getItem(USERNAME_KEY);
}

function saveUsername(name: string) {
  sessionStorage.setItem(USERNAME_KEY, name);
}

function formatRelativeDate(timestamp: bigint): string {
  const ms = Number(timestamp) / 1_000_000;
  const d = new Date(ms);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHour = Math.floor(diffMs / 3600000);
  const diffDay = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatTime(timestamp: bigint): string {
  const ms = Number(timestamp) / 1_000_000;
  return new Date(ms).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ---- Clean text for TTS ----
function cleanTextForSpeech(text: string): string {
  return (
    text
      // Remove markdown bold/italic
      .replace(/\*{1,3}([^*]+)\*{1,3}/g, "$1")
      // Remove markdown headers (## Title → Title)
      .replace(/^#{1,6}\s+/gm, "")
      // Remove inline code backticks
      .replace(/`([^`]*)`/g, "$1")
      // Remove fenced code blocks
      .replace(/```[\s\S]*?```/g, "")
      // Collapse multiple whitespace/newlines
      .replace(/[\r\n\s]+/g, " ")
      .trim()
  );
}

function TypingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      className="flex items-start gap-2"
    >
      <div className="w-6 h-6 rounded-full bg-card border border-border flex items-center justify-center shrink-0 mt-0.5">
        <Bot size={12} className="text-muted-foreground" />
      </div>
      <div className="bg-card border border-border px-4 py-3">
        <div className="flex items-center gap-1.5">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-muted-foreground"
              animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1, 0.8] }}
              transition={{
                duration: 1.2,
                repeat: Number.POSITIVE_INFINITY,
                delay: i * 0.2,
                ease: "easeInOut",
              }}
            />
          ))}
        </div>
      </div>
    </motion.div>
  );
}

// ---- AI Conductor waveform ----
function AIConductor({ isVisible }: { isVisible: boolean }) {
  const barKeys = ["b1", "b2", "b3", "b4", "b5", "b6", "b7"];
  const bars = [0.4, 0.7, 1, 0.8, 0.5, 0.9, 0.6];
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.25 }}
          className="overflow-hidden"
        >
          <div className="flex items-center gap-2 px-4 py-2 border-t border-border/60 bg-card/50">
            <span className="text-[9px] text-muted-foreground/50 font-mono tracking-widest uppercase shrink-0">
              AI
            </span>
            <div className="flex items-center gap-0.5 h-5">
              {bars.map((baseH, i) => (
                <motion.span
                  key={barKeys[i]}
                  className="w-0.5 bg-foreground/60 rounded-full"
                  animate={{
                    height: [
                      `${baseH * 8}px`,
                      `${Math.min(baseH * 20, 20)}px`,
                      `${baseH * 8}px`,
                    ],
                  }}
                  transition={{
                    duration: 0.6 + i * 0.05,
                    repeat: Number.POSITIVE_INFINITY,
                    delay: i * 0.08,
                    ease: "easeInOut",
                  }}
                  style={{ height: `${baseH * 8}px` }}
                />
              ))}
            </div>
            <span className="text-[9px] text-muted-foreground/50 font-mono tracking-widest uppercase">
              Thinking...
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface SessionListProps {
  sessions: Array<{
    id: string;
    username: string;
    createdAt: bigint;
    lastMessage: string;
    messageCount: bigint;
  }>;
  currentSessionId: string | null;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  isCreating: boolean;
}

function SessionList({
  sessions,
  currentSessionId,
  onSelect,
  onNewChat,
  isCreating,
}: SessionListProps) {
  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b border-border shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Sparkles size={14} className="text-muted-foreground" />
            <span className="font-display text-sm font-semibold tracking-tight">
              AI Chats
            </span>
          </div>
          <button
            type="button"
            data-ocid="ai.new_chat_button"
            onClick={onNewChat}
            disabled={isCreating}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border border-border px-2.5 py-1.5 transition-colors hover:bg-card disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isCreating ? (
              <Loader2 size={11} className="animate-spin" />
            ) : (
              <Plus size={11} />
            )}
            New
          </button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="py-1">
          {sessions.length === 0 ? (
            <div
              data-ocid="ai.sessions.empty_state"
              className="px-4 py-8 text-center"
            >
              <p className="text-xs text-muted-foreground/50">No chats yet</p>
            </div>
          ) : (
            sessions.map((session, idx) => (
              <button
                key={session.id}
                type="button"
                data-ocid={`ai.sessions.item.${idx + 1}`}
                onClick={() => onSelect(session.id)}
                className={`w-full text-left px-4 py-3 transition-colors hover:bg-card border-b border-border/40 ${
                  currentSessionId === session.id
                    ? "bg-card border-l-2 border-l-foreground"
                    : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <span className="text-xs font-medium text-foreground truncate">
                    Chat #{sessions.length - idx}
                  </span>
                  <span className="text-[10px] text-muted-foreground/60 shrink-0">
                    {formatRelativeDate(session.createdAt)}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                  {session.lastMessage ||
                    `${Number(session.messageCount)} messages`}
                </p>
              </button>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

// ---- Speech Recognition Hook ----
function useSpeechRecognition(onResult: (text: string) => void) {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    setIsSupported(!!SpeechRecognitionAPI);
  }, []);

  const startListening = useCallback(() => {
    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) return;

    if (recognitionRef.current) {
      recognitionRef.current.abort();
    }

    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "hi-IN"; // Hindi support; falls back to English

    recognition.onstart = () => setIsListening(true);

    recognition.onresult = (event: any) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      if (transcript.trim()) {
        onResult(transcript.trim());
      }
    };

    recognition.onerror = (event: any) => {
      setIsListening(false);
      // Only show error for non-trivial issues
      if (event.error !== "no-speech" && event.error !== "aborted") {
        toast.error(`Microphone error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      toast.error(
        "Could not start microphone. Please allow microphone access.",
      );
    }
  }, [onResult]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
  }, []);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  return { isListening, isSupported, startListening, stopListening };
}

// ---- Pick best TTS voice ----
function pickBestVoice(
  voices: SpeechSynthesisVoice[],
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;

  // Priority 1: Google voices (most natural)
  const googleVoice = voices.find((v) => v.name.includes("Google"));
  if (googleVoice) return googleVoice;

  // Priority 2: Microsoft voices (also high quality)
  const microsoftVoice = voices.find((v) => v.name.includes("Microsoft"));
  if (microsoftVoice) return microsoftVoice;

  // Priority 3: Neural or Natural in the name
  const neuralVoice = voices.find(
    (v) => v.name.includes("Natural") || v.name.includes("Neural"),
  );
  if (neuralVoice) return neuralVoice;

  // Priority 4: English local service voice
  const localEnglish = voices.find(
    (v) => v.lang.startsWith("en") && v.localService,
  );
  if (localEnglish) return localEnglish;

  // Priority 5: Any English voice
  const anyEnglish = voices.find((v) => v.lang.startsWith("en"));
  if (anyEnglish) return anyEnglish;

  // Fallback: first available
  return voices[0];
}

// ---- Text-to-Speech Hook ----
function useTextToSpeech() {
  // Default ON so auto-answer works immediately
  const [isTTSOn, setIsTTSOn] = useState(true);
  const [isSupported, setIsSupported] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  // Cache the best voice once found
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);

  useEffect(() => {
    setIsSupported("speechSynthesis" in window);
  }, []);

  // Load and cache best voice; update when voices change
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;

    const loadVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      voiceRef.current = pickBestVoice(voices);
    };

    loadVoice();
    window.speechSynthesis.onvoiceschanged = loadVoice;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!isSupported || !isTTSOn || !text.trim()) return;
      // Cancel any ongoing speech
      window.speechSynthesis.cancel();

      const cleaned = cleanTextForSpeech(text);
      if (!cleaned) return;

      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.rate = 0.92;
      utterance.pitch = 1.05;
      utterance.volume = 1;

      // Use cached best voice; if voices weren't loaded yet, try again now
      if (!voiceRef.current) {
        voiceRef.current = pickBestVoice(window.speechSynthesis.getVoices());
      }
      if (voiceRef.current) {
        utterance.voice = voiceRef.current;
      }

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    },
    [isSupported, isTTSOn],
  );

  const stop = useCallback(() => {
    if (isSupported) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  }, [isSupported]);

  const toggle = useCallback(() => {
    setIsTTSOn((prev) => {
      if (prev) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
      }
      return !prev;
    });
  }, []);

  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel();
    };
  }, []);

  return { isTTSOn, isSupported, isSpeaking, speak, stop, toggle };
}

export default function AIChatPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState<string | null>(getStoredUsername);
  const [nameInput, setNameInput] = useState("");
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [messageText, setMessageText] = useState("");
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [hasInitialized, setHasInitialized] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Track how many messages we've already spoken to avoid re-speaking
  const lastSpokenLengthRef = useRef<number>(0);

  const isActive = !!username;

  const { data: sessions, isLoading: sessionsLoading } = useListAISessions(
    username ?? "",
    isActive,
  );

  const { data: messages, isLoading: messagesLoading } = useGetAIHistory(
    currentSessionId ?? "",
    username ?? "",
    isActive && !!currentSessionId,
  );

  const createSession = useCreateAISession();
  const sendMessage = useSendAIMessage();

  // ---- TTS ----
  const {
    isTTSOn,
    isSupported: ttsSupported,
    isSpeaking,
    speak,
    stop,
    toggle: toggleTTS,
  } = useTextToSpeech();

  // AUTO-ANSWER: speak every new AI message automatically
  useEffect(() => {
    if (!messages || messages.length === 0) return;
    if (messages.length <= lastSpokenLengthRef.current) return;
    lastSpokenLengthRef.current = messages.length;

    const lastMsg = messages[messages.length - 1];
    // Only auto-speak AI messages (not user messages), and only when not still loading
    if (lastMsg && lastMsg.role !== "user" && !isAiThinking) {
      speak(lastMsg.content);
    }
  }, [messages, isAiThinking, speak]);

  // ---- STT: auto-send after transcription ----
  const handleSpeechResult = useCallback(
    (transcript: string) => {
      setMessageText(transcript);
      // Auto-send the voice message after a short pause so user sees the text
      setTimeout(() => {
        if (
          transcript.trim() &&
          currentSessionId &&
          username &&
          !isAiThinking
        ) {
          setMessageText("");
          setIsAiThinking(true);
          sendMessage
            .mutateAsync({
              sessionId: currentSessionId,
              username,
              userMessage: transcript.trim(),
            })
            .catch(() => {
              toast.error("Failed to send message");
              setMessageText(transcript);
            })
            .finally(() => {
              setIsAiThinking(false);
              inputRef.current?.focus();
            });
        }
      }, 500);
    },
    [currentSessionId, username, isAiThinking, sendMessage],
  );

  const {
    isListening,
    isSupported: sttSupported,
    startListening,
    stopListening,
  } = useSpeechRecognition(handleSpeechResult);

  const handleMicClick = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Auto-create or load most recent session
  useEffect(() => {
    if (!isActive || hasInitialized || sessionsLoading) return;
    setHasInitialized(true);

    if (sessions && sessions.length > 0) {
      const sorted = [...sessions].sort(
        (a, b) => Number(b.createdAt) - Number(a.createdAt),
      );
      setCurrentSessionId(sorted[0].id);
    } else if (sessions && sessions.length === 0) {
      createSession.mutate(username ?? "", {
        onSuccess: (id) => setCurrentSessionId(id),
        onError: () => toast.error("Failed to start AI chat"),
      });
    }
  }, [
    isActive,
    sessions,
    sessionsLoading,
    hasInitialized,
    username,
    createSession,
  ]);

  // Reset spoken count when switching sessions
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional ref mutation
  useEffect(() => {
    lastSpokenLengthRef.current = 0;
  }, [currentSessionId]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (messages?.length) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages?.length]);

  const handleNewChat = useCallback(() => {
    if (!username) return;
    createSession.mutate(username, {
      onSuccess: (id) => {
        setCurrentSessionId(id);
        setShowSidebar(false);
      },
      onError: () => toast.error("Failed to create chat"),
    });
  }, [username, createSession]);

  const handleSend = useCallback(async () => {
    if (!messageText.trim() || !currentSessionId || !username || isAiThinking)
      return;
    const text = messageText.trim();
    setMessageText("");
    setIsAiThinking(true);
    try {
      await sendMessage.mutateAsync({
        sessionId: currentSessionId,
        username,
        userMessage: text,
      });
    } catch {
      toast.error("Failed to send message");
      setMessageText(text);
    } finally {
      setIsAiThinking(false);
      inputRef.current?.focus();
    }
  }, [messageText, currentSessionId, username, isAiThinking, sendMessage]);

  const handleNameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = nameInput.trim();
    if (!name) return;
    saveUsername(name);
    setUsername(name);
  };

  const sortedSessions = sessions
    ? [...sessions].sort((a, b) => Number(b.createdAt) - Number(a.createdAt))
    : [];

  // Username entry screen
  if (!username) {
    return (
      <div className="phone-frame grain-overlay">
        <div className="flex flex-col min-h-dvh bg-background">
          <header className="flex items-center gap-3 px-4 py-3 border-b border-border shrink-0">
            <button
              type="button"
              onClick={() => navigate({ to: "/" })}
              className="p-1.5 -ml-1.5 text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Back"
            >
              <ArrowLeft size={20} strokeWidth={1.5} />
            </button>
            <h1 className="font-display text-base font-semibold tracking-tight">
              AI Chat
            </h1>
          </header>

          <motion.div
            className="flex-1 flex flex-col items-center justify-center px-8"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <div className="w-12 h-12 rounded-full bg-card border border-border flex items-center justify-center mb-6">
              <Bot size={22} className="text-muted-foreground" />
            </div>
            <h2 className="font-display text-2xl font-semibold tracking-tight mb-2 text-center">
              Meet Ghost AI
            </h2>
            <p className="text-sm text-muted-foreground text-center mb-8 leading-relaxed">
              Your private AI assistant. Conversations are saved just for you.
            </p>
            <form
              onSubmit={handleNameSubmit}
              className="w-full max-w-sm flex flex-col gap-3"
            >
              <input
                data-ocid="ai.username.input"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Enter your name..."
                autoComplete="off"
                className="w-full bg-card border border-border text-foreground px-4 py-3.5 text-sm font-body placeholder:text-muted-foreground/30 focus:outline-none focus:border-foreground/40 transition-colors"
              />
              <button
                type="submit"
                data-ocid="ai.username.submit_button"
                disabled={!nameInput.trim()}
                className="w-full bg-primary text-primary-foreground font-body text-sm font-medium tracking-wide py-4 px-8 transition-all duration-200 hover:bg-primary/90 active:scale-[0.98] uppercase disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Start Chatting
              </button>
            </form>
          </motion.div>
        </div>
      </div>
    );
  }

  const isInitializing =
    sessionsLoading || (sessions?.length === 0 && createSession.isPending);

  return (
    <div className="phone-frame grain-overlay">
      <div className="flex flex-col h-dvh bg-background">
        {/* Header */}
        <header className="flex items-center gap-3 px-4 py-3 border-b border-border bg-background/95 backdrop-blur-sm shrink-0">
          {showSidebar ? (
            <button
              type="button"
              data-ocid="ai.back_to_chat_button"
              onClick={() => setShowSidebar(false)}
              className="p-1.5 -ml-1.5 text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Back to chat"
            >
              <ArrowLeft size={20} strokeWidth={1.5} />
            </button>
          ) : (
            <button
              type="button"
              data-ocid="ai.back_home_button"
              onClick={() => navigate({ to: "/" })}
              className="p-1.5 -ml-1.5 text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Back"
            >
              <ArrowLeft size={20} strokeWidth={1.5} />
            </button>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <Bot size={13} className="text-muted-foreground shrink-0" />
              <h1 className="font-display text-base font-semibold tracking-tight truncate">
                {showSidebar ? "Chat History" : "Ghost AI"}
              </h1>
            </div>
            {!showSidebar && currentSessionId && (
              <div className="flex items-center gap-1.5 mt-0.5">
                <motion.span
                  className="w-1.5 h-1.5 rounded-full bg-white"
                  animate={{ opacity: [1, 0.3, 1] }}
                  transition={{
                    duration: 2,
                    repeat: Number.POSITIVE_INFINITY,
                    ease: "easeInOut",
                  }}
                />
                <p className="text-[11px] text-muted-foreground">
                  AI Online · {username}
                </p>
              </div>
            )}
          </div>

          {!showSidebar && (
            <div className="flex items-center gap-1.5">
              {/* Stop speaking button — only visible when TTS is active */}
              <AnimatePresence>
                {ttsSupported && isSpeaking && (
                  <motion.button
                    type="button"
                    data-ocid="ai.tts.stop_button"
                    onClick={stop}
                    aria-label="Stop speaking"
                    title="Stop speaking"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.15 }}
                    className="flex items-center gap-1 text-[10px] border px-2 py-1.5 transition-colors tracking-wider uppercase border-destructive/50 text-destructive bg-destructive/10 hover:bg-destructive/20"
                  >
                    <StopCircle size={12} strokeWidth={1.5} />
                    Stop
                  </motion.button>
                )}
              </AnimatePresence>

              {/* Auto-answer / TTS toggle - shown prominently */}
              {ttsSupported && (
                <button
                  type="button"
                  data-ocid="ai.tts.toggle"
                  onClick={toggleTTS}
                  aria-label={isTTSOn ? "Auto-answer ON" : "Auto-answer OFF"}
                  title={
                    isTTSOn
                      ? "Auto-answer ON — click to mute"
                      : "Auto-answer OFF — click to enable"
                  }
                  className={`flex items-center gap-1 text-[10px] border px-2 py-1.5 transition-colors tracking-wider uppercase ${
                    isTTSOn
                      ? "border-foreground/30 text-foreground bg-card"
                      : "border-border text-muted-foreground/40 hover:text-muted-foreground"
                  }`}
                >
                  {isTTSOn ? (
                    <Volume2 size={12} strokeWidth={1.5} />
                  ) : (
                    <VolumeX size={12} strokeWidth={1.5} />
                  )}
                  Auto
                </button>
              )}

              <button
                type="button"
                data-ocid="ai.sessions.toggle"
                onClick={() => setShowSidebar(true)}
                className="text-[10px] text-muted-foreground hover:text-foreground border border-border px-2.5 py-1.5 transition-colors hover:bg-card tracking-wider uppercase"
              >
                History
              </button>
            </div>
          )}
        </header>

        {/* Main content */}
        <div className="flex flex-1 min-h-0">
          {/* Sidebar */}
          <AnimatePresence>
            {showSidebar && (
              <motion.div
                key="sidebar"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                className="absolute inset-0 top-[53px] z-10 bg-background flex flex-col"
                data-ocid="ai.sessions.panel"
              >
                <SessionList
                  sessions={sortedSessions}
                  currentSessionId={currentSessionId}
                  onSelect={(id) => {
                    setCurrentSessionId(id);
                    setShowSidebar(false);
                  }}
                  onNewChat={handleNewChat}
                  isCreating={createSession.isPending}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Chat area */}
          <div className="flex flex-col flex-1 min-h-0 min-w-0">
            <div
              data-ocid="ai.chat.list"
              className="flex-1 overflow-y-auto overscroll-contain"
              style={{ scrollbarWidth: "thin" }}
            >
              <div className="px-4 py-4 space-y-3 min-h-full flex flex-col justify-end">
                {isInitializing && (
                  <div
                    data-ocid="ai.chat.loading_state"
                    className="flex items-center justify-center py-16"
                  >
                    <div className="flex flex-col items-center gap-3">
                      <Loader2
                        size={18}
                        className="animate-spin text-muted-foreground"
                      />
                      <p className="text-xs text-muted-foreground tracking-widest uppercase">
                        Starting AI...
                      </p>
                    </div>
                  </div>
                )}

                {!isInitializing && messagesLoading && (
                  <div
                    data-ocid="ai.chat.loading_state"
                    className="flex items-center justify-center py-16"
                  >
                    <Loader2
                      size={18}
                      className="animate-spin text-muted-foreground"
                    />
                  </div>
                )}

                {!isInitializing &&
                  !messagesLoading &&
                  currentSessionId &&
                  (!messages || messages.length === 0) && (
                    <motion.div
                      data-ocid="ai.chat.empty_state"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex flex-col items-center justify-center py-16 text-center px-8"
                    >
                      <div className="w-12 h-12 rounded-full bg-card border border-border flex items-center justify-center mb-4">
                        <Sparkles size={18} className="text-muted-foreground" />
                      </div>
                      <p className="text-sm text-muted-foreground font-medium mb-1">
                        Ask me anything
                      </p>
                      <p className="text-[11px] text-muted-foreground/50">
                        Type or tap the mic to speak. AI will answer
                        automatically.
                      </p>
                    </motion.div>
                  )}

                <AnimatePresence initial={false}>
                  {messages?.map((msg: AIMessage, idx: number) => (
                    <motion.div
                      key={msg.id}
                      data-ocid={`ai.chat.item.${idx + 1}`}
                      initial={{ opacity: 0, y: 8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      className={`flex gap-2 ${
                        msg.role === "user" ? "flex-row-reverse" : "flex-row"
                      } items-end`}
                    >
                      {msg.role !== "user" && (
                        <div className="w-6 h-6 rounded-full bg-card border border-border flex items-center justify-center shrink-0 mb-5">
                          <Bot size={11} className="text-muted-foreground" />
                        </div>
                      )}

                      <div
                        className={`flex flex-col ${
                          msg.role === "user" ? "items-end" : "items-start"
                        } max-w-[80%]`}
                      >
                        <div
                          className={`px-3.5 py-2.5 ${
                            msg.role === "user"
                              ? "bg-foreground text-background"
                              : "bg-card text-foreground border border-border"
                          }`}
                        >
                          <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
                            {msg.content}
                          </p>
                        </div>
                        <span className="text-[9px] text-muted-foreground/40 mt-1 mx-1">
                          {formatTime(msg.timestamp)}
                        </span>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>

                <AnimatePresence>
                  {isAiThinking && <TypingIndicator />}
                </AnimatePresence>

                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* AI Conductor waveform - shown when AI is thinking */}
            <AIConductor isVisible={isAiThinking} />

            {/* Input bar */}
            <div className="shrink-0 border-t border-border bg-background/95 backdrop-blur-sm chat-input-bar pt-3">
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  data-ocid="ai.chat.input"
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder={
                    isListening
                      ? "Listening..."
                      : isAiThinking
                        ? "AI is thinking..."
                        : "Ask anything..."
                  }
                  autoComplete="off"
                  disabled={!currentSessionId || isAiThinking || isInitializing}
                  className="flex-1 bg-card border border-border text-foreground px-4 py-3 text-sm font-body placeholder:text-muted-foreground/30 focus:outline-none focus:border-foreground/40 transition-colors disabled:opacity-50 min-h-[48px]"
                />

                {/* Mic button */}
                {sttSupported && (
                  <button
                    type="button"
                    data-ocid="ai.chat.toggle"
                    onClick={handleMicClick}
                    disabled={
                      !currentSessionId || isAiThinking || isInitializing
                    }
                    aria-label={
                      isListening ? "Stop listening" : "Start voice input"
                    }
                    title={isListening ? "Stop listening" : "Speak a message"}
                    className={`relative w-11 h-12 flex items-center justify-center border border-border transition-all disabled:opacity-30 disabled:cursor-not-allowed shrink-0 ${
                      isListening
                        ? "bg-destructive/10 border-destructive/40 text-destructive"
                        : "bg-card text-muted-foreground hover:text-foreground hover:bg-card/80"
                    }`}
                  >
                    {isListening && (
                      <motion.span
                        className="absolute inset-0 rounded-sm border border-destructive/50"
                        animate={{
                          scale: [1, 1.15, 1],
                          opacity: [0.6, 0, 0.6],
                        }}
                        transition={{
                          duration: 1.4,
                          repeat: Number.POSITIVE_INFINITY,
                          ease: "easeInOut",
                        }}
                      />
                    )}
                    {isListening ? (
                      <MicOff size={16} strokeWidth={1.5} />
                    ) : (
                      <Mic size={16} strokeWidth={1.5} />
                    )}
                  </button>
                )}

                {/* Send button */}
                <button
                  type="button"
                  data-ocid="ai.chat.submit_button"
                  onClick={handleSend}
                  disabled={
                    !messageText.trim() ||
                    !currentSessionId ||
                    isAiThinking ||
                    isInitializing
                  }
                  aria-label="Send"
                  className="w-12 h-12 flex items-center justify-center bg-primary text-primary-foreground hover:bg-primary/90 active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
                >
                  {isAiThinking ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Send size={16} strokeWidth={1.5} />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
