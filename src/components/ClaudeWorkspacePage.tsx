import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  Circle,
  ListChecks,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  Edit2,
  Eye,
  EyeOff,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Globe,
  Key,
  Laptop,
  Loader2,
  Lock,
  LogOut,
  Menu,
  Mic,
  Monitor,
  Moon,
  Paperclip,
  Pause,
  Pin,
  Play,
  Plug,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sliders,
  Sparkles,
  Square,
  Sun,
  Terminal,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
  X
} from 'lucide-react';

interface ClaudeModelOption {
  id: string;
  name: string;
  badge?: string;
  description?: string;
  supportsVision?: boolean;
  supportsThinking?: boolean;
}

interface ModelEstimateItem {
  modelId: string;
  name: string;
  badge?: string;
  avgCostPerMsgUsd: number;
  avgCostPerMsgCop: number;
  estimatedMsgsRemaining: number;
  estimatedMsgsFullPlan: number;
  relativeMultiplier: number;
}

interface QuotaInfo {
  messagesToday: number;
  dailyLimit: number;
  messagesRemainingToday: number;
  tokensMonth: number;
  monthlyTokenBudget: number;
  tokensRemainingMonth: number;
  costMonthUsd?: number;
  costMonthCop?: number;
  monthlyBudgetUsd?: number;
  monthlyBudgetCop?: number;
  remainingBudgetUsd?: number;
  remainingBudgetCop?: number;
  budgetUsedPct?: number;
  cost5hUsd?: number;
  window5hBudgetUsd?: number;
  window5hRemainingUsd?: number;
  window5hUsedPct?: number;
  window5hResetAt?: string | null;
  window5hResetInMinutes?: number;
  cost7dUsd?: number;
  window7dBudgetUsd?: number;
  window7dRemainingUsd?: number;
  window7dUsedPct?: number;
  window7dResetAt?: string | null;
  window7dResetInHours?: number;
  unlimitedPace?: boolean;
  usdToCop?: number;
  modelEstimates?: ModelEstimateItem[];
}

interface WorkspaceUser {
  id: number;
  username: string;
  displayName: string;
  planName: string;
  status: string;
  expiresAt: string | null;
  maxConcurrentSessions: number;
  cliEnabled?: boolean;
  allowedModels: ClaudeModelOption[];
  defaultModel: string;
  quota: QuotaInfo;
}

interface PcBridgeStatus {
  online: boolean;
  hostname: string | null;
  platform: string | null;
  cwd: string | null;
  homeDir?: string | null;
  version?: string | null;
  lastSeenAt: string | null;
}

interface PcLinkInfo {
  cliEnabled: boolean;
  apiKey: string;
  apiKeyPrefix: string;
  baseUrl: string;
  setupCommands: {
    macLinux: string;
    windows: string;
  };
  bridge: PcBridgeStatus;
}

interface ToolEventItem {
  toolId: string;
  name: string;
  input?: Record<string, any>;
  status: 'running' | 'ok' | 'error';
  preview?: string;
  cwd?: string | null;
  imageDataUrl?: string | null;
}

interface TaskItem {
  title: string;
  status: 'pending' | 'in_progress' | 'completed';
}

interface McpServerItem {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
  hasAuth?: boolean;
  isOAuth?: boolean;
  tools: Array<{ name: string; description?: string }>;
  toolCount: number;
  lastSyncedAt?: string | null;
}

interface ConversationSummary {
  id: string;
  folder_id?: string | null;
  title: string;
  model: string;
  system_prompt?: string | null;
  pinned?: number | boolean;
  created_at?: string;
  updated_at?: string;
}

interface FolderItem {
  id: string;
  name: string;
  icon: string;
  instructions?: string | null;
  chat_count?: number;
}

interface SkillItem {
  id: string;
  folder_id?: string | null;
  name: string;
  description?: string | null;
  source_url?: string | null;
  content: string;
  enabled: number | boolean;
}

interface AttachmentItem {
  name: string;
  type: string;
  size: number;
  dataUrl?: string;
}

interface ChatMessageItem {
  id?: number | string;
  role: 'user' | 'assistant';
  content: string;
  thinking?: string | null;
  toolEvents?: ToolEventItem[];
  tasks?: TaskItem[];
  attachments?: AttachmentItem[];
  model?: string;
  created_at?: string;
}

interface QueuedPrompt {
  id: string;
  text: string;
  attachments: AttachmentItem[];
}

interface StyleProfile {
  tone: string;
  connectors: string;
  sample: string;
}

interface ArtifactState {
  title: string;
  language: string;
  code: string;
}

const TOKEN_STORAGE_KEY = 'sheerit_claude_token_v1';
const THEME_STORAGE_KEY = 'sheerit_claude_theme_v1';
const STYLE_STORAGE_KEY = 'sheerit_claude_style_v1';

const THINKING_LEVELS: Array<'off' | 'low' | 'medium' | 'high'> = ['off', 'low', 'medium', 'high'];
const THINKING_LABELS: Record<'off' | 'low' | 'medium' | 'high', string> = {
  off: 'Pensar: Off',
  low: 'Pensar: Rápido',
  medium: 'Pensar: Medio',
  high: 'Pensar: Profundo'
};

const VERBOSITY_LEVELS: Array<'concise' | 'balanced' | 'detailed'> = ['concise', 'balanced', 'detailed'];
const VERBOSITY_LABELS: Record<'concise' | 'balanced' | 'detailed', string> = {
  concise: 'Concisa',
  balanced: 'Equilibrada',
  detailed: 'Detallada'
};

const STARTER_PROMPTS = [
  {
    title: 'Redactar documento o correo',
    prompt: 'Ayúdame a redactar una propuesta comercial persuasiva y clara para un cliente B2B.'
  },
  {
    title: 'Crear página o Artifact visual',
    prompt: 'Crea una landing page moderna en HTML + CSS en un solo bloque ```html con diseño elegante y limpio.'
  },
  {
    title: 'Depurar y mejorar código',
    prompt: 'Voy a pegarte un fragmento de código; revisa bugs, rendimiento y dame la versión optimizada.'
  },
  {
    title: 'Resumir PDF o datos',
    prompt: 'Necesito analizar un documento o archivo que te voy a adjuntar y extraer los puntos accionables.'
  }
];

const QUICK_OAUTH_MCPS = [
  {
    key: 'canva',
    name: 'Canva',
    url: 'https://mcp.canva.com/mcp',
    desc: 'Diseños, plantillas y marca'
  },
  {
    key: 'metricool',
    name: 'Metricool',
    url: 'https://ai.metricool.com/mcp',
    desc: 'Métricas, redes y calendario'
  },
  {
    key: 'notion',
    name: 'Notion',
    url: 'https://mcp.notion.com/mcp',
    desc: 'Páginas, notas y bases de datos'
  },
  {
    key: 'linear',
    name: 'Linear',
    url: 'https://mcp.linear.app/mcp',
    desc: 'Issues, proyectos y sprints'
  },
  {
    key: 'figma',
    name: 'Figma',
    url: 'https://mcp.figma.com/mcp',
    desc: 'Diseños y componentes'
  }
];

function getApiUrl(): string {
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://localhost:3000';
  }
  return typeof window !== 'undefined' ? window.location.origin : 'https://sheerit.co';
}

function getGreetingByHour(name: string): string {
  const hr = new Date().getHours();
  const first = (name || 'hola').trim().split(/\s+/)[0];
  if (hr < 12) return `Buenos días, ${first}`;
  if (hr < 19) return `Buenas tardes, ${first}`;
  return `Buenas noches, ${first}`;
}

function ClaudeStarburst({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <g stroke="#d97757" strokeWidth="2.1" strokeLinecap="round">
        <line x1="12" y1="2.2" x2="12" y2="21.8" />
        <line x1="2.2" y1="12" x2="21.8" y2="12" />
        <line x1="5.07" y1="5.07" x2="18.93" y2="18.93" />
        <line x1="18.93" y1="5.07" x2="5.07" y2="18.93" />
      </g>
    </svg>
  );
}

function formatInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[([^\]]+)\]\(((?:https?:\/\/|\/api\/claude-workspace\/files\/)[^\s)]+)\))/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={`b_${keyCounter++}`} className="font-semibold">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`c_${keyCounter++}`}
          className="px-1.5 py-0.5 rounded text-[0.86em] font-mono bg-black/10 dark:bg-white/10"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(<em key={`i_${keyCounter++}`}>{token.slice(1, -1)}</em>);
    } else if (match[2] && match[3]) {
      const rawHref = match[3];
      const isGeneratedDoc = rawHref.includes('/api/claude-workspace/files/');
      const resolvedHref = rawHref.startsWith('/api/') ? `${getApiUrl()}${rawHref}` : rawHref;
      if (isGeneratedDoc) {
        parts.push(
          <a
            key={`a_${keyCounter++}`}
            href={resolvedHref}
            download
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 my-1 rounded-xl bg-[#d97757]/15 border border-[#d97757]/40 text-[#d97757] font-semibold text-xs hover:bg-[#d97757]/25 transition-colors no-underline"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>{match[2].replace(/^📥\s*/, '')}</span>
          </a>
        );
      } else {
        parts.push(
          <a
            key={`a_${keyCounter++}`}
            href={resolvedHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#d97757] underline underline-offset-2 hover:opacity-80"
          >
            {match[2]}
          </a>
        );
      }
    }
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts;
}

function CodeFenceBlock({
  language,
  code,
  isDark,
  onOpenArtifact
}: {
  language: string;
  code: string;
  isDark: boolean;
  onOpenArtifact: (art: ArtifactState) => void;
}) {
  const [copied, setCopied] = useState(false);
  const cleanLang = (language || 'text').toLowerCase().trim();
  const isPlainText = ['text', 'plaintext', 'txt', 'md', 'markdown'].includes(cleanLang);
  const isArtifactEligible =
    ['html', 'htm', 'svg', 'jsx', 'tsx', 'react', 'css', 'js', 'javascript', 'python', 'py'].includes(cleanLang) ||
    (!isPlainText && code.split('\n').length >= 10) ||
    (isPlainText && code.split('\n').length >= 18);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className={`my-3 rounded-xl overflow-hidden border ${
        isDark ? 'bg-[#141311] border-[#35332e]' : 'bg-[#f8f7f3] border-[#e2dfd5]'
      }`}
    >
      <div
        className={`flex items-center justify-between px-3.5 py-2 text-xs border-b ${
          isDark ? 'bg-[#1c1b18] border-[#35332e] text-[#b4b0a6]' : 'bg-[#efede5] border-[#e2dfd5] text-[#5c5950]'
        }`}
      >
        <span className="font-mono font-semibold uppercase tracking-wider text-[11px]">{isPlainText ? 'Texto' : (cleanLang || 'código')}</span>
        <div className="flex items-center gap-2">
          {isArtifactEligible && (
            <button
              type="button"
              onClick={() =>
                onOpenArtifact({
                  title: cleanLang === 'html' || cleanLang === 'svg' ? `Vista Previa (${cleanLang.toUpperCase()})` : `Artifact · ${cleanLang || 'código'}`,
                  language: cleanLang,
                  code
                })
              }
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#d97757]/15 text-[#d97757] hover:bg-[#d97757]/25 font-semibold text-[11px] transition-colors cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>Ver Artifact</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-black/10 dark:hover:bg-white/10 font-medium text-[11px] transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'Copiado' : 'Copiar'}</span>
          </button>
        </div>
      </div>
      <pre
        className={
          isPlainText
            ? 'p-3 sm:p-3.5 whitespace-pre-wrap break-words text-[13.5px] leading-relaxed font-sans'
            : 'p-3 sm:p-3.5 overflow-x-auto max-w-full text-[12px] sm:text-[12.5px] leading-relaxed font-mono'
        }
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

const ESCAPED_PIPE_TOKEN = '__SHEERIT_ESCAPED_PIPE__';

function parseMarkdownTableRow(line: string): string[] {
  const safe = line.trim().replace(/\\\|/g, ESCAPED_PIPE_TOKEN);
  const stripped = safe.replace(/^\|/, '').replace(/\|$/, '');
  return stripped.split('|').map((cell) => cell.trim().replace(new RegExp(ESCAPED_PIPE_TOKEN, 'g'), '|'));
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = parseMarkdownTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseTableAlignments(sepLine: string): Array<'left' | 'center' | 'right'> {
  return parseMarkdownTableRow(sepLine).map((cell) => {
    const c = cell.trim();
    if (c.startsWith(':') && c.endsWith(':')) return 'center';
    if (c.endsWith(':')) return 'right';
    return 'left';
  });
}

function MarkdownTableBlock({
  headers,
  alignments,
  rows,
  isDark
}: {
  headers: string[];
  alignments: Array<'left' | 'center' | 'right'>;
  rows: string[][];
  isDark: boolean;
}) {
  const [copiedTable, setCopiedTable] = useState(false);

  const handleCopyTsv = () => {
    const cleanCell = (v: string) => v.replace(/\t/g, ' ').replace(/\r?\n/g, ' ').trim();
    const tsv = [
      headers.map(cleanCell).join('\t'),
      ...rows.map((r) => headers.map((_, idx) => cleanCell(r[idx] || '')).join('\t'))
    ].join('\n');
    navigator.clipboard?.writeText(tsv).catch(() => {});
    setCopiedTable(true);
    window.setTimeout(() => setCopiedTable(false), 1800);
  };

  const alignClass = (idx: number) => {
    const a = alignments[idx] || 'left';
    if (a === 'center') return 'text-center';
    if (a === 'right') return 'text-right';
    return 'text-left';
  };

  return (
    <div
      className={`my-3 rounded-xl overflow-hidden border max-w-full ${
        isDark ? 'border-[#3b3934] bg-[#1b1a18]' : 'border-[#dedad0] bg-white'
      }`}
    >
      <div
        className={`flex items-center justify-between px-3 py-1.5 text-[11px] border-b ${
          isDark
            ? 'bg-[#252420] border-[#3b3934] text-[#b4b0a6]'
            : 'bg-[#f4f2eb] border-[#dedad0] text-[#5e5a51]'
        }`}
      >
        <span className="font-semibold">
          Tabla · {rows.length} {rows.length === 1 ? 'fila' : 'filas'} × {headers.length}{' '}
          {headers.length === 1 ? 'col' : 'cols'}
        </span>
        <button
          type="button"
          onClick={handleCopyTsv}
          title="Copiar tabla lista para pegar en Excel o Google Sheets"
          className={`flex items-center gap-1 px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
            isDark ? 'hover:bg-white/10' : 'hover:bg-black/5'
          }`}
        >
          {copiedTable ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
          <span>{copiedTable ? 'Copiada (Excel)' : 'Copiar tabla'}</span>
        </button>
      </div>
      <div className="overflow-x-auto max-w-full">
        <table className="w-full border-collapse text-[13px] leading-snug">
          <thead
            className={
              isDark ? 'bg-[#262521] text-[#edece8]' : 'bg-[#f4f2eb] text-gray-900'
            }
          >
            <tr>
              {headers.map((h, hIdx) => (
                <th
                  key={hIdx}
                  className={`px-3 py-2 font-semibold border-b whitespace-nowrap ${
                    isDark ? 'border-[#3b3934]' : 'border-[#dedad0]'
                  } ${alignClass(hIdx)}`}
                >
                  {formatInlineMarkdown(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className={
                  isDark
                    ? `${rIdx % 2 === 1 ? 'bg-[#201f1c]' : ''} hover:bg-[#2a2824]`
                    : `${rIdx % 2 === 1 ? 'bg-[#faf9f5]' : ''} hover:bg-[#f2efe6]`
                }
              >
                {headers.map((_, cIdx) => (
                  <td
                    key={cIdx}
                    className={`px-3 py-2 border-b align-top ${
                      isDark ? 'border-[#2e2c28] text-[#e5e3dc]' : 'border-[#ebe8df] text-gray-800'
                    } ${alignClass(cIdx)}`}
                  >
                    {formatInlineMarkdown(row[cIdx] ?? '')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RichMarkdown({
  content,
  isDark,
  onOpenArtifact
}: {
  content: string;
  isDark: boolean;
  onOpenArtifact: (art: ArtifactState) => void;
}) {
  const segments = useMemo(() => {
    const out: Array<{ type: 'text' | 'code'; content: string; language?: string }> = [];
    const fenceRegex = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = fenceRegex.exec(content)) !== null) {
      if (m.index > last) {
        out.push({ type: 'text', content: content.slice(last, m.index) });
      }
      out.push({ type: 'code', language: m[1] || 'text', content: m[2].replace(/\n$/, '') });
      last = fenceRegex.lastIndex;
    }
    if (last < content.length) {
      out.push({ type: 'text', content: content.slice(last) });
    }
    return out;
  }, [content]);

  return (
    <div className="space-y-2 leading-relaxed text-[15px]">
      {segments.map((seg, idx) => {
        if (seg.type === 'code') {
          return (
            <CodeFenceBlock
              key={idx}
              language={seg.language || 'text'}
              code={seg.content}
              isDark={isDark}
              onOpenArtifact={onOpenArtifact}
            />
          );
        }

        const lines = seg.content.split('\n');
        const nodes: React.ReactNode[] = [];
        for (let i = 0; i < lines.length; ) {
          if (i + 1 < lines.length && lines[i].includes('|') && isTableSeparatorLine(lines[i + 1])) {
            const headers = parseMarkdownTableRow(lines[i]);
            const alignments = parseTableAlignments(lines[i + 1]);
            i += 2;
            const rows: string[][] = [];
            while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
              const parsedRow = parseMarkdownTableRow(lines[i]);
              while (parsedRow.length < headers.length) parsedRow.push('');
              rows.push(parsedRow);
              i += 1;
            }
            nodes.push(
              <MarkdownTableBlock
                key={`tbl_${idx}_${i}`}
                headers={headers}
                alignments={alignments}
                rows={rows}
                isDark={isDark}
              />
            );
            continue;
          }

          const line = lines[i];
          const lIdx = i;
          i += 1;
          const trimmed = line.trim();
          if (!trimmed) {
            nodes.push(<div key={lIdx} className="h-1.5" />);
          } else if (trimmed.startsWith('### ')) {
            nodes.push(<h3 key={lIdx} className="text-base font-bold pt-2">{formatInlineMarkdown(trimmed.slice(4))}</h3>);
          } else if (trimmed.startsWith('## ')) {
            nodes.push(<h2 key={lIdx} className="text-lg font-bold pt-2">{formatInlineMarkdown(trimmed.slice(3))}</h2>);
          } else if (trimmed.startsWith('# ')) {
            nodes.push(<h1 key={lIdx} className="text-xl font-bold pt-2">{formatInlineMarkdown(trimmed.slice(2))}</h1>);
          } else if (trimmed.startsWith('> ')) {
            nodes.push(
              <blockquote
                key={lIdx}
                className={`pl-3 border-l-2 border-[#d97757] italic ${isDark ? 'text-[#c2beb4]' : 'text-[#5b584f]'}`}
              >
                {formatInlineMarkdown(trimmed.slice(2))}
              </blockquote>
            );
          } else if (/^[-*•]\s+/.test(trimmed)) {
            nodes.push(
              <div key={lIdx} className="flex items-start gap-2 pl-1">
                <span className="text-[#d97757] font-bold mt-0.5">•</span>
                <div className="flex-1">{formatInlineMarkdown(trimmed.replace(/^[-*•]\s+/, ''))}</div>
              </div>
            );
          } else {
            const ordered = trimmed.match(/^(\d+\.)\s+(.*)$/);
            if (ordered) {
              nodes.push(
                <div key={lIdx} className="flex items-start gap-2 pl-1">
                  <span className="text-[#d97757] font-semibold min-w-[1.2rem]">{ordered[1]}</span>
                  <div className="flex-1">{formatInlineMarkdown(ordered[2])}</div>
                </div>
              );
            } else if (trimmed === '---') {
              nodes.push(<hr key={lIdx} className={isDark ? 'border-[#35332e] my-2' : 'border-[#e2dfd5] my-2'} />);
            } else {
              nodes.push(<p key={lIdx} className="whitespace-pre-wrap">{formatInlineMarkdown(line)}</p>);
            }
          }
        }
        return (
          <div key={idx} className="space-y-1.5">
            {nodes}
          </div>
        );
      })}
    </div>
  );
}

export function ClaudeWorkspacePage({ onNavigateHome }: { onNavigateHome: () => void }) {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });

  const [token, setToken] = useState<string>(() => {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [user, setUser] = useState<WorkspaceUser | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(Boolean(token));
  const [apiConfigured, setApiConfigured] = useState<boolean>(true);

  // Login form state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Sidebar & conversations
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [chatSearch, setChatSearch] = useState('');
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string>('');
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  // Carpetas (Proyectos) & Skills
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [activeFolderId, setActiveFolderId] = useState<string>('');
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<FolderItem | null>(null);
  const [folderNameInput, setFolderNameInput] = useState('');
  const [folderIconInput, setFolderIconInput] = useState('📁');
  const [folderInstrInput, setFolderInstrInput] = useState('');
  const [folderSaving, setFolderSaving] = useState(false);
  const [skillsModalOpen, setSkillsModalOpen] = useState(false);
  const [skillTab, setSkillTab] = useState<'import' | 'manual'>('import');
  const [skillUrlInput, setSkillUrlInput] = useState('');
  const [skillNameInput, setSkillNameInput] = useState('');
  const [skillDescInput, setSkillDescInput] = useState('');
  const [skillContentInput, setSkillContentInput] = useState('');
  const [skillScopeFolderId, setSkillScopeFolderId] = useState<string>('');
  const [skillSaving, setSkillSaving] = useState(false);
  const [skillMsg, setSkillMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Memoria persistente e Instrucciones permanentes globales
  const [memoryModalOpen, setMemoryModalOpen] = useState(false);
  const [memoryTab, setMemoryTab] = useState<'instructions' | 'memories'>('instructions');
  const [customInstructionsInput, setCustomInstructionsInput] = useState('');
  const [memories, setMemories] = useState<{ id: string; content: string; category?: string; source?: string; created_at?: string }[]>([]);
  const [newMemoryInput, setNewMemoryInput] = useState('');
  const [newMemoryCategory, setNewMemoryCategory] = useState('general');
  const [memorySaving, setMemorySaving] = useState(false);
  const [memoryNotice, setMemoryNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Chat messages & composer
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamElapsedSec, setStreamElapsedSec] = useState(0);
  const [selectedModel, setSelectedModel] = useState('claude-sonnet-5-6');
  const [showClaude56Modal, setShowClaude56Modal] = useState(false);
  const [thinkingLevel, setThinkingLevel] = useState<'off' | 'low' | 'medium' | 'high'>('off');
  const [orchestratorMode, setOrchestratorMode] = useState(false);
  const [verbosity, setVerbosity] = useState<'concise' | 'balanced' | 'detailed'>('balanced');
  const [customSystemPrompt, setCustomSystemPrompt] = useState('');
  const [styleProfile, setStyleProfile] = useState<StyleProfile>(() => {
    try {
      const raw = localStorage.getItem(STYLE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : { tone: '', connectors: '', sample: '' };
    } catch {
      return { tone: '', connectors: '', sample: '' };
    }
  });
  const [controlsOpen, setControlsOpen] = useState(false);
  const [showModelComparison, setShowModelComparison] = useState(false);
  const [quotaExpanded, setQuotaExpanded] = useState(false);
  const [foldersExpanded, setFoldersExpanded] = useState(true);

  // Cola de mensajes mientras responde (de IAOffline)
  const [messageQueue, setMessageQueue] = useState<QueuedPrompt[]>([]);
  const [queuePaused, setQueuePaused] = useState(false);

  // Thinking collapsed state & copy tracking
  const [expandedThinking, setExpandedThinking] = useState<Record<number, boolean>>({});
  const [expandedTools, setExpandedTools] = useState<Record<string, boolean>>({});
  const [copiedMsgIdx, setCopiedMsgIdx] = useState<number | null>(null);

  // PC Bridge & Claude Code CLI Link
  const [pcLink, setPcLink] = useState<PcLinkInfo | null>(null);
  const [usePcBridge, setUsePcBridge] = useState(true);
  const [allowScreenControl, setAllowScreenControl] = useState(true);
  const [pcModalOpen, setPcModalOpen] = useState(false);
  const [pcOsTab, setPcOsTab] = useState<'mac' | 'windows'>(() =>
    typeof navigator !== 'undefined' && /win/i.test(navigator.platform || navigator.userAgent || '')
      ? 'windows'
      : 'mac'
  );
  const [pcCwdInput, setPcCwdInput] = useState('');
  const [pcBusy, setPcBusy] = useState(false);
  const [pcMsg, setPcMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedPcCmd, setCopiedPcCmd] = useState(false);
  const [showCliKey, setShowCliKey] = useState(false);

  // Browser DOM Extension Bridge (Chrome/Edge/Brave)
  const [browserLink, setBrowserLink] = useState<{
    browser: {
      online: boolean;
      version: string | null;
      tabsCount: number;
      activeTitle: string | null;
      activeUrl: string | null;
      lastSeenAt: string | null;
    };
    version?: string;
    apiKeyPrefix?: string;
  } | null>(null);
  const [useBrowserBridge, setUseBrowserBridge] = useState(true);
  const [browserModalOpen, setBrowserModalOpen] = useState(false);
  const [browserBusy, setBrowserBusy] = useState(false);

  // Remote MCP Servers
  const [mcps, setMcps] = useState<McpServerItem[]>([]);
  const [mcpModalOpen, setMcpModalOpen] = useState(false);
  const [mcpNameInput, setMcpNameInput] = useState('');
  const [mcpUrlInput, setMcpUrlInput] = useState('');
  const [mcpAuthInput, setMcpAuthInput] = useState('');
  const [mcpSaving, setMcpSaving] = useState(false);
  const [syncingMcpId, setSyncingMcpId] = useState<string | null>(null);
  const [mcpMsg, setMcpMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [oauthConnectingKey, setOauthConnectingKey] = useState<string | null>(null);

  // Artifacts drawer
  const [artifact, setArtifact] = useState<ArtifactState | null>(null);
  const [artifactTab, setArtifactTab] = useState<'preview' | 'code'>('preview');

  // Change password modal
  const [passModalOpen, setPassModalOpen] = useState(false);
  const [currentPassInput, setCurrentPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [passMsg, setPassMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Unlimited pace (deslimitar ventanas 5h/7d) modal
  const [paceModalOpen, setPaceModalOpen] = useState(false);
  const [paceSaving, setPaceSaving] = useState(false);

  // Scroll refs
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const isAutoScrollRef = useRef(true);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const dragDepthRef = useRef(0);

  // Voz: dictado con IA (MediaRecorder -> Gemini) + lectura en voz alta (TTS)
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [isTranscribingVoice, setIsTranscribingVoice] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speakingMsgIdx, setSpeakingMsgIdx] = useState<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      if (recordingTimerRef.current !== null) {
        window.clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {}
      }
      if (recordingStreamRef.current) {
        recordingStreamRef.current.getTracks().forEach((t) => t.stop());
        recordingStreamRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
      }
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {}
  }, [isDark]);

  useEffect(() => {
    const onMessage = (evt: MessageEvent) => {
      if (!evt?.data || evt.data.type !== 'sheerit-mcp-oauth') return;
      setOauthConnectingKey(null);
      if (evt.data.ok) {
        setMcpMsg({
          type: 'ok',
          text: `✅ ${evt.data.name || 'Conector'} conectado con ${evt.data.toolCount ?? 0} herramienta(s).`
        });
        loadMcps();
      } else {
        setMcpMsg({
          type: 'err',
          text: evt.data.error || 'No se pudo completar la autorización OAuth.'
        });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [token]);

  useEffect(() => {
    try {
      localStorage.setItem(STYLE_STORAGE_KEY, JSON.stringify(styleProfile));
    } catch {}
  }, [styleProfile]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 210)}px`;
    }
  }, [input]);

  const authHeaders = (tok = token) => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${tok}`
  });

  const handleStartMcpOAuth = async (name: string, url: string, key: string, mcpId?: string) => {
    const cleanName = name.trim();
    const cleanUrl = url.trim();
    if (!cleanName || !cleanUrl) {
      setMcpMsg({ type: 'err', text: 'Escribe el nombre y la URL HTTPS del servidor MCP.' });
      return;
    }
    setOauthConnectingKey(key);
    setMcpMsg(null);
    const popup = window.open('about:blank', 'sheerit_mcp_oauth', 'width=560,height=720,scrollbars=yes');
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/mcps/oauth/start`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ name: cleanName, url: cleanUrl, mcpId })
      });
      const data = await res.json();
      if (!res.ok || !data?.success || !data?.authorizeUrl) {
        if (popup && !popup.closed) popup.close();
        setOauthConnectingKey(null);
        setMcpMsg({ type: 'err', text: data?.message || 'Este servidor MCP no pudo iniciar sesión OAuth.' });
        return;
      }
      if (popup && !popup.closed) {
        popup.location.href = data.authorizeUrl;
      } else {
        window.open(data.authorizeUrl, '_blank', 'noopener,noreferrer');
        setMcpMsg({
          type: 'ok',
          text: 'Se abrió una pestaña para iniciar sesión. Si tu navegador bloqueó la ventana emergente, permite popups e intenta de nuevo.'
        });
        setOauthConnectingKey(null);
      }
    } catch {
      if (popup && !popup.closed) popup.close();
      setOauthConnectingKey(null);
      setMcpMsg({ type: 'err', text: 'Error de red iniciando la conexión OAuth.' });
    }
  };

  const loadConversations = async (tok = token) => {
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/conversations`, {
        headers: { Authorization: `Bearer ${tok}` }
      });
      const data = await res.json();
      if (data?.success && Array.isArray(data.conversations)) {
        setConversations(data.conversations);
      }
    } catch {}
  };

  const loadFolders = async (tok = token) => {
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/folders`, {
        headers: { Authorization: `Bearer ${tok}` }
      });
      const data = await res.json();
      if (data?.success && Array.isArray(data.folders)) {
        setFolders(data.folders);
      }
    } catch {}
  };

  const loadSkills = async (tok = token) => {
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/skills`, {
        headers: { Authorization: `Bearer ${tok}` }
      });
      const data = await res.json();
      if (data?.success && Array.isArray(data.skills)) {
        setSkills(data.skills);
      }
    } catch {}
  };

  const loadMemory = async (tok = token) => {
    if (!tok) return;
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/memory`, {
        headers: { Authorization: `Bearer ${tok}` }
      });
      const data = await res.json();
      if (data?.success) {
        setCustomInstructionsInput(String(data.customInstructions || ''));
        if (Array.isArray(data.memories)) setMemories(data.memories);
      }
    } catch {}
  };

  const loadMcps = async (tok = token) => {
    if (!tok) return;
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/mcps`, {
        headers: { Authorization: `Bearer ${tok}` }
      });
      const data = await res.json();
      if (data?.success && Array.isArray(data.mcps)) {
        setMcps(data.mcps);
      }
    } catch {}
  };

  const loadPcLink = async (tok = token) => {
    if (!tok) return;
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/pc-link`, {
        headers: { Authorization: `Bearer ${tok}` }
      });
      const data = await res.json();
      if (data?.success) {
        setPcLink((prev) => {
          if (!prev?.bridge?.online && data.bridge?.online) {
            setUsePcBridge(true);
          }
          return data;
        });
        if (data.bridge?.cwd) {
          setPcCwdInput((prev) => prev || data.bridge.cwd);
        }
      }
    } catch {}
  };

  const loadBrowserLink = async (tok = token) => {
    if (!tok) return;
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/browser-link`, {
        headers: { Authorization: `Bearer ${tok}` }
      });
      const data = await res.json();
      if (data?.success) {
        setBrowserLink((prev) => {
          if (!prev?.browser?.online && data.browser?.online) {
            setUseBrowserBridge(true);
          }
          return data;
        });
      }
    } catch {}
  };

  // Validate stored token on mount (nunca cerrar sesión por un 500/502 momentáneo)
  useEffect(() => {
    if (!token) {
      setAuthChecking(false);
      return;
    }
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    setAuthChecking(true);

    const validateSession = async (attempt = 0) => {
      try {
        const r = await fetch(`${getApiUrl()}/api/claude-workspace/me`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const d = await r.json().catch(() => null);
        if (cancelled) return;
        if (r.status === 200 && d?.success && d.user) {
          setLoginError('');
          setUser(d.user);
          setApiConfigured(d.apiConfigured !== false);
          setSelectedModel(d.user.defaultModel || d.user.allowedModels?.[0]?.id || 'claude-sonnet-5-6');
          try {
            const seenKey = `sheerit_claude_56_announced_v1:${d.user.id || d.user.username}`;
            if (!localStorage.getItem(seenKey)) setShowClaude56Modal(true);
          } catch {}
          loadConversations(token);
          loadFolders(token);
          loadSkills(token);
          loadMemory(token);
          loadPcLink(token);
          loadBrowserLink(token);
          loadMcps(token);
          setAuthChecking(false);
          return;
        }
        if (r.status === 401 || r.status === 403) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken('');
          setUser(null);
          if (d?.message) setLoginError(d.message);
          setAuthChecking(false);
          return;
        }
        // Error temporal del servidor (500/502/503/504): conservar token y reintentar
        if (attempt < 2) {
          retryTimer = setTimeout(() => {
            if (!cancelled) validateSession(attempt + 1);
          }, 2500);
          return;
        }
        setLoginError('El servidor se está reiniciando. Recarga en unos segundos (tu sesión sigue guardada).');
        setAuthChecking(false);
      } catch {
        if (cancelled) return;
        if (attempt < 2) {
          retryTimer = setTimeout(() => {
            if (!cancelled) validateSession(attempt + 1);
          }, 2500);
          return;
        }
        setLoginError('No se pudo conectar con el servidor. Recarga en unos segundos (tu sesión sigue guardada).');
        setAuthChecking(false);
      }
    };

    validateSession(0);

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [token]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUsername.trim(), password: loginPassword })
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setLoginError(data?.message || 'Credenciales inválidas.');
        return;
      }
      localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
      setToken(data.token);
      setUser(data.user);
      setSelectedModel(data.user.defaultModel || 'claude-sonnet-5-6');
      try {
        const seenKey = `sheerit_claude_56_announced_v1:${data.user.id || data.user.username}`;
        if (!localStorage.getItem(seenKey)) setShowClaude56Modal(true);
      } catch {}
      setLoginPassword('');
      loadConversations(data.token);
      loadFolders(data.token);
      loadSkills(data.token);
      loadMemory(data.token);
      loadPcLink(data.token);
      loadBrowserLink(data.token);
      loadMcps(data.token);
    } catch {
      setLoginError('Error de conexión intentando iniciar sesión.');
    } finally {
      setLoginLoading(false);
    }
  };

  useEffect(() => {
    if (!isStreaming) {
      setStreamElapsedSec(0);
      return;
    }
    const startedAt = Date.now();
    setStreamElapsedSec(0);
    const id = window.setInterval(() => {
      setStreamElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isStreaming]);

  const liveActivityStatus = useMemo(() => {
    if (!isStreaming) {
      return { working: false, tone: 'idle' as const, label: 'Quieto · Listo' };
    }
    const lastMsg = messages[messages.length - 1];
    const runningTool = lastMsg?.role === 'assistant'
      ? [...(lastMsg.toolEvents || [])].reverse().find((t) => t.status === 'running')
      : null;
    if (runningTool) {
      const toolMap: Record<string, string> = {
        browser_list_tabs: 'Revisando pestañas',
        browser_read_dom: 'Leyendo página (DOM)',
        browser_click: 'Haciendo clic en Chrome',
        browser_type: 'Escribiendo en Chrome',
        browser_navigate: 'Navegando en Chrome',
        browser_scroll: 'Desplazando página',
        browser_screenshot: 'Capturando pestaña',
        pc_list_files: 'Explorando archivos PC',
        pc_read_file: 'Leyendo archivo en PC',
        pc_write_file: 'Guardando archivo en PC',
        pc_edit_file: 'Editando código en PC',
        pc_run_command: 'Ejecutando comando en PC',
        pc_screenshot: 'Viendo pantalla PC',
        pc_mouse: 'Controlando mouse PC',
        pc_keyboard: 'Escribiendo en PC',
        web_search: 'Buscando en internet',
        web_fetch: 'Leyendo enlace web'
      };
      return {
        working: true,
        tone: 'tool' as const,
        label: toolMap[runningTool.name] || `Usando ${runningTool.name}`
      };
    }
    if (lastMsg?.role === 'assistant' && lastMsg.content && lastMsg.content.trim().length > 0) {
      return { working: true, tone: 'writing' as const, label: 'Respondiendo' };
    }
    return { working: true, tone: 'thinking' as const, label: 'Pensando' };
  }, [isStreaming, messages]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (liveActivityStatus.working) {
      const mm = Math.floor(streamElapsedSec / 60);
      const ss = String(streamElapsedSec % 60).padStart(2, '0');
      document.title = `⚡ ${liveActivityStatus.label} (${mm}:${ss}) · Sheerit Claude`;
    } else {
      document.title = 'Sheerit Claude Workspace';
    }
  }, [liveActivityStatus, streamElapsedSec]);

  useEffect(() => {
    if (!token || !user) return;
    const intervalMs = pcModalOpen || browserModalOpen ? 3000 : 15000;
    const timer = setInterval(() => {
      loadPcLink(token);
      loadBrowserLink(token);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [token, user, pcModalOpen, browserModalOpen]);

  const handleLogout = async () => {
    try {
      await fetch(`${getApiUrl()}/api/claude-workspace/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
    } catch {}
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken('');
    setUser(null);
    setPcLink(null);
    setMcps([]);
    setMessages([]);
    setConversations([]);
    setFolders([]);
    setSkills([]);
    setActiveFolderId('');
    setActiveConvId('');
    setArtifact(null);
  };

  const openCreateFolder = () => {
    setEditingFolder(null);
    setFolderNameInput('');
    setFolderIconInput('📁');
    setFolderInstrInput('');
    setFolderModalOpen(true);
  };

  const openEditFolder = (f: FolderItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingFolder(f);
    setFolderNameInput(f.name);
    setFolderIconInput(f.icon || '📁');
    setFolderInstrInput(f.instructions || '');
    setFolderModalOpen(true);
  };

  const handleSaveFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = folderNameInput.trim();
    if (!cleanName) return;
    setFolderSaving(true);
    try {
      if (editingFolder) {
        const res = await fetch(`${getApiUrl()}/api/claude-workspace/folders/${editingFolder.id}`, {
          method: 'PATCH',
          headers: authHeaders(),
          body: JSON.stringify({
            name: cleanName,
            icon: folderIconInput,
            instructions: folderInstrInput
          })
        });
        if (res.ok) {
          await loadFolders();
          setFolderModalOpen(false);
        }
      } else {
        const res = await fetch(`${getApiUrl()}/api/claude-workspace/folders`, {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            name: cleanName,
            icon: folderIconInput,
            instructions: folderInstrInput
          })
        });
        const data = await res.json();
        if (res.ok && data?.success && data.folder) {
          await loadFolders();
          setActiveFolderId(data.folder.id);
          setFolderModalOpen(false);
        }
      }
    } finally {
      setFolderSaving(false);
    }
  };

  const handleDeleteFolder = async (folderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch(`${getApiUrl()}/api/claude-workspace/folders/${folderId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (activeFolderId === folderId) setActiveFolderId('');
      setConversations((prev) => prev.map((c) => (c.folder_id === folderId ? { ...c, folder_id: null } : c)));
      setSkills((prev) => prev.map((s) => (s.folder_id === folderId ? { ...s, folder_id: null } : s)));
      await loadFolders();
    } catch {}
  };

  const handleMoveConversationFolder = async (convId: string, nextFolderId: string | null) => {
    try {
      await fetch(`${getApiUrl()}/api/claude-workspace/conversations/${convId}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ folderId: nextFolderId || null })
      });
      setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, folder_id: nextFolderId || null } : c)));
      loadFolders();
    } catch {}
  };

  const handleImportSkillUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = skillUrlInput.trim();
    if (!url) return;
    setSkillSaving(true);
    setSkillMsg(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/skills/import-url`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          url,
          name: skillNameInput.trim(),
          folderId: skillScopeFolderId || null
        })
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setSkillMsg({ type: 'err', text: data?.message || 'No se pudo importar el skill.' });
        return;
      }
      setSkillUrlInput('');
      setSkillNameInput('');
      setSkillMsg({ type: 'ok', text: `Skill "${data.skill.name}" importado y activado.` });
      await loadSkills();
    } catch {
      setSkillMsg({ type: 'err', text: 'Error de conexión al importar el skill.' });
    } finally {
      setSkillSaving(false);
    }
  };

  const handleCreateManualSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillNameInput.trim() || !skillContentInput.trim()) return;
    setSkillSaving(true);
    setSkillMsg(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/skills`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: skillNameInput.trim(),
          description: skillDescInput.trim(),
          content: skillContentInput.trim(),
          folderId: skillScopeFolderId || null
        })
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setSkillMsg({ type: 'err', text: data?.message || 'No se pudo guardar el skill.' });
        return;
      }
      setSkillNameInput('');
      setSkillDescInput('');
      setSkillContentInput('');
      setSkillMsg({ type: 'ok', text: `Skill "${data.skill.name}" creado y activado.` });
      await loadSkills();
    } catch {
      setSkillMsg({ type: 'err', text: 'Error de conexión al guardar el skill.' });
    } finally {
      setSkillSaving(false);
    }
  };

  const handleToggleSkill = async (sk: SkillItem) => {
    const nextEnabled = !Boolean(sk.enabled);
    try {
      await fetch(`${getApiUrl()}/api/claude-workspace/skills/${sk.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ enabled: nextEnabled })
      });
      setSkills((prev) => prev.map((s) => (s.id === sk.id ? { ...s, enabled: nextEnabled ? 1 : 0 } : s)));
    } catch {}
  };

  const handleDeleteSkill = async (skillId: string) => {
    try {
      await fetch(`${getApiUrl()}/api/claude-workspace/skills/${skillId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      setSkills((prev) => prev.filter((s) => s.id !== skillId));
    } catch {}
  };

  const handleSaveCustomInstructions = async (e: React.FormEvent) => {
    e.preventDefault();
    setMemorySaving(true);
    setMemoryNotice(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/custom-instructions`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ customInstructions: customInstructionsInput })
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setMemoryNotice({ type: 'err', text: data?.message || 'No se pudieron guardar las instrucciones.' });
      } else {
        setMemoryNotice({ type: 'ok', text: 'Instrucciones permanentes guardadas. Ya aplican a todos tus chats.' });
      }
    } catch {
      setMemoryNotice({ type: 'err', text: 'Error de conexión guardando instrucciones.' });
    } finally {
      setMemorySaving(false);
    }
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemoryInput.trim()) return;
    setMemorySaving(true);
    setMemoryNotice(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/memories`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ content: newMemoryInput.trim(), category: newMemoryCategory })
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setMemoryNotice({ type: 'err', text: data?.message || 'No se pudo guardar la memoria.' });
      } else {
        setMemories((prev) => [data.memory, ...prev]);
        setNewMemoryInput('');
        setMemoryNotice({ type: 'ok', text: 'Recuerdo guardado permanentemente.' });
      }
    } catch {
      setMemoryNotice({ type: 'err', text: 'Error de conexión guardando memoria.' });
    } finally {
      setMemorySaving(false);
    }
  };

  const handleDeleteMemory = async (memId: string) => {
    try {
      await fetch(`${getApiUrl()}/api/claude-workspace/memories/${memId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      setMemories((prev) => prev.filter((m) => m.id !== memId));
    } catch {}
  };

  const handleOpenConversation = async (convId: string) => {
    if (isStreaming) return;
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
    setActiveConvId(convId);
    setArtifact(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/conversations/${convId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data?.success) {
        setMessages(data.messages || []);
        if (data.conversation?.model) setSelectedModel(data.conversation.model);
        setCustomSystemPrompt(data.conversation?.system_prompt || '');
        isAutoScrollRef.current = true;
        setTimeout(() => scrollToBottom(true), 60);
      }
    } catch {}
  };

  const handleNewChat = () => {
    if (isStreaming) return;
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
    setActiveConvId('');
    setMessages([]);
    setAttachments([]);
    setArtifact(null);
    setInput('');
  };

  const handleDeleteConversation = async (convId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch(`${getApiUrl()}/api/claude-workspace/conversations/${convId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConvId === convId) {
        handleNewChat();
      }
    } catch {}
  };

  const handleTogglePin = async (conv: ConversationSummary, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextPinned = !Boolean(conv.pinned);
    try {
      await fetch(`${getApiUrl()}/api/claude-workspace/conversations/${conv.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ pinned: nextPinned })
      });
      loadConversations();
    } catch {}
  };

  const handleSaveRename = async (convId: string) => {
    const clean = editingTitle.trim();
    setEditingConvId(null);
    if (!clean) return;
    try {
      await fetch(`${getApiUrl()}/api/claude-workspace/conversations/${convId}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ title: clean })
      });
      setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, title: clean } : c)));
    } catch {}
  };

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    isAutoScrollRef.current = dist < 120;
    setShowScrollBtn(dist > 160);
  };

  const scrollToBottom = (force = false) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (force || isAutoScrollRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom(false);
  }, [messages]);

  // Auto-dispatch queued messages once streaming finishes
  useEffect(() => {
    if (isStreaming || queuePaused || messageQueue.length === 0) return;
    const nextItem = messageQueue[0];
    const t = setTimeout(() => {
      setMessageQueue((prev) => prev.filter((x) => x.id !== nextItem.id));
      sendMessageNow(nextItem.text, nextItem.attachments);
    }, 120);
    return () => clearTimeout(t);
  }, [isStreaming, queuePaused, messageQueue]);

  const MAX_ATTACHMENT_BYTES = 30 * 1024 * 1024; // 30 MB

  const readFileAsAttachment = (file: File, fallbackPrefix = 'archivo') => {
    if (file.size > MAX_ATTACHMENT_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      showTempVoiceError(`El archivo "${file.name}" pesa ${sizeMb} MB (el límite máximo por archivo es 30 MB).`);
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = typeof evt.target?.result === 'string' ? evt.target.result : '';
      if (!dataUrl) return;
      const name = file.name && file.name !== 'image.png'
        ? file.name
        : `${fallbackPrefix}_${Date.now()}.${(file.type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`;
      setAttachments((prev) => [...prev.slice(0, 5), { name, type: file.type || 'application/octet-stream', size: file.size || 0, dataUrl }]);
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (!token) return;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types || []).includes('Files');

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.stopPropagation();
      dragDepthRef.current += 1;
      setIsDraggingFiles(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };
    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.stopPropagation();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setIsDraggingFiles(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      dragDepthRef.current = 0;
      setIsDraggingFiles(false);
      const files = Array.from(e.dataTransfer?.files || []);
      if (files.length > 0) {
        files.slice(0, 6).forEach((f) => readFileAsAttachment(f));
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [token]);

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const cd = e.clipboardData;
    if (!cd) return;
    const files: File[] = [];
    if (cd.items) {
      for (const item of Array.from(cd.items)) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) files.push(f);
        }
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      files.forEach((f) => readFileAsAttachment(f, 'captura'));
    }
  };

  const showTempVoiceError = (msg: string) => {
    setVoiceError(msg);
    window.setTimeout(() => {
      setVoiceError((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const stopVoiceRecording = () => {
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    setIsRecordingVoice(false);
  };

  const startVoiceRecording = async () => {
    setVoiceError(null);
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === 'undefined') {
      showTempVoiceError('Tu navegador no permite grabar audio desde el micrófono.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordingStreamRef.current = stream;
      const preferredMime =
        ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) =>
          MediaRecorder.isTypeSupported(t)
        ) || '';
      const recorder = preferredMime ? new MediaRecorder(stream, { mimeType: preferredMime }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (evt: BlobEvent) => {
        if (evt.data && evt.data.size > 0) {
          audioChunksRef.current.push(evt.data);
        }
      };

      recorder.onstop = async () => {
        if (recordingTimerRef.current !== null) {
          window.clearInterval(recordingTimerRef.current);
          recordingTimerRef.current = null;
        }
        if (recordingStreamRef.current) {
          recordingStreamRef.current.getTracks().forEach((t) => t.stop());
          recordingStreamRef.current = null;
        }
        setIsRecordingVoice(false);

        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        if (!chunks.length) return;

        const blobType = chunks[0]?.type || recorder.mimeType || preferredMime || 'audio/webm';
        const blob = new Blob(chunks, { type: blobType });
        if (blob.size < 400) return;

        setIsTranscribingVoice(true);
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => reject(new Error('Error leyendo el audio grabado'));
            reader.readAsDataURL(blob);
          });
          const res = await fetch(`${getApiUrl()}/api/claude-workspace/transcribe`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ audioBase64: dataUrl, mimeType: blobType })
          });
          const data = await res.json();
          if (!res.ok || !data?.success) {
            showTempVoiceError(data?.message || 'No se pudo transcribir el audio.');
            return;
          }
          const transcribed = String(data.text || '').trim();
          if (!transcribed) {
            showTempVoiceError('No se detectó voz clara en el audio.');
            return;
          }
          setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcribed}` : transcribed));
          window.setTimeout(() => textareaRef.current?.focus(), 40);
        } catch {
          showTempVoiceError('Error de conexión al transcribir el audio.');
        } finally {
          setIsTranscribingVoice(false);
        }
      };

      setRecordingSeconds(0);
      setIsRecordingVoice(true);
      recorder.start();
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => {
          const next = prev + 1;
          if (next >= 120) {
            stopVoiceRecording();
          }
          return next;
        });
      }, 1000);
    } catch {
      showTempVoiceError('Permiso de micrófono denegado o dispositivo no disponible.');
      setIsRecordingVoice(false);
    }
  };

  const toggleVoiceRecording = () => {
    if (isTranscribingVoice) return;
    if (isRecordingVoice) {
      stopVoiceRecording();
    } else {
      startVoiceRecording();
    }
  };

  const cleanTextForSpeech = (raw: string) =>
    raw
      .replace(/```[\s\S]*?```/g, ' bloque de código ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/[*_~>-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const toggleSpeakMessage = (idx: number, rawText: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingMsgIdx === idx) {
      window.speechSynthesis.cancel();
      setSpeakingMsgIdx(null);
      return;
    }
    window.speechSynthesis.cancel();
    const clean = cleanTextForSpeech(rawText);
    if (!clean) {
      setSpeakingMsgIdx(null);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(clean);
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('es-co')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('es-419')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('es-mx')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('es-es')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('es'));
    if (preferredVoice) utterance.voice = preferredVoice;
    utterance.lang = preferredVoice?.lang || 'es-CO';
    utterance.rate = 1.03;
    utterance.onend = () => setSpeakingMsgIdx((cur) => (cur === idx ? null : cur));
    utterance.onerror = () => setSpeakingMsgIdx((cur) => (cur === idx ? null : cur));
    setSpeakingMsgIdx(idx);
    window.speechSynthesis.speak(utterance);
  };

  const sendMessageNow = async (customText?: string, customAtts?: AttachmentItem[]) => {
    const textToSend = (typeof customText === 'string' ? customText : input).trim();
    const attsToSend = Array.isArray(customAtts) ? customAtts : [...attachments];
    if (!textToSend && attsToSend.length === 0) return;

    if (isStreaming) {
      setMessageQueue((prev) => [
        ...prev,
        { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, text: textToSend, attachments: attsToSend }
      ]);
      if (typeof customText !== 'string') {
        setInput('');
        setAttachments([]);
      }
      return;
    }

    if (typeof customText !== 'string') {
      setInput('');
      setAttachments([]);
    }

    const userMsg: ChatMessageItem = {
      role: 'user',
      content: textToSend || `[Adjunto: ${attsToSend.map((a) => a.name).join(', ')}]`,
      attachments: attsToSend,
      created_at: new Date().toISOString()
    };

    const assistantPlaceholder: ChatMessageItem = {
      role: 'assistant',
      content: '',
      thinking: '',
      model: selectedModel
    };

    const assistantIdx = messages.length + 1;
    setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
    setIsStreaming(true);
    isAutoScrollRef.current = true;

    const ac = new AbortController();
    abortControllerRef.current = ac;

    try {
      const endpoint = orchestratorMode
        ? `${getApiUrl()}/api/claude-workspace/orchestrate`
        : `${getApiUrl()}/api/claude-workspace/chat`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: authHeaders(),
        signal: ac.signal,
        body: JSON.stringify({
          conversationId: activeConvId || undefined,
          message: textToSend,
          model: selectedModel,
          thinking_level: thinkingLevel,
          verbosity,
          style_profile: styleProfile,
          system_prompt: customSystemPrompt,
          folder_id: activeFolderId || undefined,
          use_pc_bridge: Boolean(usePcBridge && pcLink?.bridge?.online && pcLink?.cliEnabled !== false),
          useBrowserBridge: Boolean(useBrowserBridge && browserLink?.browser?.online),
          allow_screen_control: Boolean(allowScreenControl),
          attachments: attsToSend
        })
      });

      if (!response.ok) {
        let errMsg = `Error HTTP ${response.status}`;
        try {
          const errJson = await response.json();
          errMsg = errJson.message || errMsg;
        } catch {}
        throw new Error(errMsg);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('Sin stream de respuesta.');
      const decoder = new TextDecoder('utf-8');
      let buf = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() || '';

        for (const raw of lines) {
          const trimmed = raw.trim();
          if (!trimmed.startsWith('data: ')) continue;
          const jsonStr = trimmed.slice(6).trim();
          if (!jsonStr) continue;
          try {
            const evt = JSON.parse(jsonStr);
            if (evt.type === 'meta' && evt.conversationId) {
              setActiveConvId(evt.conversationId);
              loadConversations();
            } else if (evt.type === 'thinking' && evt.delta) {
              setMessages((prev) => {
                const next = [...prev];
                if (next[assistantIdx]) {
                  next[assistantIdx] = {
                    ...next[assistantIdx],
                    thinking: (next[assistantIdx].thinking || '') + evt.delta
                  };
                }
                return next;
              });
            } else if (evt.type === 'tasks' && Array.isArray(evt.tasks)) {
              setMessages((prev) => {
                const next = [...prev];
                if (next[assistantIdx]) {
                  next[assistantIdx] = { ...next[assistantIdx], tasks: evt.tasks as TaskItem[] };
                }
                return next;
              });
            } else if (evt.type === 'tool_start' && evt.toolId) {
              setMessages((prev) => {
                const next = [...prev];
                if (next[assistantIdx]) {
                  const prevTools = next[assistantIdx].toolEvents || [];
                  next[assistantIdx] = {
                    ...next[assistantIdx],
                    toolEvents: [
                      ...prevTools,
                      {
                        toolId: evt.toolId,
                        name: evt.name || 'pc_tool',
                        input: evt.input || {},
                        status: 'running'
                      }
                    ]
                  };
                }
                return next;
              });
            } else if (evt.type === 'tool_result' && evt.toolId) {
              if (evt.cwd) {
                setPcLink((prev) => (prev ? { ...prev, bridge: { ...prev.bridge, cwd: evt.cwd } } : prev));
              }
              setMessages((prev) => {
                const next = [...prev];
                if (next[assistantIdx]) {
                  const prevTools = next[assistantIdx].toolEvents || [];
                  next[assistantIdx] = {
                    ...next[assistantIdx],
                    toolEvents: prevTools.map((t) =>
                      t.toolId === evt.toolId
                        ? {
                            ...t,
                            status: evt.ok ? 'ok' : 'error',
                            preview: evt.preview || '',
                            cwd: evt.cwd || null,
                            imageDataUrl: evt.imageDataUrl || t.imageDataUrl || null
                          }
                        : t
                    )
                  };
                }
                return next;
              });
            } else if (evt.type === 'token' && evt.delta) {
              setMessages((prev) => {
                const next = [...prev];
                if (next[assistantIdx]) {
                  next[assistantIdx] = {
                    ...next[assistantIdx],
                    content: (next[assistantIdx].content || '') + evt.delta
                  };
                }
                return next;
              });
            } else if (evt.type === 'done') {
              if (evt.quota && user) {
                setUser((prev) => (prev ? { ...prev, quota: evt.quota } : prev));
              }
              loadConversations();
            } else if (evt.type === 'error') {
              setMessages((prev) => {
                const next = [...prev];
                if (next[assistantIdx]) {
                  next[assistantIdx] = {
                    ...next[assistantIdx],
                    content: `⚠️ ${evt.error || 'Ocurrió un error procesando la respuesta.'}`
                  };
                }
                return next;
              });
            }
          } catch {}
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setQueuePaused(true);
      } else {
        setMessages((prev) => {
          const next = [...prev];
          if (next[assistantIdx]) {
            next[assistantIdx] = {
              ...next[assistantIdx],
              content: `⚠️ ${err?.message || 'Error de conexión con Claude.'}`
            };
          }
          return next;
        });
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/change-password`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ currentPassword: currentPassInput, newPassword: newPassInput })
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setPassMsg({ type: 'err', text: data?.message || 'No se pudo cambiar la contraseña.' });
        return;
      }
      if (data.token) {
        localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
        setToken(data.token);
      }
      setPassMsg({ type: 'ok', text: 'Contraseña actualizada correctamente.' });
      setCurrentPassInput('');
      setNewPassInput('');
      setTimeout(() => {
        setPassModalOpen(false);
        setPassMsg(null);
      }, 1200);
    } catch {
      setPassMsg({ type: 'err', text: 'Error de conexión.' });
    }
  };

  const filteredConversations = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    return conversations.filter((c) => {
      if (activeFolderId && c.folder_id !== activeFolderId) return false;
      if (q && !c.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [conversations, chatSearch, activeFolderId]);

  const groupedConversations = useMemo(() => {
    const pinned = filteredConversations.filter((c) => Boolean(c.pinned));
    const todayStr = new Date().toDateString();
    const today = filteredConversations.filter((c) => !c.pinned && c.updated_at && new Date(c.updated_at).toDateString() === todayStr);
    const older = filteredConversations.filter((c) => !c.pinned && (!c.updated_at || new Date(c.updated_at).toDateString() !== todayStr));
    return { pinned, today, older };
  }, [filteredConversations]);

  // Theme tokens (Claude warm palette)
  const bgMain = isDark ? 'bg-[#1e1d1b] text-[#edece8]' : 'bg-[#f5f4ef] text-[#1f1e1b]';
  const bgSidebar = isDark ? 'bg-[#171614] border-[#2e2c28]' : 'bg-[#eceae1] border-[#dedad0]';
  const bgCard = isDark ? 'bg-[#2a2925] border-[#3b3934]' : 'bg-white border-[#dedad0]';
  const bgMutedText = isDark ? 'text-[#a39f95]' : 'text-[#6c685f]';

  if (authChecking) {
    return (
      <div className={`min-h-[100dvh] flex flex-col items-center justify-center gap-3 ${bgMain}`}>
        <ClaudeStarburst size={36} />
        <p className={`text-sm font-medium ${bgMutedText}`}>Cargando tu espacio de Claude...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className={`min-h-[100dvh] flex flex-col items-center justify-center px-4 py-8 sm:py-10 ${bgMain}`}>
        <div className={`w-full max-w-md rounded-3xl border p-6 sm:p-8 shadow-2xl ${bgCard}`}>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <ClaudeStarburst size={30} />
              <div>
                <h1 className="text-xl font-bold tracking-tight" style={{ fontFamily: 'Georgia, Cambria, serif' }}>
                  Claude Workspace
                </h1>
                <p className={`text-xs ${bgMutedText}`}>Acceso privado Sheerit ($60k/mes)</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsDark(!isDark)}
              className="p-2 rounded-xl hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
              title="Cambiar tema"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          {loginError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-400 text-xs font-medium">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${bgMutedText}`}>Usuario o correo asignado</label>
              <input
                type="text"
                required
                autoFocus
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="ej. carlos.perez"
                className={`w-full px-4 py-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-[#d97757]/60 ${
                  isDark ? 'bg-[#1e1d1b] border-[#3b3934] text-white' : 'bg-[#faf9f5] border-[#d6d2c7] text-gray-900'
                }`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${bgMutedText}`}>Contraseña</label>
              <div className="relative">
                <input
                  type={showLoginPass ? 'text' : 'password'}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className={`w-full pl-4 pr-11 py-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-[#d97757]/60 ${
                    isDark ? 'bg-[#1e1d1b] border-[#3b3934] text-white' : 'bg-[#faf9f5] border-[#d6d2c7] text-gray-900'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPass(!showLoginPass)}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 ${bgMutedText} cursor-pointer`}
                >
                  {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3 rounded-xl bg-[#d97757] hover:bg-[#c86646] text-white font-bold text-sm shadow-md transition-all disabled:opacity-50 cursor-pointer"
            >
              {loginLoading ? 'Verificando acceso...' : 'Entrar a Claude'}
            </button>
          </form>

          <div className={`mt-6 pt-4 border-t ${isDark ? 'border-[#3b3934]' : 'border-[#e2dfd5]'} flex items-center justify-between text-xs ${bgMutedText}`}>
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3.5 h-3.5 text-[#d97757]" /> Sesión privada en BD
            </span>
            <button
              type="button"
              onClick={onNavigateHome}
              className="hover:underline text-[#d97757] font-semibold cursor-pointer"
            >
              Volver a sheerit.co
            </button>
          </div>
        </div>
      </div>
    );
  }

  const dailyPct = user.quota.dailyLimit > 0
    ? Math.min(100, Math.round((user.quota.messagesToday / user.quota.dailyLimit) * 100))
    : 0;
  const usdToCop = user.quota.usdToCop ?? 3475;
  const monthlyBudgetUsd = user.quota.monthlyBudgetUsd ?? 24;
  const monthlyBudgetCop = user.quota.monthlyBudgetCop ?? 100800;
  const costMonthUsd = user.quota.costMonthUsd ?? 0;
  const costMonthCop = user.quota.costMonthCop ?? Math.round(costMonthUsd * usdToCop);
  const remainingBudgetUsd = user.quota.remainingBudgetUsd ?? Math.max(0, monthlyBudgetUsd - costMonthUsd);
  const remainingBudgetCop = user.quota.remainingBudgetCop ?? Math.max(0, Math.round(remainingBudgetUsd * usdToCop));
  const budgetUsedPct = user.quota.budgetUsedPct ?? (monthlyBudgetUsd > 0 ? Math.min(100, Math.round((costMonthUsd / monthlyBudgetUsd) * 1000) / 10) : 0);
  const remainingBudgetPct = Math.max(0, Math.min(100, Math.round((100 - budgetUsedPct) * 10) / 10));
  const window5hBudgetUsd = user.quota.window5hBudgetUsd ?? Math.min(monthlyBudgetUsd, 3);
  const cost5hUsd = user.quota.cost5hUsd ?? 0;
  const window5hUsedPct = user.quota.window5hUsedPct ?? 0;
  const window5hRemainingUsd = user.quota.window5hRemainingUsd ?? Math.max(0, window5hBudgetUsd - cost5hUsd);
  const window5hResetInMinutes = user.quota.window5hResetInMinutes ?? 0;
  const window7dBudgetUsd = user.quota.window7dBudgetUsd ?? Math.min(monthlyBudgetUsd, 7.5);
  const cost7dUsd = user.quota.cost7dUsd ?? 0;
  const window7dUsedPct = user.quota.window7dUsedPct ?? 0;
  const window7dResetInHours = user.quota.window7dResetInHours ?? 0;
  const unlimitedPace = Boolean(user.quota.unlimitedPace);

  const updatePaceMode = async (nextUnlimited: boolean) => {
    setPaceSaving(true);
    try {
      const res = await fetch(`${getApiUrl()}/api/claude-workspace/pace-mode`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ unlimitedPace: nextUnlimited })
      });
      const data = await res.json();
      if (res.ok && data?.success && data.quota) {
        setUser((prev) => (prev ? { ...prev, quota: data.quota } : prev));
        setPaceModalOpen(false);
      }
    } catch {} finally {
      setPaceSaving(false);
    }
  };

  // Pronóstico de gasto día a día vs promedio ideal mensual (hora Colombia UTC-5)
  const nowBogota = new Date(Date.now() - 5 * 3600 * 1000);
  const dayOfMonth = Math.max(1, nowBogota.getUTCDate());
  const totalDaysInMonth = new Date(Date.UTC(nowBogota.getUTCFullYear(), nowBogota.getUTCMonth() + 1, 0)).getUTCDate();
  const idealDailyCop = monthlyBudgetCop / totalDaysInMonth;
  const actualDailyCop = costMonthCop / dayOfMonth;
  const projectedMonthCop = Math.round(actualDailyCop * totalDaysInMonth);
  const paceDeltaCop = projectedMonthCop - monthlyBudgetCop;
  const dailyDeltaCop = Math.round(actualDailyCop - idealDailyCop);
  const paceDeltaPct = monthlyBudgetCop > 0 ? Math.round((Math.abs(paceDeltaCop) / monthlyBudgetCop) * 100) : 0;
  const modelEstimates = user.quota.modelEstimates ?? [];
  const activeEstimate = modelEstimates.find((e) => e.modelId === selectedModel) || modelEstimates[0];
  const haikuEstimate = modelEstimates.find((e) => e.modelId.includes('haiku'));
  const haikuAllowed = (user.allowedModels || []).some((m) => m.id === haikuEstimate?.modelId);
  const currentConv = conversations.find((c) => c.id === activeConvId);
  const effectiveFolderId = currentConv?.folder_id || activeFolderId || '';
  const activeFolderObj = folders.find((f) => f.id === effectiveFolderId) || null;
  const activeSkillsList = skills.filter(
    (s) => Boolean(s.enabled) && (!s.folder_id || (effectiveFolderId && s.folder_id === effectiveFolderId))
  );

  const renderConvList = (label: string, items: ConversationSummary[]) => {
    if (items.length === 0) return null;
    return (
      <div className="mb-3">
        <div className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${bgMutedText}`}>{label}</div>
        <div className="space-y-0.5">
          {items.map((c) => {
            const isActive = activeConvId === c.id;
            return (
              <div
                key={c.id}
                onClick={() => handleOpenConversation(c.id)}
                className={`group flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs cursor-pointer transition-colors ${
                  isActive
                    ? isDark ? 'bg-[#2a2925] text-white font-semibold' : 'bg-white text-gray-900 font-semibold shadow-sm'
                    : isDark ? 'hover:bg-[#24221f] text-[#cfccc4]' : 'hover:bg-[#e3e0d5] text-[#3a3832]'
                }`}
              >
                {editingConvId === c.id ? (
                  <input
                    type="text"
                    autoFocus
                    value={editingTitle}
                    onChange={(e) => setEditingTitle(e.target.value)}
                    onBlur={() => handleSaveRename(c.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveRename(c.id);
                      if (e.key === 'Escape') setEditingConvId(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 bg-transparent border-b border-[#d97757] outline-none text-xs"
                  />
                ) : (
                  <span className="flex-1 truncate">{c.title}</span>
                )}
                <div className="hidden group-hover:flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => handleTogglePin(c, e)}
                    title={c.pinned ? 'Desfijar' : 'Fijar'}
                    className={`p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 ${c.pinned ? 'text-[#d97757]' : bgMutedText}`}
                  >
                    <Pin className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingConvId(c.id);
                      setEditingTitle(c.title);
                    }}
                    title="Renombrar"
                    className={`p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 ${bgMutedText}`}
                  >
                    <Edit2 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteConversation(c.id, e)}
                    title="Eliminar"
                    className="p-1 rounded hover:bg-rose-500/20 text-rose-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                {folders.length > 0 && (
                  <select
                    value={c.folder_id || ''}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      e.stopPropagation();
                      handleMoveConversationFolder(c.id, e.target.value || null);
                    }}
                    title="Mover a carpeta"
                    className={`hidden group-hover:block max-w-[78px] truncate text-[10px] rounded px-1 py-0.5 border outline-none cursor-pointer ${
                      isDark ? 'bg-[#1e1d1b] border-[#3b3934] text-[#cfccc4]' : 'bg-[#faf9f5] border-[#dedad0] text-gray-700'
                    }`}
                  >
                    <option value="">Sin carpeta</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.icon} {f.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderComposer = (centered = false) => (
    <div className={`w-full ${centered ? 'max-w-3xl mx-auto' : 'max-w-3xl mx-auto'} rounded-2xl border shadow-lg transition-all ${bgCard}`}>
      {/* Queue banner (IAOffline) */}
      {messageQueue.length > 0 && (
        <div className={`px-3.5 py-2 border-b text-xs flex flex-wrap items-center justify-between gap-2 ${isDark ? 'border-[#3b3934] bg-[#22211e]' : 'border-[#e6e3da] bg-[#faf9f5]'}`}>
          <span className="font-semibold text-[#d97757]">
            En cola ({messageQueue.length}): {messageQueue[0].text.slice(0, 48)}{messageQueue[0].text.length > 48 ? '…' : ''}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQueuePaused(!queuePaused)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/10 dark:bg-white/10 font-semibold cursor-pointer"
            >
              {queuePaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              <span>{queuePaused ? 'Reanudar' : 'Pausar'}</span>
            </button>
            <button
              type="button"
              onClick={() => setMessageQueue([])}
              className="text-rose-400 hover:underline cursor-pointer"
            >
              Limpiar
            </button>
          </div>
        </div>
      )}

      {/* Attachment chips */}
      {attachments.length > 0 && (
        <div className="px-3.5 pt-3 flex flex-wrap gap-2">
          {attachments.map((att, idx) => (
            <div
              key={idx}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs ${
                isDark ? 'bg-[#1e1d1b] border-[#3b3934]' : 'bg-[#f5f4ef] border-[#dedad0]'
              }`}
            >
              {att.type.startsWith('image/') && att.dataUrl ? (
                <img src={att.dataUrl} alt={att.name} className="w-5 h-5 rounded object-cover" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-[#d97757]" />
              )}
              <span className="max-w-[140px] truncate font-medium">{att.name}</span>
              <button
                type="button"
                onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                className="hover:text-rose-400 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Style & Custom Instructions popover */}
      {controlsOpen && (
        <div className={`px-4 py-3 border-b space-y-3 text-xs ${isDark ? 'border-[#3b3934] bg-[#22211e]' : 'border-[#e6e3da] bg-[#faf9f5]'}`}>
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#d97757]">Estilo de Escritura e Instrucciones (IAOffline)</span>
            <button type="button" onClick={() => setControlsOpen(false)} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className={`block text-[11px] font-semibold mb-1 ${bgMutedText}`}>Tono de respuesta</label>
              <input
                type="text"
                value={styleProfile.tone}
                onChange={(e) => setStyleProfile((p) => ({ ...p, tone: e.target.value }))}
                placeholder="ej. directo, natural, reflexivo"
                className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${
                  isDark ? 'bg-[#1e1d1b] border-[#3b3934]' : 'bg-white border-[#dedad0]'
                }`}
              />
            </div>
            <div>
              <label className={`block text-[11px] font-semibold mb-1 ${bgMutedText}`}>Conectores preferidos</label>
              <input
                type="text"
                value={styleProfile.connectors}
                onChange={(e) => setStyleProfile((p) => ({ ...p, connectors: e.target.value }))}
                placeholder="ej. además, en resumen, mira"
                className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${
                  isDark ? 'bg-[#1e1d1b] border-[#3b3934]' : 'bg-white border-[#dedad0]'
                }`}
              />
            </div>
          </div>
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${bgMutedText}`}>Instrucciones permanentes de este chat</label>
            <textarea
              rows={2}
              value={customSystemPrompt}
              onChange={(e) => setCustomSystemPrompt(e.target.value)}
              placeholder="Ej. Responde como arquitecto senior en TypeScript o redacta todo para clientes en Colombia..."
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none resize-none ${
                isDark ? 'bg-[#1e1d1b] border-[#3b3934]' : 'bg-white border-[#dedad0]'
              }`}
            />
          </div>
        </div>
      )}

      <div className="px-3 sm:px-4 pt-3 pb-1.5">
        <textarea
          ref={textareaRef}
          rows={centered ? 3 : 2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onPaste={handlePaste}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              sendMessageNow();
            }
          }}
          placeholder="¿En qué te puedo ayudar hoy?"
          className="w-full bg-transparent outline-none resize-none text-[15px] leading-relaxed placeholder:opacity-55"
        />
      </div>

      {voiceError && (
        <div className={`mx-3 sm:mx-4 mb-1 px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center justify-between gap-2 ${
          isDark ? 'bg-rose-500/10 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
        }`}>
          <span>{voiceError}</span>
          <button type="button" onClick={() => setVoiceError(null)} className="cursor-pointer opacity-75 hover:opacity-100">
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Bottom toolbar */}
      <div className="px-2.5 sm:px-3 pb-2.5 sm:pb-3 pt-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,audio/*,.mp3,.wav,.m4a,.ogg,.oga,.opus,.webm,.aac,.flac,.pdf,.docx,.doc,.xlsx,.xls,.pptx,.rtf,.txt,.md,.csv,.json,.js,.jsx,.ts,.tsx,.py,.html,.css,.sql,.xml"
            className="hidden"
            onChange={(e) => {
              Array.from(e.target.files || []).forEach((f) => readFileAsAttachment(f));
              if (fileInputRef.current) fileInputRef.current.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Adjuntar PDF (hasta 30 MB), Word (.docx), Excel (.xlsx), imágenes, audio o código"
            className={`p-2 rounded-xl border text-xs transition-colors cursor-pointer ${
              isDark ? 'border-[#3b3934] hover:bg-[#35332e]' : 'border-[#dedad0] hover:bg-[#f0eee6]'
            }`}
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleVoiceRecording}
            disabled={isTranscribingVoice}
            title={
              isTranscribingVoice
                ? 'Transcribiendo audio...'
                : isRecordingVoice
                  ? 'Detener y transcribir'
                  : 'Dictar por voz (IA)'
            }
            className={`inline-flex items-center gap-1.5 px-2 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait ${
              isRecordingVoice
                ? 'border-rose-500 bg-rose-500/15 text-rose-500 animate-pulse'
                : isDark
                  ? 'border-[#3b3934] hover:bg-[#35332e]'
                  : 'border-[#dedad0] hover:bg-[#f0eee6]'
            }`}
          >
            {isTranscribingVoice ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#d97757]" />
            ) : isRecordingVoice ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span className="text-[11px] tabular-nums">
                  {Math.floor(recordingSeconds / 60)}:{String(recordingSeconds % 60).padStart(2, '0')}
                </span>
              </>
            ) : (
              <Mic className="w-4 h-4" />
            )}
          </button>

          {/* Thinking slider pill */}
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-semibold ${
              thinkingLevel !== 'off'
                ? 'border-[#d97757]/50 bg-[#d97757]/10 text-[#d97757]'
                : isDark ? 'border-[#3b3934] text-[#a39f95]' : 'border-[#dedad0] text-[#6c685f]'
            }`}
          >
            <span>{THINKING_LABELS[thinkingLevel]}</span>
            <input
              type="range"
              min={0}
              max={3}
              step={1}
              value={THINKING_LEVELS.indexOf(thinkingLevel)}
              onChange={(e) => setThinkingLevel(THINKING_LEVELS[parseInt(e.target.value, 10)])}
              className="w-12 accent-[#d97757] cursor-pointer"
              title="Nivel de pensamiento extendido"
            />
          </div>

          {/* Orchestrator toggle pill */}
          <button
            type="button"
            onClick={() => setOrchestratorMode((v) => !v)}
            title="Modo Orquestador: divide la tarea en subtareas paralelas usando el modelo justo (Haiku/Sonnet/Opus) y luego sintetiza y verifica una sola respuesta final."
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
              orchestratorMode
                ? 'border-[#d97757] bg-[#d97757]/15 text-[#d97757] shadow-sm'
                : isDark
                  ? 'border-[#3b3934] text-[#a39f95] hover:border-[#d97757]/40 hover:text-[#f0eee6]'
                  : 'border-[#dedad0] text-[#6c685f] hover:border-[#d97757]/40 hover:text-[#1f1e1b]'
            }`}
          >
            <span>⚡ Orquestador</span>
          </button>

          {/* Verbosity slider pill */}
          <div
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-semibold ${
              isDark ? 'border-[#3b3934] text-[#a39f95]' : 'border-[#dedad0] text-[#6c685f]'
            }`}
          >
            <span>{VERBOSITY_LABELS[verbosity]}</span>
            <input
              type="range"
              min={0}
              max={2}
              step={1}
              value={VERBOSITY_LEVELS.indexOf(verbosity)}
              onChange={(e) => setVerbosity(VERBOSITY_LEVELS[parseInt(e.target.value, 10)])}
              className="w-10 accent-[#d97757] cursor-pointer"
              title="Extensión de respuesta"
            />
          </div>

          <button
            type="button"
            onClick={() => setControlsOpen(!controlsOpen)}
            title="Estilo e instrucciones"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer ${
              controlsOpen
                ? 'border-[#d97757] bg-[#d97757]/15 text-[#d97757]'
                : isDark ? 'border-[#3b3934] hover:bg-[#35332e]' : 'border-[#dedad0] hover:bg-[#f0eee6]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Estilo</span>
          </button>
        </div>

        <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2">
          {/* Model dropdown */}
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className={`flex-1 sm:flex-none min-w-0 max-w-full sm:max-w-[260px] truncate px-2.5 py-1.5 rounded-xl border text-xs font-semibold outline-none cursor-pointer ${
              isDark ? 'bg-[#1e1d1b] border-[#3b3934] text-[#edece8]' : 'bg-[#faf9f5] border-[#dedad0] text-gray-800'
            }`}
          >
            {(user.allowedModels || []).map((m) => {
              const est = modelEstimates.find((item) => item.modelId === m.id);
              const approxLabel = est ? ` (~${est.estimatedMsgsRemaining.toLocaleString('es-CO')} msgs)` : '';
              return (
                <option key={m.id} value={m.id}>
                  {m.name}{approxLabel}
                </option>
              );
            })}
          </select>

          {isStreaming ? (
            <div className="flex items-center gap-1.5 shrink-0">
              {(input.trim() || attachments.length > 0) && (
                <button
                  type="button"
                  onClick={() => sendMessageNow()}
                  title="Encolar mensaje para enviar al terminar"
                  className="px-3 py-2 rounded-xl bg-[#d97757]/20 text-[#d97757] font-bold text-xs cursor-pointer"
                >
                  + Cola
                </button>
              )}
              <button
                type="button"
                onClick={() => abortControllerRef.current?.abort()}
                title="Detener generación"
                className="p-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white transition-colors cursor-pointer shrink-0"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!input.trim() && attachments.length === 0}
              onClick={() => sendMessageNow()}
              className="p-2.5 rounded-xl bg-[#d97757] hover:bg-[#c86646] disabled:opacity-35 text-white transition-all shadow-sm cursor-pointer shrink-0"
              title="Enviar (Enter)"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {(activeFolderObj || activeSkillsList.length > 0 || (pcLink?.bridge?.online && pcLink?.cliEnabled !== false) || mcps.some((m) => m.enabled)) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px]">
          {pcLink?.bridge?.online && pcLink?.cliEnabled !== false && (
            <button
              type="button"
              onClick={() => setUsePcBridge((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-semibold cursor-pointer transition-colors ${
                usePcBridge
                  ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-500'
                  : isDark
                    ? 'bg-[#2a2925] border-[#3b3934] text-[#a39f95]'
                    : 'bg-white border-[#dedad0] text-gray-500'
              }`}
              title="Clic para activar/pausar el uso directo de tu PC en este chat"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${usePcBridge ? 'bg-emerald-400 animate-pulse' : 'bg-gray-400'}`} />
              <span>
                {usePcBridge
                  ? `PC activo: ${pcLink.bridge.hostname || 'Mi PC'}${allowScreenControl ? ' · Pantalla ON' : ''}`
                  : 'PC en pausa (clic para usar)'}
              </span>
            </button>
          )}
          {mcps.filter((m) => m.enabled).length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMcpMsg(null);
                setMcpModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-sky-500/40 bg-sky-500/10 text-sky-500 font-semibold cursor-pointer"
              title="Administrar servidores MCP conectados"
            >
              <Plug className="w-3 h-3" />
              <span>{mcps.filter((m) => m.enabled).length} MCP activo{mcps.filter((m) => m.enabled).length > 1 ? 's' : ''}</span>
            </button>
          )}
          {activeFolderObj && (
            <button
              type="button"
              onClick={() => openEditFolder(activeFolderObj)}
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border font-semibold cursor-pointer ${
                isDark ? 'bg-[#2a2925] border-[#3b3934] text-[#edece8]' : 'bg-white border-[#dedad0] text-gray-700'
              }`}
              title="Editar instrucciones de esta carpeta"
            >
              <span>{activeFolderObj.icon}</span>
              <span>{activeFolderObj.name}</span>
              {activeFolderObj.instructions ? <span className="text-[#d97757]">· con contexto</span> : null}
            </button>
          )}
          {activeSkillsList.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSkillMsg(null);
                setSkillsModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[#d97757]/40 bg-[#d97757]/10 text-[#d97757] font-semibold cursor-pointer"
              title="Administrar skills activos"
            >
              <Wand2 className="w-3 h-3" />
              <span>{activeSkillsList.length} skill{activeSkillsList.length > 1 ? 's' : ''} activo{activeSkillsList.length > 1 ? 's' : ''}</span>
            </button>
          )}
        </div>
      )}

      {activeEstimate && (
        <div
          className={`mt-2 px-2.5 sm:px-3 py-1.5 rounded-xl border text-[10.5px] sm:text-[11px] flex flex-wrap items-center justify-between gap-2 ${
            activeEstimate.modelId.includes('haiku') || activeEstimate.relativeMultiplier <= 1.2
              ? isDark
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : activeEstimate.relativeMultiplier >= 10
              ? isDark
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                : 'bg-rose-50 border-rose-200 text-rose-800'
              : isDark
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <span>
            {activeEstimate.modelId.includes('haiku') || activeEstimate.relativeMultiplier <= 1.2 ? (
              <>
                ⚡ <strong>Consumo bajo (1x):</strong> tus tokens rinden ~{activeEstimate.estimatedMsgsRemaining.toLocaleString('es-CO')} msgs aprox. (hasta 3.8x más rendimiento que Sonnet).
              </>
            ) : activeEstimate.relativeMultiplier >= 10 ? (
              <>
                🔥 <strong>Consumo muy alto ({activeEstimate.relativeMultiplier}x):</strong> tus tokens se consumen {activeEstimate.relativeMultiplier}x más rápido (~{activeEstimate.estimatedMsgsRemaining.toLocaleString('es-CO')} msgs aprox.).
              </>
            ) : (
              <>
                ⚠️ <strong>Consumo más rápido ({activeEstimate.relativeMultiplier}x):</strong> consume tus tokens ~{activeEstimate.relativeMultiplier}x más rápido que Haiku (~{activeEstimate.estimatedMsgsRemaining.toLocaleString('es-CO')} msgs con {activeEstimate.name.replace('Claude ', '')}
                {haikuEstimate ? ` vs ~${haikuEstimate.estimatedMsgsRemaining.toLocaleString('es-CO')} en Haiku` : ''}).
              </>
            )}
          </span>
          {!(activeEstimate.modelId.includes('haiku') || activeEstimate.relativeMultiplier <= 1.2) && haikuEstimate && haikuAllowed && (
            <button
              type="button"
              onClick={() => setSelectedModel(haikuEstimate.modelId)}
              className="px-2 py-0.5 rounded-lg bg-[#d97757] hover:bg-[#c86646] text-white font-bold text-[10px] shrink-0 transition-colors cursor-pointer"
            >
              Ahorrar con Haiku
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className={`h-[100dvh] w-full overflow-hidden flex relative ${bgMain}`}>
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[1px] md:hidden"
        />
      )}

      {/* Left Sidebar */}
      {sidebarOpen && (
        <aside className={`fixed inset-y-0 left-0 z-40 w-[85vw] max-w-[300px] shadow-2xl md:static md:z-auto md:w-72 md:shadow-none shrink-0 border-r flex flex-col justify-between ${bgSidebar}`}>
          <div className="p-3 flex flex-col min-h-0 flex-1 overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-1 mb-3 shrink-0">
              <div className="flex items-center gap-2">
                <ClaudeStarburst size={22} />
                <span className="text-base font-bold tracking-tight" style={{ fontFamily: 'Georgia, Cambria, serif' }}>
                  Claude
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className={`p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 ${bgMutedText} cursor-pointer`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleNewChat}
              className="w-full mb-3 py-2.5 px-3 rounded-xl bg-[#d97757] hover:bg-[#c86646] text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-all cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo chat</span>
            </button>

            <div className={`relative mb-3 rounded-xl border shrink-0 ${isDark ? 'bg-[#1e1d1b] border-[#2e2c28]' : 'bg-white border-[#dedad0]'}`}>
              <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${bgMutedText}`} />
              <input
                type="text"
                value={chatSearch}
                onChange={(e) => setChatSearch(e.target.value)}
                placeholder="Buscar chats..."
                className="w-full pl-8 pr-3 py-1.5 bg-transparent text-xs outline-none"
              />
            </div>

            {/* Carpetas / Proyectos */}
            <div className="mb-3 shrink-0">
              <div className="flex items-center justify-between px-1 mb-1.5">
                <button
                  type="button"
                  onClick={() => setFoldersExpanded((v) => !v)}
                  className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer hover:opacity-80 ${bgMutedText}`}
                  title={foldersExpanded ? 'Ocultar carpetas' : 'Mostrar carpetas'}
                >
                  {foldersExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                  <span>Carpetas</span>
                  {!foldersExpanded && activeFolderObj ? (
                    <span className="normal-case font-semibold text-[#d97757] truncate max-w-[110px]">
                      · {activeFolderObj.name}
                    </span>
                  ) : null}
                </button>
                <button
                  type="button"
                  onClick={openCreateFolder}
                  title="Nueva carpeta / proyecto"
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold hover:bg-black/10 dark:hover:bg-white/10 text-[#d97757] cursor-pointer"
                >
                  <FolderPlus className="w-3 h-3" />
                  <span>Nueva</span>
                </button>
              </div>
              {foldersExpanded && (
                <div className="space-y-0.5 max-h-28 overflow-y-auto pr-0.5">
                  <button
                    type="button"
                    onClick={() => setActiveFolderId('')}
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                      activeFolderId === ''
                        ? isDark ? 'bg-[#2a2925] text-white font-semibold' : 'bg-white text-gray-900 font-semibold shadow-sm'
                        : isDark ? 'hover:bg-[#24221f] text-[#cfccc4]' : 'hover:bg-[#e3e0d5] text-[#3a3832]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Folder className="w-3.5 h-3.5 text-[#d97757]" />
                      <span>Todos los chats</span>
                    </span>
                    <span className={`text-[10px] ${bgMutedText}`}>{conversations.length}</span>
                  </button>
                  {folders.map((f) => {
                    const isSel = activeFolderId === f.id;
                    const count = conversations.filter((c) => c.folder_id === f.id).length;
                    return (
                      <div
                        key={f.id}
                        onClick={() => setActiveFolderId(f.id)}
                        className={`group flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                          isSel
                            ? isDark ? 'bg-[#2a2925] text-white font-semibold' : 'bg-white text-gray-900 font-semibold shadow-sm'
                            : isDark ? 'hover:bg-[#24221f] text-[#cfccc4]' : 'hover:bg-[#e3e0d5] text-[#3a3832]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                          <span>{f.icon || '📁'}</span>
                          <span className="truncate">{f.name}</span>
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => openEditFolder(f, e)}
                            title="Editar carpeta e instrucciones"
                            className={`hidden group-hover:inline-flex p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 ${bgMutedText}`}
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteFolder(f.id, e)}
                            title="Eliminar carpeta"
                            className="hidden group-hover:inline-flex p-0.5 rounded hover:bg-rose-500/20 text-rose-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                          <span className={`text-[10px] ${bgMutedText}`}>{count}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex-1 min-h-[120px] overflow-y-auto pr-1">
              {conversations.length === 0 ? (
                <p className={`text-xs px-2 py-4 italic ${bgMutedText}`}>Tus conversaciones aparecerán aquí.</p>
              ) : (
                <>
                  {renderConvList('Fijados', groupedConversations.pinned)}
                  {renderConvList('Hoy', groupedConversations.today)}
                  {renderConvList('Anteriores', groupedConversations.older)}
                </>
              )}
            </div>
          </div>

          {/* User Quota & Account Footer */}
          <div className={`p-3 border-t space-y-2.5 shrink-0 ${isDark ? 'border-[#2e2c28]' : 'border-[#dedad0]'}`}>
            <div className={`p-2.5 rounded-xl border text-[11px] space-y-1.5 ${isDark ? 'bg-[#1e1d1b] border-[#2e2c28]' : 'bg-white border-[#dedad0]'}`}>
              <button
                type="button"
                onClick={() => setQuotaExpanded((v) => !v)}
                className="w-full text-left space-y-1.5 cursor-pointer"
                title={quotaExpanded ? 'Ocultar detalle de consumo' : 'Ver detalle de consumo y límites'}
              >
                <div className="flex items-center justify-between font-semibold gap-2">
                  <span>Saldo mensual</span>
                  <span className="inline-flex items-center gap-1 text-[#d97757] font-bold">
                    <span>${remainingBudgetCop.toLocaleString('es-CO')} COP ({remainingBudgetPct}%)</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${quotaExpanded ? '' : 'rotate-180'}`} />
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-black/15 dark:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      budgetUsedPct >= 90 ? 'bg-rose-500' : budgetUsedPct >= 70 ? 'bg-amber-500' : 'bg-[#d97757]'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(budgetUsedPct, costMonthUsd > 0 ? 3 : 0))}%` }}
                  />
                </div>
                {!quotaExpanded && (
                  <div className="flex items-center justify-between text-[10px] opacity-80 pt-0.5">
                    <span>
                      ${remainingBudgetUsd.toFixed(2)} USD · {unlimitedPace ? '⚡ Libre' : `5h: ${Math.max(0, 100 - window5hUsedPct)}%`}
                    </span>
                    <span className="text-[#d97757] font-semibold">Ver detalle ▲</span>
                  </div>
                )}
              </button>

              {quotaExpanded && (
                <div className="pt-1.5 space-y-2 max-h-[36vh] overflow-y-auto pr-0.5">
                  <div className="flex justify-between text-[10px] opacity-80">
                    <span>Disponible: ${remainingBudgetUsd.toFixed(2)} / ${monthlyBudgetUsd.toFixed(2)} USD</span>
                    <span>Hoy: {user.quota.messagesToday}/{user.quota.dailyLimit}</span>
                  </div>

                  {/* Ventanas de uso (5 horas + Semanal 7 días) o Modo Libre */}
                  {monthlyBudgetUsd >= 3 && (
                    <div className={`p-2 rounded-lg border space-y-1.5 text-[10px] ${isDark ? 'bg-[#252420] border-[#35332e]' : 'bg-[#f4f2eb] border-[#e2ded3]'}`}>
                      {unlimitedPace ? (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-bold text-amber-500">⚡ Modo Libre (sin ventanas)</span>
                            <button
                              type="button"
                              disabled={paceSaving}
                              onClick={() => updatePaceMode(false)}
                              className="px-1.5 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-500 font-bold text-[9.5px] cursor-pointer disabled:opacity-50"
                            >
                              Reactivar 5h/7d
                            </button>
                          </div>
                          <p className="text-[9.5px] opacity-80 leading-snug">
                            Puedes gastar todo tu saldo (${remainingBudgetUsd.toFixed(2)} USD) sin esperas. Si se agota antes del corte deberás recargar.
                          </p>
                        </div>
                      ) : (
                        <>
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold">⏱️ Ventana 5h</span>
                              <span className="font-mono opacity-85">
                                ${cost5hUsd.toFixed(2)} / ${window5hBudgetUsd.toFixed(2)} USD
                              </span>
                            </div>
                            <div className="w-full h-1 rounded-full bg-black/15 dark:bg-white/10 overflow-hidden mt-1">
                              <div
                                className={`h-full transition-all ${
                                  window5hUsedPct >= 95 ? 'bg-rose-500' : window5hUsedPct >= 75 ? 'bg-amber-500' : 'bg-emerald-500'
                                }`}
                                style={{ width: `${Math.min(100, Math.max(window5hUsedPct, cost5hUsd > 0 ? 4 : 0))}%` }}
                              />
                            </div>
                            {window5hRemainingUsd <= 0 && (
                              <div className="mt-1 flex items-center justify-between gap-1.5 text-[9.5px] text-amber-500 font-semibold">
                                <span>
                                  Renueva en {window5hResetInMinutes >= 60 ? `${Math.floor(window5hResetInMinutes / 60)}h ${window5hResetInMinutes % 60}m` : `${Math.max(1, window5hResetInMinutes)}m`}
                                </span>
                                {haikuEstimate && selectedModel !== haikuEstimate.modelId && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedModel(haikuEstimate.modelId)}
                                    className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-500 font-bold cursor-pointer"
                                  >
                                    Usar Haiku
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold">📅 Semanal (7d)</span>
                              <span className="font-mono opacity-85">
                                ${cost7dUsd.toFixed(2)} / ${window7dBudgetUsd.toFixed(2)} USD
                              </span>
                            </div>
                            <div className="w-full h-1 rounded-full bg-black/15 dark:bg-white/10 overflow-hidden mt-1">
                              <div
                                className={`h-full transition-all ${
                                  window7dUsedPct >= 95 ? 'bg-rose-500' : window7dUsedPct >= 75 ? 'bg-amber-500' : 'bg-sky-500'
                                }`}
                                style={{ width: `${Math.min(100, Math.max(window7dUsedPct, cost7dUsd > 0 ? 4 : 0))}%` }}
                              />
                            </div>
                            {window7dUsedPct >= 100 && window7dResetInHours > 0 && (
                              <div className="mt-0.5 text-[9.5px] text-rose-400 font-semibold">
                                Cupo semanal lleno · se libera en ~{window7dResetInHours >= 24 ? `${Math.ceil(window7dResetInHours / 24)}d` : `${window7dResetInHours}h`}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => setPaceModalOpen(true)}
                            className={`w-full mt-1 py-1 px-2 rounded-md border text-[9.5px] font-bold text-center transition-colors cursor-pointer ${
                              isDark
                                ? 'border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                                : 'border-amber-400/60 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            }`}
                          >
                            ⚡ Deslimitar consumo (quitar topes 5h/7d)
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  <div
                    className={`p-2 rounded-lg border text-[10px] leading-snug ${
                      costMonthCop === 0
                        ? isDark
                          ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : paceDeltaCop > 0
                          ? paceDeltaPct >= 25
                            ? isDark
                              ? 'bg-rose-500/10 border-rose-500/35 text-rose-300'
                              : 'bg-rose-50 border-rose-200 text-rose-800'
                            : isDark
                              ? 'bg-amber-500/10 border-amber-500/35 text-amber-300'
                              : 'bg-amber-50 border-amber-200 text-amber-800'
                          : isDark
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    {costMonthCop === 0 ? (
                      <div>
                        <span className="font-bold">✅ Ritmo ideal:</span> ~${Math.round(idealDailyCop).toLocaleString('es-CO')} COP/día · Sin consumo aún este mes.
                      </div>
                    ) : paceDeltaCop > 0 ? (
                      <>
                        <div className="font-bold">
                          ⚠️ Vas +{paceDeltaPct}% por encima del promedio (+${dailyDeltaCop.toLocaleString('es-CO')} COP/día)
                        </div>
                        <div className="opacity-90 mt-0.5">
                          Pronóstico mes: ${projectedMonthCop.toLocaleString('es-CO')} COP (+${paceDeltaCop.toLocaleString('es-CO')} sobre tu meta · ideal ${Math.round(idealDailyCop).toLocaleString('es-CO')}/día).
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="font-bold">
                          ✅ Vas {paceDeltaCop === 0 ? 'en el promedio ideal' : `${paceDeltaPct}% por debajo del promedio`} (${Math.round(actualDailyCop).toLocaleString('es-CO')}/día)
                        </div>
                        <div className="opacity-90 mt-0.5">
                          Pronóstico mes: ${projectedMonthCop.toLocaleString('es-CO')} COP (${Math.abs(paceDeltaCop).toLocaleString('es-CO')} debajo de la meta · ideal ${Math.round(idealDailyCop).toLocaleString('es-CO')}/día).
                        </div>
                      </>
                    )}
                  </div>

                  {activeEstimate && (
                    <div className={`text-[10px] px-2 py-1 rounded-lg ${isDark ? 'bg-[#2a2925] text-[#d8d5cc]' : 'bg-[#f5f4ef] text-[#4a473f]'}`}>
                      Con <strong>{activeEstimate.name}</strong>: ~{activeEstimate.estimatedMsgsRemaining.toLocaleString('es-CO')} msgs aprox.
                    </div>
                  )}

                  {modelEstimates.length > 0 && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowModelComparison((v) => !v)}
                        className={`w-full flex items-center justify-between text-[10px] font-semibold pt-1 cursor-pointer ${
                          isDark ? 'text-[#d97757] hover:text-[#e68d70]' : 'text-[#c05d3d] hover:text-[#a84d30]'
                        }`}
                      >
                        <span>📊 Comparar consumo por modelo</span>
                        <span>{showModelComparison ? '▲' : '▼'}</span>
                      </button>

                      {showModelComparison && (
                        <div className={`mt-2 pt-2 border-t space-y-1.5 ${isDark ? 'border-[#2e2c28]' : 'border-[#e6e2d8]'}`}>
                          {modelEstimates.map((est) => {
                            const isSelected = est.modelId === selectedModel;
                            const maxFull = Math.max(...modelEstimates.map((x) => x.estimatedMsgsFullPlan), 1);
                            const barPct = Math.max(6, Math.round((est.estimatedMsgsFullPlan / maxFull) * 100));
                            return (
                              <button
                                key={est.modelId}
                                type="button"
                                onClick={() => setSelectedModel(est.modelId)}
                                className={`w-full text-left p-1.5 rounded-lg border transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'border-[#d97757]/60 bg-[#d97757]/10'
                                    : isDark ? 'border-transparent hover:bg-[#2a2925]' : 'border-transparent hover:bg-[#f5f4ef]'
                                }`}
                              >
                                <div className="flex items-center justify-between text-[10px]">
                                  <span className="font-semibold truncate pr-1">
                                    {est.name.replace('Claude ', '')}
                                    {est.relativeMultiplier > 1 ? ` · ${est.relativeMultiplier}x` : ' · Base'}
                                  </span>
                                  <span className="font-bold shrink-0">
                                    ~{est.estimatedMsgsRemaining.toLocaleString('es-CO')} msgs
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 mt-1">
                                  <div className="flex-1 h-1 rounded-full bg-black/15 dark:bg-white/10 overflow-hidden">
                                    <div className="h-full bg-[#d97757]" style={{ width: `${barPct}%` }} />
                                  </div>
                                  <span className="text-[9px] opacity-70 shrink-0">
                                    ~${est.avgCostPerMsgCop.toLocaleString('es-CO')} COP/msg
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                          <p className="text-[9px] opacity-65 leading-tight pt-0.5">
                            Estimado con turnos promedio (~2k entrada / 600 salida; máx. ${monthlyBudgetCop.toLocaleString('es-CO')} COP/mes). El caché reduce el costo en chats largos.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setQuotaExpanded(false)}
                    className={`w-full pt-1 text-[10px] font-semibold text-center cursor-pointer ${bgMutedText} hover:text-[#d97757]`}
                  >
                    Ocultar detalle ▼
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{user.displayName}</div>
                <div className={`text-[10px] truncate ${bgMutedText}`}>{user.planName}</div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsDark(!isDark)}
                  title="Tema claro / oscuro"
                  className={`p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 ${bgMutedText} cursor-pointer`}
                >
                  {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setPassModalOpen(true)}
                  title="Cambiar contraseña"
                  className={`p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 ${bgMutedText} cursor-pointer`}
                >
                  <Key className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Cerrar sesión"
                  className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Center Chat Area */}
      <main className="flex-1 flex flex-col min-w-0 relative">
        {/* Top bar */}
        <header className={`h-12 sm:h-13 shrink-0 px-3 sm:px-4 py-2 border-b flex items-center justify-between gap-2 ${isDark ? 'border-[#2e2c28]' : 'border-[#dedad0]'}`}>
          <div className="flex items-center gap-2 min-w-0">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
                title="Abrir menú y saldo"
              >
                <Menu className="w-4 h-4" />
              </button>
            )}
            <ClaudeStarburst size={20} />
            <span className="text-xs sm:text-sm font-bold truncate" style={{ fontFamily: 'Georgia, Cambria, serif' }}>
              {conversations.find((c) => c.id === activeConvId)?.title || 'Claude Workspace · Sheerit'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold transition-all ${
                liveActivityStatus.working
                  ? liveActivityStatus.tone === 'tool'
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-400'
                    : liveActivityStatus.tone === 'writing'
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                      : 'border-amber-500/50 bg-amber-500/15 text-amber-400'
                  : isDark
                    ? 'border-[#3b3934] bg-[#24231f] text-[#9b9992]'
                    : 'border-[#e2dfd6] bg-[#f7f5ef] text-gray-500'
              }`}
              title={
                liveActivityStatus.working
                  ? `Claude está trabajando (${liveActivityStatus.label})`
                  : 'Claude está quieto esperando tu próximo mensaje'
              }
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  liveActivityStatus.working
                    ? liveActivityStatus.tone === 'tool'
                      ? 'bg-sky-400 animate-ping'
                      : liveActivityStatus.tone === 'writing'
                        ? 'bg-emerald-400 animate-pulse'
                        : 'bg-amber-400 animate-pulse'
                    : 'bg-emerald-500/70'
                }`}
              />
              <span className="max-w-[140px] truncate">{liveActivityStatus.label}</span>
              {liveActivityStatus.working && (
                <span className="font-mono text-[10px] opacity-80">
                  {Math.floor(streamElapsedSec / 60)}:{String(streamElapsedSec % 60).padStart(2, '0')}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setBrowserModalOpen(true);
                loadBrowserLink();
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer transition-colors ${
                browserLink?.browser?.online
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-500'
                  : isDark
                    ? 'bg-[#2a2925] border-[#3b3934] text-[#edece8] hover:border-indigo-400/60'
                    : 'bg-white border-[#dedad0] text-gray-800 hover:border-indigo-500'
              }`}
              title="Extensión Chrome: control DOM rápido del navegador (sin capturas lentas)"
            >
              {browserLink?.browser?.online ? (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              ) : (
                <Globe className="w-3.5 h-3.5" />
              )}
              <span>
                {browserLink?.browser?.online
                  ? `Chrome (${browserLink.browser.tabsCount || 0})`
                  : 'Chrome'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPcMsg(null);
                if (pcLink?.bridge?.cwd) setPcCwdInput(pcLink.bridge.cwd);
                setPcModalOpen(true);
                loadPcLink();
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer transition-colors ${
                pcLink?.bridge?.online
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-500'
                  : isDark
                    ? 'bg-[#2a2925] border-[#3b3934] text-[#edece8] hover:border-[#d97757]/50'
                    : 'bg-white border-[#dedad0] text-gray-800 hover:border-[#d97757]'
              }`}
              title="Conectar tu PC una sola vez o usar Claude Code CLI"
            >
              {pcLink?.bridge?.online ? (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              ) : (
                <Laptop className="w-3.5 h-3.5" />
              )}
              <span>{pcLink?.bridge?.online ? 'Mi PC' : 'Conectar PC'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMcpMsg(null);
                setMcpModalOpen(true);
                loadMcps();
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer transition-colors ${
                mcps.some((m) => m.enabled)
                  ? 'border-sky-500/50 bg-sky-500/15 text-sky-500'
                  : isDark
                    ? 'bg-[#2a2925] border-[#3b3934] text-[#edece8] hover:border-sky-500/50'
                    : 'bg-white border-[#dedad0] text-gray-800 hover:border-sky-500'
              }`}
              title="Conectar servidores MCP remotos (Model Context Protocol)"
            >
              <Plug className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">MCP</span>
              {mcps.filter((m) => m.enabled).length > 0 && (
                <span className="px-1.5 rounded-full bg-sky-500 text-white text-[9px]">
                  {mcps.filter((m) => m.enabled).length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setMemoryNotice(null);
                loadMemory(token);
                setMemoryModalOpen(true);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer transition-colors ${
                memories.length > 0 || customInstructionsInput.trim().length > 0
                  ? 'border-purple-500/50 bg-purple-500/15 text-purple-300'
                  : isDark ? 'bg-[#2a2925] border-[#3b3934] text-[#edece8] hover:border-purple-500/50' : 'bg-white border-[#dedad0] text-gray-800 hover:border-purple-500'
              }`}
              title="Instrucciones permanentes y Memoria de Claude entre todos tus chats"
            >
              <Brain className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Memoria</span>
              {(memories.length > 0 || customInstructionsInput.trim().length > 0) && (
                <span className="px-1.5 rounded-full bg-purple-500 text-white text-[9px]">
                  {memories.length + (customInstructionsInput.trim() ? 1 : 0)}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setSkillMsg(null);
                setSkillsModalOpen(true);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer transition-colors ${
                activeSkillsList.length > 0
                  ? 'border-[#d97757]/60 bg-[#d97757]/15 text-[#d97757]'
                  : isDark ? 'bg-[#2a2925] border-[#3b3934] text-[#edece8] hover:border-[#d97757]/50' : 'bg-white border-[#dedad0] text-gray-800 hover:border-[#d97757]'
              }`}
              title="Importar y gestionar Skills de internet o manuales"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Skills</span>
              {activeSkillsList.length > 0 && (
                <span className="px-1.5 rounded-full bg-[#d97757] text-white text-[9px]">
                  {activeSkillsList.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className={`md:hidden px-2 py-1 rounded-full border text-[10px] font-bold cursor-pointer ${
                isDark ? 'bg-[#2a2925] border-[#3b3934] text-[#d97757]' : 'bg-white border-[#dedad0] text-[#c05d3d]'
              }`}
              title="Ver saldo y comparativa de modelos"
            >
              ${remainingBudgetCop.toLocaleString('es-CO')} · {remainingBudgetPct}%
            </button>

            {!apiConfigured && (
              <span className="px-2 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-400 text-[10px] sm:text-[11px] font-bold">
                API pendiente
              </span>
            )}
          </div>
        </header>

        {messages.length === 0 ? (
          <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center px-3 sm:px-4 py-6 sm:py-10">
            <div className="w-full max-w-3xl space-y-5 sm:space-y-6">
              <div className="flex flex-col items-center text-center space-y-2.5 sm:space-y-3">
                <ClaudeStarburst size={36} />
                <h1
                  className="text-2xl sm:text-4xl font-normal tracking-tight px-2"
                  style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
                >
                  {getGreetingByHour(user.displayName)}
                </h1>
              </div>

              {renderComposer(true)}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {STARTER_PROMPTS.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => sendMessageNow(item.prompt, [])}
                    className={`text-left p-3 sm:p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isDark
                        ? 'bg-[#252420] border-[#35332e] hover:border-[#d97757]/60'
                        : 'bg-white border-[#dedad0] hover:border-[#d97757]'
                    }`}
                  >
                    <div className="text-xs font-bold mb-1">{item.title}</div>
                    <div className={`text-[11px] line-clamp-2 ${bgMutedText}`}>{item.prompt}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 sm:space-y-6"
            >
              <div className="max-w-3xl mx-auto space-y-5 sm:space-y-6">
                {messages.map((msg, idx) => {
                  const isUser = msg.role === 'user';
                  const hasThinking = Boolean(msg.thinking && msg.thinking.trim());
                  const isThinkingOpen = expandedThinking[idx] ?? false;

                  if (isUser) {
                    return (
                      <div key={idx} className="flex justify-end">
                        <div
                          className={`max-w-[90%] sm:max-w-[85%] rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-[14px] sm:text-[15px] leading-relaxed shadow-sm break-words ${
                            isDark ? 'bg-[#2f2e29] text-[#f5f4ef]' : 'bg-[#e7e4d8] text-[#1f1e1b]'
                          }`}
                        >
                          {msg.attachments && msg.attachments.length > 0 && (
                            <div className="flex flex-wrap gap-2 mb-2">
                              {msg.attachments.map((att, aIdx) => (
                                <div key={aIdx} className="rounded-lg overflow-hidden border border-black/15 dark:border-white/15">
                                  {att.dataUrl && att.type?.startsWith('image/') ? (
                                    <img src={att.dataUrl} alt={att.name} className="max-h-40 object-contain" />
                                  ) : (
                                    <div className="px-2.5 py-1 text-xs flex items-center gap-1.5">
                                      <FileText className="w-3.5 h-3.5 text-[#d97757]" />
                                      <span>{att.name}</span>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={idx} className="flex items-start gap-2.5 sm:gap-3.5">
                      <div className="pt-1 shrink-0">
                        <ClaudeStarburst size={22} />
                      </div>
                      <div className="flex-1 min-w-0 space-y-2">
                        {hasThinking && (
                          <div
                            className={`rounded-xl border overflow-hidden ${
                              isDark ? 'bg-[#24231f] border-[#35332e]' : 'bg-[#efede5] border-[#dedad0]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setExpandedThinking((p) => ({ ...p, [idx]: !isThinkingOpen }))}
                              className={`w-full px-3 py-2 text-xs font-semibold flex items-center justify-between cursor-pointer ${bgMutedText}`}
                            >
                              <span>Proceso de pensamiento</span>
                              {isThinkingOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                            </button>
                            {isThinkingOpen && (
                              <div className={`px-3 pb-3 text-xs whitespace-pre-wrap font-mono leading-relaxed ${bgMutedText}`}>
                                {msg.thinking}
                              </div>
                            )}
                          </div>
                        )}

                        {msg.tasks && msg.tasks.length > 0 && (
                          <div
                            className={`rounded-xl border text-xs px-3 py-2 ${
                              isDark ? 'bg-[#24231f] border-[#35332e]' : 'bg-[#efede5] border-[#dedad0]'
                            }`}
                          >
                            <div className={`flex items-center justify-between gap-2 mb-1.5 font-semibold ${bgMutedText}`}>
                              <span className="flex items-center gap-1.5">
                                <ListChecks className="w-3.5 h-3.5" /> Tareas
                              </span>
                              <span>
                                {msg.tasks.filter((t) => t.status === 'completed').length}/{msg.tasks.length}
                              </span>
                            </div>
                            <ul className="space-y-1">
                              {msg.tasks.map((t, ti) => (
                                <li key={`${ti}-${t.title}`} className="flex items-start gap-2">
                                  {t.status === 'completed' ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                                  ) : t.status === 'in_progress' ? (
                                    <Loader2 className="w-3.5 h-3.5 text-[#d97757] animate-spin shrink-0 mt-0.5" />
                                  ) : (
                                    <Circle className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${bgMutedText}`} />
                                  )}
                                  <span className={t.status === 'completed' ? `line-through ${bgMutedText}` : ''}>{t.title}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {msg.toolEvents && msg.toolEvents.some((te) => te.name !== 'update_task_list') && (
                          <div className="space-y-1.5">
                            {msg.toolEvents.filter((te) => te.name !== 'update_task_list').map((te) => {
                              const isExp = Boolean(expandedTools[te.toolId]);
                              const argHint =
                                te.input?.filePath || te.input?.dirPath || te.input?.command || '';
                              return (
                                <div
                                  key={te.toolId}
                                  className={`rounded-xl border text-xs overflow-hidden ${
                                    isDark ? 'bg-[#24231f] border-[#35332e]' : 'bg-[#efede5] border-[#dedad0]'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedTools((p) => ({ ...p, [te.toolId]: !isExp }))
                                    }
                                    className="w-full px-3 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      {te.status === 'running' ? (
                                        <Loader2 className="w-3.5 h-3.5 text-[#d97757] animate-spin shrink-0" />
                                      ) : te.status === 'ok' ? (
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                      ) : (
                                        <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                      )}
                                      <span className="font-mono font-bold text-[11px] shrink-0">
                                        {te.name}
                                      </span>
                                      {argHint && (
                                        <span className={`truncate font-mono text-[10.5px] ${bgMutedText}`}>
                                          {String(argHint)}
                                        </span>
                                      )}
                                    </div>
                                    {te.preview && (
                                      isExp ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                                    )}
                                  </button>
                                  {isExp && (te.preview || te.imageDataUrl) && (
                                    <div className={`px-3 pb-2.5 pt-1.5 space-y-2 border-t ${isDark ? 'border-[#35332e]' : 'border-[#dedad0]'}`}>
                                      {te.imageDataUrl && (
                                        <img
                                          src={te.imageDataUrl}
                                          alt="Captura de pantalla del PC"
                                          className="max-h-60 rounded-lg border border-black/15 dark:border-white/15 object-contain"
                                        />
                                      )}
                                      {te.preview && (
                                        <pre className={`text-[10.5px] font-mono whitespace-pre-wrap break-words ${isDark ? 'text-[#cfccc4]' : 'text-gray-700'}`}>
                                          {te.preview}
                                        </pre>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {msg.content ? (
                          <RichMarkdown
                            content={msg.content}
                            isDark={isDark}
                            onOpenArtifact={(art) => {
                              setArtifact(art);
                              setArtifactTab(
                                art.language === 'html' || art.language === 'htm' || art.language === 'svg'
                                  ? 'preview'
                                  : 'code'
                              );
                            }}
                          />
                        ) : isStreaming && idx === messages.length - 1 ? (
                          <div className={`text-xs italic ${bgMutedText}`}>Escribiendo respuesta...</div>
                        ) : (
                          <div className={`text-xs italic ${bgMutedText}`}>
                            Sin respuesta de texto en este turno. Escribe &quot;continúa&quot; para reintentar.
                          </div>
                        )}

                        {msg.content && !isStreaming && (
                          <div className="pt-1 flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(msg.content).catch(() => {});
                                setCopiedMsgIdx(idx);
                                setTimeout(() => setCopiedMsgIdx(null), 1800);
                              }}
                              className={`inline-flex items-center gap-1 text-[11px] hover:underline cursor-pointer ${bgMutedText}`}
                            >
                              {copiedMsgIdx === idx ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                              <span>{copiedMsgIdx === idx ? 'Copiado' : 'Copiar respuesta'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSpeakMessage(idx, msg.content)}
                              className={`inline-flex items-center gap-1 text-[11px] hover:underline cursor-pointer ${
                                speakingMsgIdx === idx ? 'text-[#d97757] font-semibold' : bgMutedText
                              }`}
                              title={speakingMsgIdx === idx ? 'Detener lectura' : 'Escuchar respuesta en voz alta'}
                            >
                              {speakingMsgIdx === idx ? (
                                <>
                                  <VolumeX className="w-3 h-3 text-[#d97757]" />
                                  <span>Detener</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3 h-3" />
                                  <span>Escuchar</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {showScrollBtn && (
              <button
                type="button"
                onClick={() => scrollToBottom(true)}
                className={`absolute bottom-32 sm:bottom-36 right-4 sm:right-8 p-2.5 rounded-full border shadow-lg cursor-pointer ${bgCard}`}
                title="Ir al final"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
            )}

            <div className="px-3 sm:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1.5 sm:pt-2 shrink-0">
              {renderComposer(false)}
            </div>
          </>
        )}
      </main>

      {/* Right Artifacts Drawer */}
      {artifact && (
        <aside className={`fixed inset-0 z-40 md:static md:z-auto w-full md:w-[44%] lg:w-[42%] shrink-0 md:border-l flex flex-col ${bgSidebar}`}>
          <div className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${isDark ? 'border-[#2e2c28]' : 'border-[#dedad0]'}`}>
            <div className="flex items-center gap-2 min-w-0">
              <Code2 className="w-4 h-4 text-[#d97757] shrink-0" />
              <span className="text-xs font-bold truncate">{artifact.title}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {(artifact.language === 'html' || artifact.language === 'htm' || artifact.language === 'svg') && (
                <div className={`inline-flex rounded-lg p-0.5 border text-[11px] font-semibold ${isDark ? 'border-[#35332e] bg-[#1e1d1b]' : 'border-[#dedad0] bg-white'}`}>
                  <button
                    type="button"
                    onClick={() => setArtifactTab('preview')}
                    className={`px-2 py-0.5 rounded-md cursor-pointer ${artifactTab === 'preview' ? 'bg-[#d97757] text-white' : ''}`}
                  >
                    Vista previa
                  </button>
                  <button
                    type="button"
                    onClick={() => setArtifactTab('code')}
                    className={`px-2 py-0.5 rounded-md cursor-pointer ${artifactTab === 'code' ? 'bg-[#d97757] text-white' : ''}`}
                  >
                    Código
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(artifact.code).catch(() => {})}
                className={`p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 ${bgMutedText} cursor-pointer`}
                title="Copiar código"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setArtifact(null)}
                className={`p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 ${bgMutedText} cursor-pointer`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-3">
            {artifactTab === 'preview' && (artifact.language === 'html' || artifact.language === 'htm' || artifact.language === 'svg') ? (
              <iframe
                title={artifact.title}
                sandbox="allow-scripts"
                srcDoc={
                  artifact.language === 'svg'
                    ? `<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#ffffff;">${artifact.code}</body></html>`
                    : artifact.code
                }
                className="w-full h-full rounded-xl border bg-white"
              />
            ) : (
              <pre className={`p-4 rounded-xl text-xs font-mono leading-relaxed overflow-auto ${isDark ? 'bg-[#141311] text-[#edece8]' : 'bg-white text-gray-900 border'}`}>
                <code>{artifact.code}</code>
              </pre>
            )}
          </div>
        </aside>
      )}

      {/* Unlimited Pace Warning Modal */}
      {paceModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-md rounded-2xl border p-5 sm:p-6 shadow-2xl space-y-4 ${bgCard}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-amber-500">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <h3 className="font-bold text-sm">Deslimitar consumo (Modo Libre)</h3>
              </div>
              <button type="button" onClick={() => setPaceModalOpen(false)} className="cursor-pointer p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={`p-3.5 rounded-xl border text-xs leading-relaxed space-y-2 ${
              isDark ? 'bg-amber-500/10 border-amber-500/35 text-amber-100' : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}>
              <p className="font-bold">
                ⚠️ Advertencia antes de quitar las ventanas de 5 horas y semanal:
              </p>
              <p>
                Podrás usar todo tu saldo mensual disponible (<strong>${remainingBudgetUsd.toFixed(2)} USD / ~${remainingBudgetCop.toLocaleString('es-CO')} COP</strong>) al ritmo que quieras, sin pausas de 5 horas ni tope semanal.
              </p>
              <p>
                <strong>Si consumes todo tu saldo antes de tu fecha de vencimiento</strong> (por ejemplo usando <em>Pensar Profundo</em>, <em>Control de Pantalla</em> o <em>Claude Code CLI</em>), <strong>el acceso se pausará al llegar a $0 y tendrás que comprar saldo adicional o un nuevo plan</strong> para continuar.
              </p>
            </div>

            <p className={`text-[11px] ${bgMutedText}`}>
              Puedes volver a activar las ventanas de protección (5h y 7d) en cualquier momento desde tu barra lateral.
            </p>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPaceModalOpen(false)}
                className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  isDark ? 'border-[#3b3934] hover:bg-[#35332e]' : 'border-[#dedad0] hover:bg-[#f0eee6]'
                }`}
              >
                Mantener ventanas
              </button>
              <button
                type="button"
                disabled={paceSaving}
                onClick={() => updatePaceMode(true)}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-black cursor-pointer disabled:opacity-50"
              >
                {paceSaving ? 'Activando...' : 'Sí, deslimitar mi saldo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change password modal */}
      {passModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-2xl border p-6 shadow-2xl space-y-4 ${bgCard}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">Cambiar mi contraseña</h3>
              <button type="button" onClick={() => setPassModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {passMsg && (
              <div className={`p-2.5 rounded-xl text-xs font-semibold ${passMsg.type === 'ok' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
                {passMsg.text}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-3">
              <input
                type="password"
                required
                value={currentPassInput}
                onChange={(e) => setCurrentPassInput(e.target.value)}
                placeholder="Contraseña actual"
                className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                  isDark ? 'bg-[#1e1d1b] border-[#3b3934]' : 'bg-[#faf9f5] border-[#dedad0]'
                }`}
              />
              <input
                type="password"
                required
                minLength={6}
                value={newPassInput}
                onChange={(e) => setNewPassInput(e.target.value)}
                placeholder="Nueva contraseña (mín. 6 caracteres)"
                className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                  isDark ? 'bg-[#1e1d1b] border-[#3b3934]' : 'bg-[#faf9f5] border-[#dedad0]'
                }`}
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#d97757] hover:bg-[#c86646] text-white font-bold text-xs cursor-pointer"
              >
                Actualizar contraseña
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Folder (Project) Modal */}
      {folderModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveFolder}
            className={`w-full max-w-md rounded-2xl border p-5 sm:p-6 shadow-2xl space-y-4 ${bgCard}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">
                {editingFolder ? 'Editar carpeta / proyecto' : 'Nueva carpeta / proyecto'}
              </h3>
              <button type="button" onClick={() => setFolderModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className={`block text-[11px] font-semibold mb-1.5 ${bgMutedText}`}>Ícono</label>
              <div className="flex flex-wrap gap-1.5">
                {['📁', '💻', '📈', '✍️', '🎓', '🧠', '🚀', '⚖️'].map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setFolderIconInput(ic)}
                    className={`px-2.5 py-1.5 rounded-lg border text-sm cursor-pointer ${
                      folderIconInput === ic
                        ? 'border-[#d97757] bg-[#d97757]/15'
                        : isDark ? 'border-[#3b3934]' : 'border-[#dedad0]'
                    }`}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className={`block text-[11px] font-semibold mb-1 ${bgMutedText}`}>Nombre de la carpeta</label>
              <input
                type="text"
                required
                value={folderNameInput}
                onChange={(e) => setFolderNameInput(e.target.value)}
                placeholder="Ej. Código React / Marketing / Tesis"
                className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                  isDark ? 'bg-[#1e1d1b] border-[#3b3934]' : 'bg-[#faf9f5] border-[#dedad0]'
                }`}
              />
            </div>

            <div>
              <label className={`block text-[11px] font-semibold mb-1 ${bgMutedText}`}>
                Instrucciones fijas de esta carpeta (se cachean automáticamente)
              </label>
              <textarea
                rows={4}
                value={folderInstrInput}
                onChange={(e) => setFolderInstrInput(e.target.value)}
                placeholder="Ej. Eres mi arquitecto senior en TypeScript/React. Responde directo al código y sigue nuestras reglas de estilo..."
                className={`w-full px-3 py-2 rounded-xl border text-xs outline-none resize-none ${
                  isDark ? 'bg-[#1e1d1b] border-[#3b3934]' : 'bg-[#faf9f5] border-[#dedad0]'
                }`}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFolderModalOpen(false)}
                className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${isDark ? 'bg-[#35332e]' : 'bg-[#eceae1]'}`}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={folderSaving}
                className="px-4 py-2 rounded-xl bg-[#d97757] hover:bg-[#c86646] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {folderSaving ? 'Guardando...' : 'Guardar carpeta'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Skills Modal (Import URL & Manual + List) */}
      {skillsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className={`w-full max-w-2xl max-h-[90dvh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${bgCard}`}>
            <div className={`px-5 py-3.5 border-b flex items-center justify-between ${isDark ? 'border-[#3b3934]' : 'border-[#dedad0]'}`}>
              <div className="flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-[#d97757]" />
                <h3 className="font-bold text-sm">Skills de Claude (Internet & Personalizados)</h3>
              </div>
              <button type="button" onClick={() => setSkillsModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              {skillMsg && (
                <div className={`p-2.5 rounded-xl text-xs font-semibold ${skillMsg.type === 'ok' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
                  {skillMsg.text}
                </div>
              )}

              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSkillTab('import')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                    skillTab === 'import'
                      ? 'bg-[#d97757] text-white'
                      : isDark ? 'bg-[#1e1d1b] text-[#cfccc4]' : 'bg-[#eceae1] text-gray-700'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Importar desde URL (GitHub / Web)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSkillTab('manual')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                    skillTab === 'manual'
                      ? 'bg-[#d97757] text-white'
                      : isDark ? 'bg-[#1e1d1b] text-[#cfccc4]' : 'bg-[#eceae1] text-gray-700'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Crear manual</span>
                </button>
              </div>

              {skillTab === 'import' ? (
                <form onSubmit={handleImportSkillUrl} className={`p-3.5 rounded-xl border space-y-3 ${isDark ? 'bg-[#1e1d1b] border-[#35332e]' : 'bg-[#faf9f5] border-[#dedad0]'}`}>
                  <div>
                    <label className={`block text-[11px] font-semibold mb-1 ${bgMutedText}`}>
                      URL del Skill (`https://github.com/.../SKILL.md` o enlace raw `.md`)
                    </label>
                    <input
                      type="url"
                      required
                      value={skillUrlInput}
                      onChange={(e) => setSkillUrlInput(e.target.value)}
                      placeholder="https://github.com/anthropics/skills/blob/main/..."
                      className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                        isDark ? 'bg-[#2a2925] border-[#3b3934]' : 'bg-white border-[#dedad0]'
                      }`}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className={`block text-[11px] font-semibold mb-1 ${bgMutedText}`}>Nombre opcional</label>
                      <input
                        type="text"
                        value={skillNameInput}
                        onChange={(e) => setSkillNameInput(e.target.value)}
                        placeholder="Automático del archivo"
                        className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                          isDark ? 'bg-[#2a2925] border-[#3b3934]' : 'bg-white border-[#dedad0]'
                        }`}
                      />
                    </div>
                    <div>
                      <label className={`block text-[11px] font-semibold mb-1 ${bgMutedText}`}>Aplicar en</label>
                      <select
                        value={skillScopeFolderId}
                        onChange={(e) => setSkillScopeFolderId(e.target.value)}
                        className={`w-full px-3 py-2 rounded-xl border text-xs outline-none cursor-pointer ${
                          isDark ? 'bg-[#2a2925] border-[#3b3934]' : 'bg-white border-[#dedad0]'
                        }`}
                      >
                        <option value="">Global (todos los chats)</option>
                        {folders.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.icon} Solo carpeta: {f.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={skillSaving}
                    className="px-4 py-2 rounded-xl bg-[#d97757] hover:bg-[#c86646] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {skillSaving ? 'Descargando e importando...' : 'Importar y activar Skill'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleCreateManualSkill} className={`p-3.5 rounded-xl border space-y-3 ${isDark ? 'bg-[#1e1d1b] border-[#35332e]' : 'bg-[#faf9f5] border-[#dedad0]'}`}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className={`block text-[11px] font-semibold mb-1 ${bgMutedText}`}>Nombre del Skill</label>
                      <input
                        type="text"
                        required
                        value={skillNameInput}
                        onChange={(e) => setSkillNameInput(e.target.value)}
                        placeholder="Ej. Auditor SQL / Redactor SEO"
                        className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                          isDark ? 'bg-[#2a2925] border-[#3b3934]' : 'bg-white border-[#dedad0]'
                        }`}
                      />
                    </div>
                    <div>
                      <label className={`block text-[11px] font-semibold mb-1 ${bgMutedText}`}>Aplicar en</label>
                      <select
                        value={skillScopeFolderId}
                        onChange={(e) => setSkillScopeFolderId(e.target.value)}
                        className={`w-full px-3 py-2 rounded-xl border text-xs outline-none cursor-pointer ${
                          isDark ? 'bg-[#2a2925] border-[#3b3934]' : 'bg-white border-[#dedad0]'
                        }`}
                      >
                        <option value="">Global (todos los chats)</option>
                        {folders.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.icon} Solo carpeta: {f.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className={`block text-[11px] font-semibold mb-1 ${bgMutedText}`}>Descripción corta (opcional)</label>
                    <input
                      type="text"
                      value={skillDescInput}
                      onChange={(e) => setSkillDescInput(e.target.value)}
                      placeholder="Cuándo o cómo debe usarse este skill"
                      className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                        isDark ? 'bg-[#2a2925] border-[#3b3934]' : 'bg-white border-[#dedad0]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[11px] font-semibold mb-1 ${bgMutedText}`}>Contenido / Instrucciones (Markdown)</label>
                    <textarea
                      required
                      rows={4}
                      value={skillContentInput}
                      onChange={(e) => setSkillContentInput(e.target.value)}
                      placeholder="Pega aquí el contenido del SKILL.md o tus instrucciones..."
                      className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none resize-none ${
                        isDark ? 'bg-[#2a2925] border-[#3b3934]' : 'bg-white border-[#dedad0]'
                      }`}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={skillSaving}
                    className="px-4 py-2 rounded-xl bg-[#d97757] hover:bg-[#c86646] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {skillSaving ? 'Guardando...' : 'Guardar y activar Skill'}
                  </button>
                </form>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold">Tus Skills ({skills.length})</span>
                  <span className={`text-[10px] ${bgMutedText}`}>Se inyectan con Prompt Caching (90% ahorro)</span>
                </div>
                {skills.length === 0 ? (
                  <p className={`text-xs italic py-3 ${bgMutedText}`}>Aún no tienes skills guardados. Importa uno desde GitHub o crea uno arriba.</p>
                ) : (
                  <div className="space-y-2">
                    {skills.map((s) => {
                      const folderMatch = folders.find((f) => f.id === s.folder_id);
                      const isOn = Boolean(s.enabled);
                      return (
                        <div
                          key={s.id}
                          className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${
                            isDark ? 'bg-[#1e1d1b] border-[#35332e]' : 'bg-[#faf9f5] border-[#dedad0]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold">{s.name}</span>
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold ${isDark ? 'bg-[#2a2925] text-[#cfccc4]' : 'bg-[#eceae1] text-gray-700'}`}>
                                {folderMatch ? `${folderMatch.icon} ${folderMatch.name}` : 'Global'}
                              </span>
                            </div>
                            {s.description && <p className={`text-[11px] mt-0.5 line-clamp-2 ${bgMutedText}`}>{s.description}</p>}
                            {s.source_url && (
                              <a
                                href={s.source_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-block text-[10px] text-[#d97757] hover:underline truncate max-w-full mt-0.5"
                              >
                                {s.source_url}
                              </a>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleSkill(s)}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                                isOn ? 'bg-emerald-500/20 text-emerald-400' : 'bg-gray-500/20 text-gray-400'
                              }`}
                            >
                              {isOn ? 'Activo' : 'Inactivo'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSkill(s.id)}
                              className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                              title="Eliminar skill"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Memoria Persistente & Instrucciones Permanentes Modal */}
      {memoryModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={() => setMemoryModalOpen(false)}
        >
          <div
            className={`w-full max-w-2xl max-h-[90dvh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${bgCard}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`px-5 py-3.5 border-b flex items-center justify-between ${isDark ? 'border-[#3b3934]' : 'border-[#dedad0]'}`}>
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4 text-purple-400" />
                <h3 className="font-bold text-sm">Memoria e Instrucciones Permanentes</h3>
              </div>
              <button type="button" onClick={() => setMemoryModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              <div className={`p-3 rounded-xl border text-[11px] leading-relaxed ${isDark ? 'bg-[#1e1d1b] border-[#3b3934] text-[#cfccc4]' : 'bg-[#f8f7f3] border-[#dedad0] text-gray-700'}`}>
                A diferencia de los chats individuales, todo lo que guardes aquí se aplica automáticamente en <b>todos tus chats nuevos y actuales</b> (y Claude también guarda recuerdos solo cuando le dices <i>&quot;recuerda que...&quot;</i>).
              </div>

              {memoryNotice && (
                <div className={`p-2.5 rounded-xl text-xs font-semibold ${memoryNotice.type === 'ok' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
                  {memoryNotice.text}
                </div>
              )}

              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setMemoryTab('instructions')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                    memoryTab === 'instructions'
                      ? 'bg-[#d97757] text-white'
                      : isDark ? 'bg-[#1e1d1b] text-[#cfccc4]' : 'bg-[#eceae1] text-gray-700'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Instrucciones Globales</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMemoryTab('memories')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                    memoryTab === 'memories'
                      ? 'bg-[#d97757] text-white'
                      : isDark ? 'bg-[#1e1d1b] text-[#cfccc4]' : 'bg-[#eceae1] text-gray-700'
                  }`}
                >
                  <Brain className="w-3.5 h-3.5" />
                  <span>Memorias Guardadas ({memories.length})</span>
                </button>
              </div>

              {memoryTab === 'instructions' ? (
                <form onSubmit={handleSaveCustomInstructions} className="space-y-3">
                  <div>
                    <label className={`block text-[11px] font-semibold mb-1.5 ${bgMutedText}`}>
                      ¿Qué debe saber Claude sobre ti, tu negocio, tu estilo o reglas fijas en TODOS los chats?
                    </label>
                    <textarea
                      rows={6}
                      value={customInstructionsInput}
                      onChange={(e) => setCustomInstructionsInput(e.target.value)}
                      placeholder="Ej: Soy director de marketing en Colombia. Respóndeme siempre en español claro y directo, con tablas cuando compare datos, y aplica el tono cercano de nuestra marca."
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none resize-y ${
                        isDark ? 'bg-[#2a2925] border-[#3b3934] text-[#edece8]' : 'bg-white border-[#dedad0] text-gray-900'
                      }`}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[10px] ${bgMutedText}`}>
                      Inyectado con Prompt Caching (ahorro de saldo del 90%)
                    </span>
                    <button
                      type="submit"
                      disabled={memorySaving}
                      className="px-4 py-2 rounded-xl bg-[#d97757] hover:bg-[#c86646] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {memorySaving ? 'Guardando...' : 'Guardar Instrucciones Globales'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <form onSubmit={handleAddMemory} className="space-y-2.5">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        value={newMemoryCategory}
                        onChange={(e) => setNewMemoryCategory(e.target.value)}
                        className={`px-3 py-2 rounded-xl border text-xs outline-none ${
                          isDark ? 'bg-[#2a2925] border-[#3b3934]' : 'bg-white border-[#dedad0]'
                        }`}
                      >
                        <option value="general">General</option>
                        <option value="negocio">Negocio</option>
                        <option value="marca">Marca / Tono</option>
                        <option value="estilo">Estilo de respuesta</option>
                        <option value="preferencia">Preferencia</option>
                        <option value="proyecto">Proyecto</option>
                      </select>
                      <input
                        type="text"
                        value={newMemoryInput}
                        onChange={(e) => setNewMemoryInput(e.target.value)}
                        placeholder="Ej: Mis reportes de Metricool van ordenados por ROI semanal..."
                        className={`flex-1 px-3 py-2 rounded-xl border text-xs outline-none ${
                          isDark ? 'bg-[#2a2925] border-[#3b3934]' : 'bg-white border-[#dedad0]'
                        }`}
                      />
                      <button
                        type="submit"
                        disabled={memorySaving || !newMemoryInput.trim()}
                        className="px-4 py-2 rounded-xl bg-[#d97757] hover:bg-[#c86646] text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        + Agregar
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2">
                    {memories.length === 0 ? (
                      <p className={`text-xs italic py-3 ${bgMutedText}`}>
                        Aún no tienes memorias guardadas. Agrega una arriba o dile a Claude en cualquier chat: &quot;recuerda que...&quot;.
                      </p>
                    ) : (
                      memories.map((m) => (
                        <div
                          key={m.id}
                          className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${
                            isDark ? 'bg-[#1e1d1b] border-[#3b3934]' : 'bg-[#f8f7f3] border-[#dedad0]'
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                m.source === 'auto' ? 'bg-purple-500/20 text-purple-300' : 'bg-sky-500/20 text-sky-300'
                              }`}>
                                {m.source === 'auto' ? 'Auto (Chat)' : 'Manual'}
                              </span>
                              {m.category && (
                                <span className={`text-[10px] font-semibold ${bgMutedText}`}>
                                  {m.category}
                                </span>
                              )}
                            </div>
                            <p className="text-xs leading-relaxed break-words">{m.content}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteMemory(m.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 cursor-pointer shrink-0"
                            title="Olvidar / eliminar memoria"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Browser DOM Extension Modal */}
      {browserModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setBrowserModalOpen(false)}
        >
          <div
            className={`w-full max-w-lg rounded-2xl border p-5 shadow-2xl space-y-4 ${
              isDark ? 'bg-[#1f1e1b] border-[#3b3934] text-[#edece8]' : 'bg-white border-gray-200 text-gray-900'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold flex items-center gap-2">
                  <Globe className="w-4 h-4 text-indigo-400" />
                  Extensión Chrome — Control DOM en vivo
                </h3>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-[#a3a19b]' : 'text-gray-500'}`}>
                  Claude lee y opera tus pestañas de Chrome/Edge/Brave directo por DOM (10× más rápido y económico que capturas, usando tus sesiones ya abiertas).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBrowserModalOpen(false)}
                className="p-1 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                browserLink?.browser?.online
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : isDark
                    ? 'border-[#3b3934] bg-[#262522]'
                    : 'border-gray-200 bg-gray-50'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      browserLink?.browser?.online ? 'bg-emerald-400 animate-pulse' : 'bg-gray-400'
                    }`}
                  />
                  <span>
                    {browserLink?.browser?.online
                      ? `Conectado · ${browserLink.browser.tabsCount || 0} pestañas abiertas`
                      : 'Extensión aún no conectada'}
                  </span>
                </div>
                {browserLink?.browser?.online && browserLink.browser.activeTitle && (
                  <p className={`text-[11px] truncate mt-1 ${isDark ? 'text-[#b7b5ae]' : 'text-gray-600'}`}>
                    Pestaña activa: {browserLink.browser.activeTitle}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => loadBrowserLink()}
                  className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                    isDark ? 'border-[#3b3934] hover:bg-[#32302b]' : 'border-gray-300 hover:bg-gray-100'
                  }`}
                  title="Actualizar estado"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                {browserLink?.browser?.online && (
                  <button
                    type="button"
                    disabled={browserBusy}
                    onClick={async () => {
                      setBrowserBusy(true);
                      try {
                        await fetch(`${getApiUrl()}/api/claude-workspace/browser-link/disconnect`, {
                          method: 'POST',
                          headers: { Authorization: `Bearer ${token}` }
                        });
                        await loadBrowserLink();
                      } finally {
                        setBrowserBusy(false);
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 text-[11px] font-bold cursor-pointer"
                  >
                    Desconectar
                  </button>
                )}
              </div>
            </div>

            {browserLink?.browser?.online && (
              <label className="flex items-center justify-between text-xs font-semibold px-1 cursor-pointer">
                <span>Permitir que Claude controle pestañas en este chat</span>
                <input
                  type="checkbox"
                  checked={useBrowserBridge}
                  onChange={(e) => setUseBrowserBridge(e.target.checked)}
                  className="rounded text-indigo-500"
                />
              </label>
            )}

            <div className="space-y-2.5">
              <a
                href={`${getApiUrl()}/api/claude-workspace/browser-extension.zip?token=${encodeURIComponent(token)}`}
                download="sheerit-claude-browser.zip"
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25 transition-colors"
              >
                <Download className="w-4 h-4" />
                Descargar Extensión Chrome Pre-configurada (.zip)
              </a>

              <div className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${isDark ? 'border-[#3b3934] bg-[#262522]' : 'border-gray-200 bg-gray-50'}`}>
                <div className="font-bold text-[11px] uppercase tracking-wider opacity-75">
                  Instalación en 30 segundos (sin Node.js ni terminal)
                </div>
                <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed">
                  <li>Descomprime el archivo <code>sheerit-claude-browser.zip</code> en una carpeta fija.</li>
                  <li>Abre <code>chrome://extensions</code> (o <code>edge://extensions</code> / <code>brave://extensions</code>).</li>
                  <li>Activa arriba a la derecha <strong>Modo de desarrollador</strong>.</li>
                  <li>Pulsa <strong>Cargar descomprimida</strong> y selecciona la carpeta descomprimida.</li>
                </ol>
                <p className={`text-[11px] pt-1 ${isDark ? 'text-emerald-400/90' : 'text-emerald-700'}`}>
                  ✨ Ya viene vinculada con tu llave personal — en 2 segundos este botón se pondrá en verde y podrás controlar tus pestañas incluso desde el celular.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Connect PC (1-Time Setup + Claude Code CLI) Modal */}
      {pcModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className={`w-full max-w-2xl rounded-2xl border p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto ${bgCard}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Laptop className="w-4 h-4 text-[#d97757]" />
                <div>
                  <h3 className="font-bold text-sm">Conectar mi PC (1 sola vez) · Claude Code CLI</h3>
                  <p className={`text-[11px] ${bgMutedText}`}>
                    Ejecuta 1 comando una sola vez y Claude podrá leer/editar tus archivos locales y usar CLI con tu mismo saldo mensual.
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setPcModalOpen(false)} className="cursor-pointer p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            {pcMsg && (
              <div className={`p-2.5 rounded-xl text-xs font-semibold ${pcMsg.type === 'ok' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'}`}>
                {pcMsg.text}
              </div>
            )}

            {/* Estado en vivo */}
            <div className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
              pcLink?.bridge?.online
                ? 'border-emerald-500/40 bg-emerald-500/10'
                : isDark ? 'bg-[#1e1d1b] border-[#35332e]' : 'bg-[#faf9f5] border-[#dedad0]'
            }`}>
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${pcLink?.bridge?.online ? 'bg-emerald-400 animate-pulse' : 'bg-gray-400'}`} />
                <div className="min-w-0">
                  <div className="text-xs font-bold">
                    {pcLink?.bridge?.online
                      ? `PC conectado: ${pcLink.bridge.hostname || 'Equipo'} (${pcLink.bridge.platform || ''})`
                      : pcLink?.cliEnabled === false
                        ? 'Acceso CLI / Puente PC deshabilitado por el administrador'
                        : 'Esperando conexión desde tu PC...'}
                  </div>
                  <div className={`text-[11px] truncate ${bgMutedText}`}>
                    {pcLink?.bridge?.online
                      ? `Carpeta activa: ${pcLink.bridge.cwd || '~'}`
                      : 'Pega el comando de abajo en tu terminal y vuelve aquí; se pondrá verde automáticamente.'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => loadPcLink()}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  isDark ? 'border-[#3b3934] hover:bg-[#35332e]' : 'border-[#dedad0] hover:bg-white'
                }`}
              >
                <RefreshCw className="w-3 h-3" />
                <span>Verificar</span>
              </button>
            </div>

            {pcLink?.cliEnabled !== false && pcLink?.setupCommands && (
              <>
                <div className="flex gap-2 border-b pb-2.5 border-black/10 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setPcOsTab('mac')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      pcOsTab === 'mac' ? 'bg-[#d97757] text-white' : isDark ? 'bg-[#2a2925] text-[#cfccc4]' : 'bg-[#eceae1] text-gray-700'
                    }`}
                  >
                    Mac / Linux (Terminal)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPcOsTab('windows')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      pcOsTab === 'windows' ? 'bg-[#d97757] text-white' : isDark ? 'bg-[#2a2925] text-[#cfccc4]' : 'bg-[#eceae1] text-gray-700'
                    }`}
                  >
                    Windows (PowerShell)
                  </button>
                </div>

                <div className={`p-3.5 rounded-xl border space-y-2.5 ${isDark ? 'bg-[#1e1d1b] border-[#35332e]' : 'bg-[#faf9f5] border-[#dedad0]'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Terminal className="w-3.5 h-3.5 text-[#d97757]" />
                      Paso único: copia y pega dentro de tu carpeta de proyectos
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const cmd = pcOsTab === 'mac' ? pcLink.setupCommands.macLinux : pcLink.setupCommands.windows;
                        navigator.clipboard?.writeText(cmd).catch(() => {});
                        setCopiedPcCmd(true);
                        setTimeout(() => setCopiedPcCmd(false), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#d97757] hover:bg-[#c86646] text-white text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      {copiedPcCmd ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedPcCmd ? '¡Copiado!' : 'Copiar comando'}</span>
                    </button>
                  </div>
                  <pre className={`p-3 rounded-xl text-[11px] font-mono overflow-x-auto select-all ${
                    isDark ? 'bg-[#141311] text-[#f5f4ef]' : 'bg-white border border-[#dedad0] text-gray-900'
                  }`}>
                    {pcOsTab === 'mac' ? pcLink.setupCommands.macLinux : pcLink.setupCommands.windows}
                  </pre>
                  <p className={`text-[11px] leading-relaxed ${bgMutedText}`}>
                    1) Instala el conector en segundo plano que arranca solo al prender tu PC.<br />
                    2) Configura automáticamente tu terminal para usar <strong>Claude Code CLI</strong> (<code>claude</code>) con tu saldo actual sin necesidad de pagar otra API Key.
                  </p>
                </div>

                {pcLink.bridge?.online && (
                  <div className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${isDark ? 'bg-[#1e1d1b] border-[#35332e]' : 'bg-[#faf9f5] border-[#dedad0]'}`}>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <Monitor className="w-3.5 h-3.5 text-[#d97757]" />
                        <span>Control de pantalla (ver pantalla + mouse + teclado)</span>
                      </div>
                      <p className={`text-[10.5px] mt-0.5 ${bgMutedText}`}>
                        Permite a Claude tomar capturas, hacer clic y escribir en tu PC. En macOS otorga permiso de Grabación de Pantalla y Accesibilidad a Terminal/Node.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAllowScreenControl((v) => !v)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer shrink-0 ${
                        allowScreenControl ? 'bg-emerald-500/20 text-emerald-500' : 'bg-gray-500/20 text-gray-400'
                      }`}
                    >
                      {allowScreenControl ? 'Pantalla ON' : 'Pantalla OFF'}
                    </button>
                  </div>
                )}

                {pcLink.bridge?.online && (
                  <div className={`p-3.5 rounded-xl border space-y-2 ${isDark ? 'bg-[#1e1d1b] border-[#35332e]' : 'bg-[#faf9f5] border-[#dedad0]'}`}>
                    <label className="text-xs font-bold flex items-center gap-1.5">
                      <FolderOpen className="w-3.5 h-3.5 text-[#d97757]" />
                      Carpeta de trabajo activa en tu PC
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={pcCwdInput}
                        onChange={(e) => setPcCwdInput(e.target.value)}
                        placeholder={pcLink.bridge.cwd || '~/proyecto'}
                        className={`flex-1 px-3 py-2 rounded-xl border text-xs font-mono outline-none ${
                          isDark ? 'bg-[#2a2925] border-[#3b3934]' : 'bg-white border-[#dedad0]'
                        }`}
                      />
                      <button
                        type="button"
                        disabled={pcBusy || !pcCwdInput.trim()}
                        onClick={async () => {
                          setPcBusy(true);
                          setPcMsg(null);
                          try {
                            const res = await fetch(`${getApiUrl()}/api/claude-workspace/pc-link/cwd`, {
                              method: 'POST',
                              headers: authHeaders(),
                              body: JSON.stringify({ dirPath: pcCwdInput.trim() })
                            });
                            const data = await res.json();
                            if (!res.ok || !data?.success) {
                              setPcMsg({ type: 'err', text: data?.message || 'No se pudo cambiar la carpeta.' });
                            } else {
                              setPcMsg({ type: 'ok', text: `Carpeta actualizada a: ${data.cwd}` });
                              loadPcLink();
                            }
                          } catch {
                            setPcMsg({ type: 'err', text: 'Error comunicando con el PC.' });
                          } finally {
                            setPcBusy(false);
                          }
                        }}
                        className="px-3.5 py-2 rounded-xl bg-[#d97757] hover:bg-[#c86646] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        Aplicar
                      </button>
                    </div>
                  </div>
                )}

                <div className={`p-3.5 rounded-xl border space-y-2 ${isDark ? 'bg-[#1e1d1b] border-[#35332e]' : 'bg-[#faf9f5] border-[#dedad0]'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Key className="w-3.5 h-3.5 text-[#d97757]" />
                      Tu llave personal CLI (<code>sk-sheerit-...</code>)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCliKey((s) => !s)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          isDark ? 'border-[#3b3934] hover:bg-[#35332e]' : 'border-[#dedad0] hover:bg-white'
                        }`}
                      >
                        {showCliKey ? 'Ocultar' : 'Ver llave'}
                      </button>
                      <button
                        type="button"
                        disabled={pcBusy}
                        onClick={async () => {
                          if (!window.confirm('¿Generar una nueva llave? La anterior dejará de funcionar y deberás volver a ejecutar el comando en tu PC.')) return;
                          setPcBusy(true);
                          setPcMsg(null);
                          try {
                            const res = await fetch(`${getApiUrl()}/api/claude-workspace/pc-link/rotate`, {
                              method: 'POST',
                              headers: authHeaders()
                            });
                            const data = await res.json();
                            if (data?.success) {
                              setPcLink(data);
                              setPcMsg({ type: 'ok', text: 'Nueva llave generada. Ejecuta el comando actualizado en tu PC.' });
                            }
                          } catch {} finally {
                            setPcBusy(false);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 text-[11px] font-bold cursor-pointer"
                      >
                        Rotar llave
                      </button>
                    </div>
                  </div>
                  <div className={`text-[11px] font-mono break-all ${bgMutedText}`}>
                    {showCliKey ? pcLink.apiKey : pcLink.apiKeyPrefix} · Endpoint: {pcLink.baseUrl}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Remote MCP Servers Modal */}
      {mcpModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className={`w-full max-w-2xl rounded-2xl border p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto ${bgCard}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Plug className="w-4 h-4 text-sky-500" />
                <div>
                  <h3 className="font-bold text-sm">Servidores MCP (Model Context Protocol)</h3>
                  <p className={`text-[11px] ${bgMutedText}`}>
                    Conecta cualquier servidor MCP HTTPS remoto para que Claude use sus herramientas directo en este chat (además de los MCPs locales que ya funcionan en Claude Code CLI).
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setMcpModalOpen(false)} className="cursor-pointer p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            {mcpMsg && (
              <div className={`p-2.5 rounded-xl text-xs font-semibold ${mcpMsg.type === 'ok' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'}`}>
                {mcpMsg.text}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Conectores rápidos (1 clic · inicia sesión en tu cuenta)</span>
                <span className={`text-[10px] ${bgMutedText}`}>Sin pegar tokens</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {QUICK_OAUTH_MCPS.map((item) => {
                  const connected = mcps.find((m) => m.url.toLowerCase().startsWith(item.url.toLowerCase()));
                  const busy = oauthConnectingKey === item.key;
                  return (
                    <div
                      key={item.key}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 ${
                        isDark ? 'bg-[#1e1d1b] border-[#35332e]' : 'bg-[#faf9f5] border-[#dedad0]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold">{item.name}</span>
                          {connected && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 text-[9.5px] font-bold">
                              <Check className="w-2.5 h-2.5" /> Conectado
                            </span>
                          )}
                        </div>
                        <div className={`text-[10.5px] truncate ${bgMutedText}`}>{item.desc}</div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleStartMcpOAuth(item.name, item.url, item.key, connected?.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer transition-colors disabled:opacity-50 ${
                          connected
                            ? isDark
                              ? 'bg-[#2a2925] hover:bg-[#35332e] text-[#edece8]'
                              : 'bg-white border border-[#dedad0] hover:bg-[#f0eee6] text-gray-800'
                            : 'bg-[#d97757] hover:bg-[#c86646] text-white'
                        }`}
                      >
                        {busy ? 'Abriendo...' : connected ? 'Reconectar' : 'Conectar'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setMcpSaving(true);
                setMcpMsg(null);
                try {
                  const res = await fetch(`${getApiUrl()}/api/claude-workspace/mcps`, {
                    method: 'POST',
                    headers: authHeaders(),
                    body: JSON.stringify({
                      name: mcpNameInput.trim(),
                      url: mcpUrlInput.trim(),
                      authHeader: mcpAuthInput.trim() || undefined
                    })
                  });
                  const data = await res.json();
                  if (!res.ok || !data?.success) {
                    setMcpMsg({ type: 'err', text: data?.message || 'No se pudo agregar el servidor MCP.' });
                    return;
                  }
                  setMcpNameInput('');
                  setMcpUrlInput('');
                  setMcpAuthInput('');
                  setMcpMsg({
                    type: data.syncWarning ? 'err' : 'ok',
                    text: data.syncWarning
                      ? `Servidor guardado, pero el sync falló: ${data.syncWarning}`
                      : `MCP "${data.mcp.name}" conectado con ${data.mcp.toolCount} herramienta(s).`
                  });
                  loadMcps();
                } catch {
                  setMcpMsg({ type: 'err', text: 'Error de red conectando el servidor MCP.' });
                } finally {
                  setMcpSaving(false);
                }
              }}
              className={`p-3.5 rounded-xl border space-y-2.5 ${isDark ? 'bg-[#1e1d1b] border-[#35332e]' : 'bg-[#faf9f5] border-[#dedad0]'}`}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className={`block text-[11px] font-semibold mb-1 ${bgMutedText}`}>Nombre del MCP *</label>
                  <input
                    type="text"
                    required
                    value={mcpNameInput}
                    onChange={(e) => setMcpNameInput(e.target.value)}
                    placeholder="Ej. Notion / GitHub / Supabase"
                    className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                      isDark ? 'bg-[#2a2925] border-[#3b3934]' : 'bg-white border-[#dedad0]'
                    }`}
                  />
                </div>
                <div>
                  <label className={`block text-[11px] font-semibold mb-1 ${bgMutedText}`}>URL HTTPS del servidor MCP *</label>
                  <input
                    type="url"
                    required
                    value={mcpUrlInput}
                    onChange={(e) => setMcpUrlInput(e.target.value)}
                    placeholder="https://mcp.ejemplo.com/mcp"
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none ${
                      isDark ? 'bg-[#2a2925] border-[#3b3934]' : 'bg-white border-[#dedad0]'
                    }`}
                  />
                </div>
              </div>
              <div>
                <label className={`block text-[11px] font-semibold mb-1 ${bgMutedText}`}>Token / Header de autorización (opcional, cifrado AES-256)</label>
                <input
                  type="password"
                  value={mcpAuthInput}
                  onChange={(e) => setMcpAuthInput(e.target.value)}
                  placeholder="Bearer tu-token... o X-API-Key: tu-llave"
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none ${
                    isDark ? 'bg-[#2a2925] border-[#3b3934]' : 'bg-white border-[#dedad0]'
                  }`}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={mcpSaving}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {mcpSaving ? 'Conectando y descubriendo herramientas...' : 'Conectar con Token'}
                </button>
                <button
                  type="button"
                  disabled={oauthConnectingKey === 'custom'}
                  onClick={() => handleStartMcpOAuth(mcpNameInput, mcpUrlInput, 'custom')}
                  className="px-4 py-2 rounded-xl bg-[#d97757] hover:bg-[#c86646] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {oauthConnectingKey === 'custom' ? 'Abriendo login OAuth...' : 'Conectar con OAuth (1 clic)'}
                </button>
              </div>
            </form>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold">Tus servidores MCP ({mcps.length})</span>
                <span className={`text-[10px] ${bgMutedText}`}>Se activan automáticamente en todos tus chats</span>
              </div>
              {mcps.length === 0 ? (
                <p className={`text-xs italic py-3 ${bgMutedText}`}>Aún no has agregado servidores MCP remotos. Pega cualquier URL MCP HTTPS arriba para empezar.</p>
              ) : (
                <div className="space-y-2">
                  {mcps.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${
                        isDark ? 'bg-[#1e1d1b] border-[#35332e]' : 'bg-[#faf9f5] border-[#dedad0]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold">{m.name}</span>
                          <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-500 text-[10px] font-bold">
                            {m.toolCount} tool{m.toolCount === 1 ? '' : 's'}
                          </span>
                          {m.isOAuth ? (
                            <span className="px-1.5 py-0.5 rounded bg-[#d97757]/15 text-[#d97757] text-[9px] font-bold">
                              OAuth
                            </span>
                          ) : m.hasAuth ? (
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold ${isDark ? 'bg-[#2a2925] text-[#cfccc4]' : 'bg-[#eceae1] text-gray-700'}`}>
                              🔒 Auth
                            </span>
                          ) : null}
                        </div>
                        <div className={`text-[10.5px] font-mono truncate mt-0.5 ${bgMutedText}`}>{m.url}</div>
                        {m.tools && m.tools.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {m.tools.slice(0, 8).map((t) => (
                              <span
                                key={t.name}
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono ${isDark ? 'bg-[#2a2925] text-[#cfccc4]' : 'bg-[#eceae1] text-gray-700'}`}
                              >
                                {t.name}
                              </span>
                            ))}
                            {m.tools.length > 8 && (
                              <span className={`text-[9.5px] ${bgMutedText}`}>+{m.tools.length - 8} más</span>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {m.isOAuth && (
                          <button
                            type="button"
                            disabled={oauthConnectingKey === m.id}
                            onClick={() => handleStartMcpOAuth(m.name, m.url, m.id, m.id)}
                            className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer disabled:opacity-50 ${
                              isDark ? 'border-[#3b3934] hover:bg-[#35332e]' : 'border-[#dedad0] hover:bg-white'
                            }`}
                            title="Volver a iniciar sesión OAuth"
                          >
                            {oauthConnectingKey === m.id ? '...' : 'Reconectar'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={syncingMcpId === m.id}
                          onClick={async () => {
                            setSyncingMcpId(m.id);
                            setMcpMsg(null);
                            try {
                              const res = await fetch(`${getApiUrl()}/api/claude-workspace/mcps/${m.id}/sync`, {
                                method: 'POST',
                                headers: authHeaders()
                              });
                              const data = await res.json();
                              if (!res.ok || !data?.success) {
                                setMcpMsg({ type: 'err', text: data?.message || 'Error sincronizando MCP.' });
                              } else {
                                setMcpMsg({ type: 'ok', text: `${m.name}: ${data.toolCount} herramienta(s) sincronizadas.` });
                                loadMcps();
                              }
                            } catch {} finally {
                              setSyncingMcpId(null);
                            }
                          }}
                          className={`p-1.5 rounded-lg border cursor-pointer ${isDark ? 'border-[#3b3934] hover:bg-[#35332e]' : 'border-[#dedad0] hover:bg-white'}`}
                          title="Re-sincronizar herramientas"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${syncingMcpId === m.id ? 'animate-spin' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`${getApiUrl()}/api/claude-workspace/mcps/${m.id}`, {
                              method: 'PATCH',
                              headers: authHeaders(),
                              body: JSON.stringify({ enabled: !m.enabled })
                            }).catch(() => {});
                            loadMcps();
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                            m.enabled ? 'bg-emerald-500/20 text-emerald-500' : 'bg-gray-500/20 text-gray-400'
                          }`}
                        >
                          {m.enabled ? 'Activo' : 'Pausado'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`${getApiUrl()}/api/claude-workspace/mcps/${m.id}`, {
                              method: 'DELETE',
                              headers: { Authorization: `Bearer ${token}` }
                            }).catch(() => {});
                            loadMcps();
                          }}
                          className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                          title="Eliminar MCP"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {showClaude56Modal && user && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div className={`relative w-full max-w-lg overflow-hidden rounded-3xl border shadow-2xl ${isDark ? 'bg-[#1f1e1b] border-[#3a3731] text-white' : 'bg-white border-stone-200 text-stone-900'}`}>
            <div className="bg-gradient-to-r from-[#d97757] via-[#c96245] to-[#9b4dca] px-6 py-5 text-white">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                      Nueva actualización
                    </span>
                    <h2 className="mt-1 text-xl font-black leading-tight">¡Llegó Claude 5.6 a tu Workspace!</h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    try { localStorage.setItem(`sheerit_claude_56_announced_v1:${user.id || user.username}`, '1'); } catch {}
                    setShowClaude56Modal(false);
                  }}
                  className="rounded-xl p-1.5 text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
                  aria-label="Cerrar anuncio"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="space-y-4 px-6 py-5">
              <p className={`text-sm leading-relaxed ${isDark ? 'text-stone-300' : 'text-stone-600'}`}>
                Actualizamos tus modelos a la generación <strong>5.6</strong> sin costo adicional. Más inteligencia, mejor código y mayor rendimiento de tu saldo.
              </p>

              <div className="space-y-2.5">
                <div className={`rounded-2xl border p-3.5 ${isDark ? 'border-[#d97757]/40 bg-[#d97757]/10' : 'border-orange-200 bg-orange-50/70'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold">Claude Sonnet 5.6</span>
                    <span className="rounded-full bg-[#d97757] px-2 py-0.5 text-[10px] font-bold text-white">Por defecto</span>
                  </div>
                  <p className={`mt-1 text-xs leading-relaxed ${isDark ? 'text-stone-300' : 'text-stone-600'}`}>
                    Supera al antiguo <strong>Opus 5.5</strong> en código y razonamiento consumiendo <strong>la mitad de crédito por token</strong>.
                  </p>
                </div>

                <div className={`rounded-2xl border p-3.5 ${isDark ? 'border-purple-500/35 bg-purple-500/10' : 'border-purple-200 bg-purple-50/70'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold">Claude Opus 5.6</span>
                    <span className="rounded-full bg-purple-600 px-2 py-0.5 text-[10px] font-bold text-white">Máxima potencia</span>
                  </div>
                  <p className={`mt-1 text-xs leading-relaxed ${isDark ? 'text-stone-300' : 'text-stone-600'}`}>
                    Disponible en tu selector al <strong>mismo precio de antes</strong> para proyectos complejos, arquitectura y análisis profundo.
                  </p>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    try { localStorage.setItem(`sheerit_claude_56_announced_v1:${user.id || user.username}`, '1'); } catch {}
                    setShowClaude56Modal(false);
                  }}
                  className={`rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer ${isDark ? 'bg-[#2c2a26] text-stone-300 hover:bg-[#36332d]' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'}`}
                >
                  Entendido
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedModel('claude-sonnet-5-6');
                    try { localStorage.setItem(`sheerit_claude_56_announced_v1:${user.id || user.username}`, '1'); } catch {}
                    setShowClaude56Modal(false);
                  }}
                  className="rounded-xl bg-[#d97757] px-5 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-[#d97757]/25 hover:bg-[#c86748] cursor-pointer"
                >
                  Probar Sonnet 5.6 ahora
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {isDraggingFiles && (
        <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center bg-black/55 backdrop-blur-xs animate-fadeIn">
          <div className="mx-4 max-w-md w-full rounded-2xl border-2 border-dashed border-[#d97757] bg-[#262522]/95 px-6 py-8 text-center shadow-2xl">
            <FileText className="w-10 h-10 text-[#d97757] mx-auto mb-3" />
            <p className="text-base font-bold text-white">Suelta tus archivos aquí para adjuntarlos</p>
            <p className="text-xs text-gray-300 mt-1.5">
              PDF (hasta 30 MB), Word (.docx), Excel (.xlsx), imágenes, audio o código
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
