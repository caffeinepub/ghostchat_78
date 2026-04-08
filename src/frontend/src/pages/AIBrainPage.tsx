import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useNavigate } from "@tanstack/react-router";
import {
  Activity,
  ArrowLeft,
  Brain,
  Clock,
  Code2,
  FolderKanban,
  Hash,
  MessageSquare,
  Network,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AIMessage } from "../backend.d";
import { useGetAIHistory, useListAISessions } from "../hooks/useQueries";

const USERNAME_KEY = "ghostchat_username";

function getStoredUsername(): string | null {
  return sessionStorage.getItem(USERNAME_KEY);
}

function formatDate(timestamp: bigint): string {
  const ms = Number(timestamp) / 1_000_000;
  return new Date(ms).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatRelativeDate(timestamp: bigint): string {
  const ms = Number(timestamp) / 1_000_000;
  const d = new Date(ms);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDay = Math.floor(diffMs / 86400000);
  if (diffDay < 1) return "Today";
  if (diffDay < 2) return "Yesterday";
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatDate(timestamp);
}

// ---- Matrix Rain Canvas ----
function MatrixRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationId: number;
    const FONT_SIZE = 14;
    let columns: number[] = [];

    const CHARS =
      "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

    function resize() {
      if (!canvas) return;
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
      const numCols = Math.floor(canvas.width / FONT_SIZE);
      columns = new Array(numCols).fill(1);
    }

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    function draw() {
      if (!ctx || !canvas) return;
      // Fade effect
      ctx.fillStyle = "rgba(0, 0, 0, 0.05)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.font = `${FONT_SIZE}px monospace`;

      for (let i = 0; i < columns.length; i++) {
        const char = CHARS[Math.floor(Math.random() * CHARS.length)];
        const x = i * FONT_SIZE;
        const y = columns[i] * FONT_SIZE;

        // Leading character: bright white
        // Trail: varying grays
        const progress = columns[i] / (canvas.height / FONT_SIZE);
        const brightness = Math.max(0.15, 1 - progress * 0.7);
        ctx.fillStyle = `rgba(255, 255, 255, ${brightness})`;

        ctx.fillText(char, x, y);

        // Reset column randomly
        if (y > canvas.height && Math.random() > 0.975) {
          columns[i] = 0;
        }
        columns[i]++;
      }

      animationId = requestAnimationFrame(draw);
    }

    draw();

    return () => {
      cancelAnimationFrame(animationId);
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-black overflow-hidden">
      <canvas
        ref={canvasRef}
        className="w-full h-full"
        style={{ display: "block" }}
      />
      {/* Scanline overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.03) 2px, rgba(0,0,0,0.03) 4px)",
        }}
      />
      {/* Center overlay text */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, delay: 0.5 }}
          className="text-center px-8"
        >
          <p
            className="text-white/80 text-xs tracking-[0.4em] uppercase font-mono mb-2"
            style={{ textShadow: "0 0 20px rgba(255,255,255,0.5)" }}
          >
            AI MATRIX
          </p>
          <p className="text-white/30 text-[10px] tracking-[0.2em] font-mono uppercase">
            Neural Network Active
          </p>
        </motion.div>
      </div>
    </div>
  );
}

// ---- Neural Network Visualization ----
function NeuralNetwork() {
  const nodes = [
    // Input layer
    { id: 0, x: 15, y: 20, layer: 0 },
    { id: 1, x: 15, y: 40, layer: 0 },
    { id: 2, x: 15, y: 60, layer: 0 },
    { id: 3, x: 15, y: 80, layer: 0 },
    // Hidden layer 1
    { id: 4, x: 40, y: 15, layer: 1 },
    { id: 5, x: 40, y: 35, layer: 1 },
    { id: 6, x: 40, y: 55, layer: 1 },
    { id: 7, x: 40, y: 75, layer: 1 },
    { id: 8, x: 40, y: 92, layer: 1 },
    // Hidden layer 2
    { id: 9, x: 65, y: 20, layer: 2 },
    { id: 10, x: 65, y: 40, layer: 2 },
    { id: 11, x: 65, y: 60, layer: 2 },
    { id: 12, x: 65, y: 80, layer: 2 },
    // Output layer
    { id: 13, x: 88, y: 30, layer: 3 },
    { id: 14, x: 88, y: 50, layer: 3 },
    { id: 15, x: 88, y: 70, layer: 3 },
  ];

  // Connections: pairs of node IDs
  const connections: [number, number][] = [];
  // Input -> Hidden1
  for (let i = 0; i <= 3; i++) {
    for (let j = 4; j <= 8; j++) {
      connections.push([i, j]);
    }
  }
  // Hidden1 -> Hidden2
  for (let i = 4; i <= 8; i++) {
    for (let j = 9; j <= 12; j++) {
      connections.push([i, j]);
    }
  }
  // Hidden2 -> Output
  for (let i = 9; i <= 12; i++) {
    for (let j = 13; j <= 15; j++) {
      connections.push([i, j]);
    }
  }

  return (
    <div className="w-full h-32 relative">
      <svg
        viewBox="0 0 100 100"
        role="img"
        aria-label="Neural network visualization"
        className="w-full h-full"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Connections */}
        {connections.map(([from, to], idx) => {
          const a = nodes[from];
          const b = nodes[to];
          return (
            <motion.line
              key={`${from}-${to}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="white"
              strokeWidth="0.15"
              initial={{ opacity: 0.05 }}
              animate={{ opacity: [0.05, 0.25, 0.05] }}
              transition={{
                duration: 2,
                repeat: Number.POSITIVE_INFINITY,
                delay: (idx * 0.03) % 2,
                ease: "easeInOut",
              }}
            />
          );
        })}
        {/* Nodes */}
        {nodes.map((node) => (
          <motion.circle
            key={node.id}
            cx={node.x}
            cy={node.y}
            r={node.layer === 0 || node.layer === 3 ? 1.5 : 1.2}
            fill="none"
            stroke="white"
            strokeWidth="0.3"
            initial={{ opacity: 0.3 }}
            animate={{ opacity: [0.3, 0.9, 0.3] }}
            transition={{
              duration: 1.5,
              repeat: Number.POSITIVE_INFINITY,
              delay: (node.id * 0.15) % 1.5,
              ease: "easeInOut",
            }}
          />
        ))}
        {/* Active signal dots */}
        {[0, 1, 2].map((i) => (
          <motion.circle
            key={`signal-${i}`}
            r={0.8}
            fill="white"
            initial={{ opacity: 0 }}
            animate={{
              opacity: [0, 1, 0],
              cx: [15, 40, 65, 88],
              cy: [40, 55, 40, 50],
            }}
            transition={{
              duration: 2,
              repeat: Number.POSITIVE_INFINITY,
              delay: i * 0.7,
              ease: "linear",
            }}
          />
        ))}
      </svg>
    </div>
  );
}

// ---- All sessions' messages loader ----
function useAllMessages(
  sessions:
    | Array<{
        id: string;
        username: string;
        createdAt: bigint;
        lastMessage: string;
        messageCount: bigint;
      }>
    | undefined,
  username: string,
) {
  // Load history for first 5 sessions for keyword extraction
  const s0 = sessions?.[0];
  const s1 = sessions?.[1];
  const s2 = sessions?.[2];
  const s3 = sessions?.[3];
  const s4 = sessions?.[4];

  const q0 = useGetAIHistory(s0?.id ?? "", username, !!s0);
  const q1 = useGetAIHistory(s1?.id ?? "", username, !!s1);
  const q2 = useGetAIHistory(s2?.id ?? "", username, !!s2);
  const q3 = useGetAIHistory(s3?.id ?? "", username, !!s3);
  const q4 = useGetAIHistory(s4?.id ?? "", username, !!s4);

  const allMessages: AIMessage[] = [
    ...(q0.data ?? []),
    ...(q1.data ?? []),
    ...(q2.data ?? []),
    ...(q3.data ?? []),
    ...(q4.data ?? []),
  ];

  return allMessages;
}

// ---- Keyword Extraction ----
const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "but",
  "in",
  "on",
  "at",
  "to",
  "for",
  "of",
  "with",
  "by",
  "from",
  "up",
  "about",
  "into",
  "through",
  "during",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "have",
  "has",
  "had",
  "do",
  "does",
  "did",
  "will",
  "would",
  "could",
  "should",
  "may",
  "might",
  "shall",
  "can",
  "need",
  "dare",
  "ought",
  "used",
  "that",
  "this",
  "these",
  "those",
  "it",
  "its",
  "you",
  "your",
  "i",
  "my",
  "me",
  "we",
  "our",
  "us",
  "he",
  "she",
  "they",
  "them",
  "their",
  "his",
  "her",
  "what",
  "which",
  "who",
  "when",
  "where",
  "why",
  "how",
  "all",
  "each",
  "every",
  "both",
  "few",
  "more",
  "most",
  "other",
  "some",
  "such",
  "no",
  "not",
  "only",
  "same",
  "so",
  "than",
  "too",
  "very",
  "just",
  "because",
  "as",
  "until",
  "while",
  "if",
  "then",
  "else",
  "also",
  "get",
  "got",
  "like",
  "make",
  "know",
  "think",
  "want",
  "use",
  "go",
  "see",
  "here",
  "there",
  "out",
  "one",
  "two",
  "three",
  "way",
  "day",
  "time",
  "person",
  "year",
]);

function extractKeywords(
  messages: AIMessage[],
): Array<{ word: string; count: number }> {
  const freq: Record<string, number> = {};

  for (const msg of messages) {
    const words = msg.content
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 3 && !STOP_WORDS.has(w));

    for (const word of words) {
      freq[word] = (freq[word] ?? 0) + 1;
    }
  }

  return Object.entries(freq)
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 40);
}

// ---- Dashboard Tab ----
function DashboardTab({
  sessions,
  allMessages,
}: {
  sessions: Array<{
    id: string;
    username: string;
    createdAt: bigint;
    lastMessage: string;
    messageCount: bigint;
  }>;
  allMessages: AIMessage[];
}) {
  const totalMessages = sessions.reduce(
    (acc, s) => acc + Number(s.messageCount),
    0,
  );
  const aiMessages = allMessages.filter((m) => m.role !== "user");
  const avgLength =
    aiMessages.length > 0
      ? Math.round(
          aiMessages.reduce((acc, m) => acc + m.content.length, 0) /
            aiMessages.length,
        )
      : 0;

  const stats = [
    {
      label: "Sessions",
      value: sessions.length,
      icon: <FolderKanban size={14} />,
    },
    {
      label: "Messages",
      value: totalMessages,
      icon: <MessageSquare size={14} />,
    },
    {
      label: "Avg Length",
      value: `${avgLength}c`,
      icon: <Activity size={14} />,
    },
    {
      label: "Model",
      value: "GPT-4o",
      icon: <Zap size={14} />,
    },
  ];

  return (
    <div className="px-4 py-4 space-y-5">
      {/* Status bar */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex items-center justify-between border border-border bg-card px-4 py-3"
      >
        <div className="flex items-center gap-2">
          <motion.span
            className="w-2 h-2 rounded-full bg-white"
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{
              duration: 1.5,
              repeat: Number.POSITIVE_INFINITY,
              ease: "easeInOut",
            }}
          />
          <span className="text-xs font-mono tracking-widest uppercase text-foreground">
            AI System Online
          </span>
        </div>
        <span className="text-[10px] text-muted-foreground font-mono tracking-wider">
          Pollinations.ai
        </span>
      </motion.div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-2">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: i * 0.08 }}
            className="border border-border bg-card px-4 py-4"
          >
            <div className="flex items-center gap-1.5 text-muted-foreground mb-2">
              {stat.icon}
              <span className="text-[10px] tracking-widest uppercase font-mono">
                {stat.label}
              </span>
            </div>
            <p className="text-xl font-display font-semibold tracking-tight text-foreground">
              {stat.value}
            </p>
          </motion.div>
        ))}
      </div>

      {/* Neural network */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="border border-border bg-card p-4"
      >
        <div className="flex items-center gap-2 mb-3">
          <Network size={12} className="text-muted-foreground" />
          <span className="text-[10px] tracking-widest uppercase font-mono text-muted-foreground">
            Neural Architecture
          </span>
        </div>
        <NeuralNetwork />
        <div className="flex justify-between mt-2">
          {["Input", "Hidden×2", "Output"].map((label) => (
            <span
              key={label}
              className="text-[9px] text-muted-foreground/50 font-mono tracking-wider"
            >
              {label}
            </span>
          ))}
        </div>
      </motion.div>

      {/* Model info */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.4 }}
        className="border border-border bg-card px-4 py-4 space-y-2"
      >
        <div className="flex items-center gap-2 mb-1">
          <Code2 size={12} className="text-muted-foreground" />
          <span className="text-[10px] tracking-widest uppercase font-mono text-muted-foreground">
            System Info
          </span>
        </div>
        {[
          ["Provider", "Pollinations.ai"],
          ["Base Model", "openai / GPT-4o"],
          ["Mode", "Text + Voice"],
          ["Context", "Per-session"],
        ].map(([key, val]) => (
          <div key={key} className="flex justify-between items-center">
            <span className="text-[11px] text-muted-foreground font-mono">
              {key}
            </span>
            <span className="text-[11px] text-foreground font-mono">{val}</span>
          </div>
        ))}
      </motion.div>
    </div>
  );
}

// ---- Codex Tab ----
function CodexTab({ messages }: { messages: AIMessage[] }) {
  const keywords = extractKeywords(messages);
  const maxCount = keywords[0]?.count ?? 1;

  if (messages.length === 0) {
    return (
      <div
        data-ocid="brain.codex.empty_state"
        className="flex flex-col items-center justify-center py-16 text-center px-8"
      >
        <Hash size={24} className="text-muted-foreground/30 mb-3" />
        <p className="text-sm text-muted-foreground">No codex entries yet</p>
        <p className="text-[11px] text-muted-foreground/50 mt-1">
          Chat with AI to build your codex
        </p>
      </div>
    );
  }

  return (
    <div className="px-4 py-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4 }}
        className="mb-4"
      >
        <div className="flex items-center gap-2">
          <Code2 size={14} className="text-muted-foreground" />
          <span className="text-[10px] tracking-[0.3em] uppercase font-mono text-muted-foreground">
            AI Codex — {keywords.length} terms
          </span>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.15 }}
        className="flex flex-wrap gap-2"
      >
        {keywords.map((kw, i) => {
          const size = 0.7 + (kw.count / maxCount) * 0.6;
          const opacity = 0.35 + (kw.count / maxCount) * 0.65;
          return (
            <motion.div
              key={kw.word}
              data-ocid={`brain.codex.item.${i + 1}`}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25, delay: i * 0.02 }}
            >
              <span
                className="inline-flex items-center gap-1 border border-border px-2.5 py-1 font-mono cursor-default hover:bg-card transition-colors"
                style={{
                  fontSize: `${size * 13}px`,
                  opacity,
                }}
              >
                <span className="text-muted-foreground text-[9px]">
                  {kw.count}
                </span>
                {kw.word}
              </span>
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
}

// ---- Projects Tab ----
function ProjectsTab({
  sessions,
  onNavigateToChat,
}: {
  sessions: Array<{
    id: string;
    username: string;
    createdAt: bigint;
    lastMessage: string;
    messageCount: bigint;
  }>;
  onNavigateToChat: () => void;
}) {
  if (sessions.length === 0) {
    return (
      <div
        data-ocid="brain.projects.empty_state"
        className="flex flex-col items-center justify-center py-16 text-center px-8"
      >
        <FolderKanban size={24} className="text-muted-foreground/30 mb-3" />
        <p className="text-sm text-muted-foreground">No projects yet</p>
        <p className="text-[11px] text-muted-foreground/50 mt-1">
          Start an AI chat to create your first project
        </p>
      </div>
    );
  }

  const sorted = [...sessions].sort(
    (a, b) => Number(b.createdAt) - Number(a.createdAt),
  );

  return (
    <div className="px-4 py-4 space-y-3">
      <div className="flex items-center gap-2 mb-2">
        <FolderKanban size={12} className="text-muted-foreground" />
        <span className="text-[10px] tracking-widest uppercase font-mono text-muted-foreground">
          {sessions.length} Project{sessions.length !== 1 ? "s" : ""}
        </span>
      </div>
      {sorted.map((session, idx) => {
        const ageMs = Date.now() - Number(session.createdAt) / 1_000_000;
        const isActive = ageMs < 7 * 24 * 60 * 60 * 1000; // < 7 days
        const msgCount = Number(session.messageCount);

        return (
          <motion.button
            key={session.id}
            type="button"
            data-ocid={`brain.projects.item.${idx + 1}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: idx * 0.07 }}
            onClick={onNavigateToChat}
            className="w-full text-left border border-border bg-card hover:bg-card/80 active:scale-[0.99] transition-all p-4 space-y-2.5 group"
            whileHover={{ x: 2 }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-muted-foreground">
                  #{sessions.length - idx}
                </span>
                <span className="text-sm font-display font-semibold tracking-tight text-foreground">
                  Session {sessions.length - idx}
                </span>
              </div>
              <Badge
                variant="outline"
                className={`text-[9px] font-mono tracking-widest uppercase shrink-0 ${
                  isActive
                    ? "border-foreground/30 text-foreground"
                    : "border-border text-muted-foreground"
                }`}
              >
                {isActive ? "Active" : "Archived"}
              </Badge>
            </div>

            {session.lastMessage && (
              <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                {session.lastMessage}
              </p>
            )}

            <div className="flex items-center gap-3 pt-0.5">
              <div className="flex items-center gap-1 text-muted-foreground/50">
                <MessageSquare size={10} />
                <span className="text-[10px] font-mono">{msgCount} msgs</span>
              </div>
              <div className="flex items-center gap-1 text-muted-foreground/50">
                <Clock size={10} />
                <span className="text-[10px] font-mono">
                  {formatRelativeDate(session.createdAt)}
                </span>
              </div>
            </div>
          </motion.button>
        );
      })}
    </div>
  );
}

// ---- Main Page ----
export default function AIBrainPage() {
  const navigate = useNavigate();
  const username = getStoredUsername();
  const [activeTab, setActiveTab] = useState("matrix");

  const { data: sessions, isLoading: sessionsLoading } = useListAISessions(
    username ?? "",
    !!username,
  );

  const allMessages = useAllMessages(sessions, username ?? "");

  const handleNavigateToChat = useCallback(() => {
    navigate({ to: "/ai-chat" });
  }, [navigate]);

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
              AI Brain
            </h1>
          </header>
          <motion.div
            className="flex-1 flex flex-col items-center justify-center px-8"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Brain size={32} className="text-muted-foreground/30 mb-4" />
            <p className="text-sm text-muted-foreground text-center mb-2">
              No AI data found
            </p>
            <p className="text-[11px] text-muted-foreground/50 text-center mb-6">
              Start an AI chat session first to activate the AI Brain
            </p>
            <button
              type="button"
              data-ocid="brain.go_to_chat_button"
              onClick={handleNavigateToChat}
              className="border border-border text-foreground font-mono text-xs tracking-widest uppercase px-6 py-3 hover:bg-card transition-colors"
            >
              Go to AI Chat
            </button>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="phone-frame grain-overlay">
      <div className="flex flex-col h-dvh bg-background">
        {/* Header */}
        <header className="flex items-center gap-3 px-4 py-3 border-b border-border bg-background/95 backdrop-blur-sm shrink-0">
          <button
            type="button"
            data-ocid="brain.back_button"
            onClick={() => navigate({ to: "/" })}
            className="p-1.5 -ml-1.5 text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Back"
          >
            <ArrowLeft size={20} strokeWidth={1.5} />
          </button>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <Brain size={13} className="text-muted-foreground shrink-0" />
              <h1 className="font-display text-base font-semibold tracking-tight">
                AI Brain
              </h1>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <motion.span
                className="w-1.5 h-1.5 rounded-full bg-white"
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{
                  duration: 1.5,
                  repeat: Number.POSITIVE_INFINITY,
                  ease: "easeInOut",
                }}
              />
              <span className="text-[10px] text-muted-foreground font-mono tracking-wider">
                {username}
              </span>
            </div>
          </div>

          <button
            type="button"
            data-ocid="brain.ai_chat_button"
            onClick={handleNavigateToChat}
            className="text-[10px] text-muted-foreground hover:text-foreground border border-border px-2.5 py-1.5 transition-colors hover:bg-card tracking-wider uppercase font-mono"
          >
            Chat
          </button>
        </header>

        {/* Tabs */}
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="flex flex-col flex-1 min-h-0"
        >
          <TabsList className="shrink-0 grid grid-cols-4 bg-transparent border-b border-border rounded-none h-auto p-0">
            {[
              {
                value: "matrix",
                label: "Matrix",
                icon: <Activity size={11} />,
              },
              {
                value: "dashboard",
                label: "Dashboard",
                icon: <Network size={11} />,
              },
              { value: "codex", label: "Codex", icon: <Code2 size={11} /> },
              {
                value: "projects",
                label: "Projects",
                icon: <FolderKanban size={11} />,
              },
            ].map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                data-ocid={`brain.${tab.value}.tab`}
                className="flex flex-col items-center gap-1 py-2.5 px-2 rounded-none border-b-2 border-transparent data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none text-muted-foreground data-[state=active]:text-foreground transition-colors"
              >
                {tab.icon}
                <span className="text-[9px] tracking-widest uppercase font-mono">
                  {tab.label}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>

          <div className="flex-1 min-h-0 overflow-hidden">
            <AnimatePresence mode="wait">
              {/* Matrix Tab */}
              <TabsContent
                key="matrix"
                value="matrix"
                className="h-full m-0 data-[state=active]:flex flex-col"
              >
                {activeTab === "matrix" && (
                  <motion.div
                    className="flex-1 h-full"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    style={{ height: "calc(100dvh - 120px)" }}
                  >
                    <MatrixRain />
                  </motion.div>
                )}
              </TabsContent>

              {/* Dashboard Tab */}
              <TabsContent
                key="dashboard"
                value="dashboard"
                className="h-full m-0 overflow-hidden"
              >
                {activeTab === "dashboard" && (
                  <motion.div
                    className="h-full"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    style={{
                      height: "calc(100dvh - 120px)",
                      overflowY: "auto",
                    }}
                  >
                    {sessionsLoading ? (
                      <div
                        data-ocid="brain.dashboard.loading_state"
                        className="flex items-center justify-center py-16"
                      >
                        <span className="text-xs text-muted-foreground font-mono tracking-widest animate-pulse">
                          Loading...
                        </span>
                      </div>
                    ) : (
                      <DashboardTab
                        sessions={sessions ?? []}
                        allMessages={allMessages}
                      />
                    )}
                  </motion.div>
                )}
              </TabsContent>

              {/* Codex Tab */}
              <TabsContent
                key="codex"
                value="codex"
                className="h-full m-0 overflow-hidden"
              >
                {activeTab === "codex" && (
                  <motion.div
                    className="h-full"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    style={{
                      height: "calc(100dvh - 120px)",
                      overflowY: "auto",
                    }}
                  >
                    <CodexTab messages={allMessages} />
                  </motion.div>
                )}
              </TabsContent>

              {/* Projects Tab */}
              <TabsContent
                key="projects"
                value="projects"
                className="h-full m-0 overflow-hidden"
              >
                {activeTab === "projects" && (
                  <motion.div
                    className="h-full"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    style={{
                      height: "calc(100dvh - 120px)",
                      overflowY: "auto",
                    }}
                  >
                    {sessionsLoading ? (
                      <div
                        data-ocid="brain.projects.loading_state"
                        className="flex items-center justify-center py-16"
                      >
                        <span className="text-xs text-muted-foreground font-mono tracking-widest animate-pulse">
                          Loading...
                        </span>
                      </div>
                    ) : (
                      <ProjectsTab
                        sessions={sessions ?? []}
                        onNavigateToChat={handleNavigateToChat}
                      />
                    )}
                  </motion.div>
                )}
              </TabsContent>
            </AnimatePresence>
          </div>
        </Tabs>
      </div>
    </div>
  );
}
