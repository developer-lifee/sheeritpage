import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, Bot, Send, X, ChevronRight, RefreshCw, Copy, Check, Calendar, DollarSign, LifeBuoy, TrendingUp, Cpu, Maximize2, Minimize2, Image as ImageIcon, Globe } from 'lucide-react';
import { isDemoMode } from '../utils/demoMode';

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  images?: string[];
  timestamp: string;
  actionButtons?: Array<{ label: string; action: () => void }>;
}

interface AttachedImage {
  id: string;
  dataUrl: string;
  base64: string;
  mimeType: string;
  name: string;
}

const compressImageFile = (file: File): Promise<AttachedImage> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no válido'));
      img.onload = () => {
        const MAX_DIM = 1600;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const mimeType = 'image/jpeg';
        const dataUrl = canvas.toDataURL(mimeType, 0.85);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          dataUrl,
          base64,
          mimeType,
          name: file.name || 'captura.jpg'
        });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
};

interface AIPanelAssistantProps {
  activeTab?: string;
  agentEmail?: string;
  agentName?: string;
  onNavigateTab?: (tab: any) => void;
  onOpenDateQuery?: (dateStr?: string) => void;
}

const renderInlineMarkdown = (text: string): React.ReactNode[] => {
  const tokenRegex = /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\s][^*\n]*[^*\s]\*|\*[^*\s]\*|https?:\/\/[^\s)]+)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('[') && token.includes('](') && token.endsWith(')')) {
      const mdLink = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (mdLink) {
        parts.push(
          <a key={keyIdx++} href={mdLink[2]} target="_blank" rel="noopener noreferrer" className="text-indigo-300 underline hover:text-indigo-200 break-all">
            {mdLink[1]}
          </a>
        );
      } else {
        parts.push(token);
      }
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={keyIdx++} className="font-bold text-white">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={keyIdx++} className="px-1.5 py-0.5 rounded bg-slate-900/90 text-indigo-300 font-mono text-[12px] border border-slate-700/70">
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(<em key={keyIdx++} className="italic text-slate-300">{token.slice(1, -1)}</em>);
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      parts.push(
        <a key={keyIdx++} href={token} target="_blank" rel="noopener noreferrer" className="text-indigo-300 underline hover:text-indigo-200 break-all">
          {token}
        </a>
      );
    } else {
      parts.push(token);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
};

export const AIPanelAssistant: React.FC<AIPanelAssistantProps> = ({
  activeTab = 'tickets',
  agentEmail = '',
  agentName = 'Asesor',
  onNavigateTab,
  onOpenDateQuery
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [inputQuery, setInputQuery] = useState('');
  const [attachedImages, setAttachedImages] = useState<AttachedImage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isDemo = isDemoMode();

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'init-1',
      sender: 'assistant',
      text: isDemo
        ? `🌐 ¡Bienvenido al **Modo Demo Comercial de Sheerit**!\n\nSoy tu **Asistente Virtual Sheerit**. En este entorno de presentación puedes probar:\n- ⚡ **Asistencia Conversacional Inteligente**.\n- 📅 **Consulta de Horarios Históricos & Nómina**.\n- 🤖 **Supervisión de Automatizaciones RPA**.\n- 📊 **Balances y Métricas Contables**.\n\nPrueba los atajos rápidos de presentación a continuación:`
        : `👋 ¡Hola **${agentName || 'Asesor'}**! Soy tu **Asistente Sheerit** con control directo sobre todos los módulos del panel:\n- 🗂️ **Base de Datos:** buscar clientes, cambiar vencimientos, editar claves o cortar servicios.\n- 📊 **Contabilidad y Caja:** registrar renovaciones maestras, gastos o ingresos en 1 mensaje.\n- 📦 **Stock y Dispositivos IA:** ver cupos libres en vivo, consultar o resetear dispositivos de Claude/GPT.\n- 📋 **Labores y Recordatorios:** asignar o completar tareas y programar avisos en grupos.\n- 💬 **WhatsApp y Win-Back:** ver quién se quejó hoy, enviar avisos con confirmación previa o controlar la campaña Win-Back.\n- 🔐 **Bóveda de Correos y Bots SaaS:** consultar/guardar claves AES-256 y revisar estado de \`/mi-bot\`.\n\n¿Qué hacemos hoy?`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getApiUrl = () => {
    return (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
      ? 'http://localhost:3000'
      : window.location.origin;
  };

  const handleAddImageFiles = async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter(f => f && f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;
    try {
      const processed = await Promise.all(imageFiles.slice(0, 3).map(compressImageFile));
      setAttachedImages(prev => [...prev, ...processed].slice(0, 3));
    } catch (err) {
      console.error('Error procesando imagen adjunta:', err);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const pastedImages: File[] = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) pastedImages.push(file);
      }
    }
    if (pastedImages.length > 0) {
      e.preventDefault();
      handleAddImageFiles(pastedImages);
    }
  };

  const processQuery = async (queryText: string, customImages?: AttachedImage[]) => {
    const imgsToSend = customImages ?? attachedImages;
    const trimmedQuery = queryText.trim();
    if (!trimmedQuery && imgsToSend.length === 0) return;

    const userMsg: Message = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text: trimmedQuery || '📎 Imagen adjunta para análisis',
      images: imgsToSend.length > 0 ? imgsToSend.map(img => img.dataUrl) : undefined,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputQuery('');
    if (!customImages) {
      setAttachedImages([]);
    }
    setIsTyping(true);

    try {
      const apiUrl = getApiUrl();
      const currentEmail = localStorage.getItem('ticket_agent_email') || '';
      const currentName = agentName || localStorage.getItem('ticket_agent_name') || 'Asesor';

      const res = await fetch(`${apiUrl}/api/admin/ai-assistant/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('ticket_agent_token') || ''}`
        },
        body: JSON.stringify({
          query: trimmedQuery,
          images: imgsToSend.map(img => ({ data: img.base64, mimeType: img.mimeType, name: img.name })),
          activeTab,
          agentName: currentName,
          agentEmail: currentEmail,
          history: messages.slice(-6).map(m => ({ role: m.sender === 'user' ? 'user' : 'assistant', text: m.text }))
        })
      });

      const data = await res.json();
      if (data && typeof data.refreshedToken === 'string' && data.refreshedToken.length > 20) {
        localStorage.setItem('ticket_agent_token', data.refreshedToken);
      }
      let aiResponseText = '';
      let buttons: Array<{ label: string; action: () => void }> = [];

      if (data && data.success && data.answer) {
        aiResponseText = data.answer;

        if (Array.isArray(data.buttons)) {
          buttons = data.buttons.map((btn: any) => ({
            label: btn.label,
            action: () => {
              if (btn.tab && onNavigateTab) onNavigateTab(btn.tab);
              if (btn.tab === 'payments' && onOpenDateQuery && (queryText.includes('15 de julio') || queryText.includes('julio'))) {
                onOpenDateQuery('2026-07-15');
              }
            }
          }));
        }
      } else {
        aiResponseText = `🤖 **Respuesta del Asistente**:\n\n` +
          `He procesado tu solicitud: "*${queryText}*".\n\n` +
          `No se pudo obtener una respuesta detallada del servidor de IA. Por favor, verifica la conexión con el bot.`;
      }

      const aiMsg: Message = {
        id: `msg-${Date.now()}`,
        sender: 'assistant',
        text: aiResponseText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        actionButtons: buttons
      };

      setMessages(prev => [...prev, aiMsg]);
      setIsTyping(false);
    } catch (err) {
      console.error("AI Assistant query error:", err);
      const errorMsg: Message = {
        id: `msg-${Date.now()}`,
        sender: 'assistant',
        text: `⚠️ **Error de conexión con el Asistente AI**:\n\nNo fue posible comunicarse con el backend del bot para consultar el registro de auditoría y base de conocimiento.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, errorMsg]);
      setIsTyping(false);
    }
  };

  return (
    <>
      {/* Floating Trigger Button - Clean Elegant Slate Dark */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-full bg-slate-900 text-slate-100 font-semibold shadow-2xl hover:bg-slate-800 border border-slate-700/80 hover:border-slate-600 transition-all duration-300 group active:scale-95 text-xs"
          title="Abrir Asistente Sheerit"
        >
          <div className="relative flex items-center justify-center">
            <Bot className="w-5 h-5 text-indigo-400" />
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-400 rounded-full ring-2 ring-slate-900" />
          </div>
          <span className="font-bold tracking-wide text-slate-200">Asistente IA</span>
        </button>
      )}

      {/* Assistant Window */}
      {isOpen && (
        <div
          onPaste={handlePaste}
          className={`fixed z-50 transition-all duration-300 flex flex-col bg-slate-900 text-slate-100 shadow-2xl border border-slate-700/80 backdrop-blur-xl ${
            isExpanded
              ? 'inset-3 sm:inset-5 rounded-3xl'
              : 'bottom-4 right-4 w-[540px] max-w-[95vw] h-[74vh] max-h-[760px] rounded-2xl'
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800 bg-slate-950/90 rounded-t-2xl">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-sm">Asistente Sheerit</h3>
                <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  En línea
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 border border-slate-700/70 rounded-lg transition-colors"
                title={isExpanded ? 'Restaurar tamaño' : 'Expandir a pantalla completa'}
              >
                {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span>{isExpanded ? 'Reducir' : 'Ampliar'}</span>
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                title="Cerrar asistente"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Message List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs scrollbar-thin scrollbar-thumb-slate-700">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <span className="text-[10px] text-slate-500 mb-1">{msg.timestamp}</span>

                <div
                  className={`max-w-[90%] p-3.5 rounded-2xl relative group shadow-sm ${
                    msg.sender === 'user'
                      ? 'bg-indigo-600 text-white rounded-br-none'
                      : 'bg-slate-800/90 text-slate-200 border border-slate-700/60 rounded-bl-none'
                  }`}
                >
                  {msg.images && msg.images.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-2">
                      {msg.images.map((src, iIdx) => (
                        <img
                          key={iIdx}
                          src={src}
                          alt={`Adjunto ${iIdx + 1}`}
                          className="max-h-40 max-w-full rounded-xl border border-white/20 object-contain bg-slate-950/40"
                        />
                      ))}
                    </div>
                  )}
                  <div className="whitespace-pre-wrap leading-relaxed font-sans text-[13px] space-y-1">
                    {msg.text.split('\n').map((line, idx) => {
                      const trimmed = line.trim();
                      if (/^(?:---|\*\*\*|___)$/.test(trimmed)) {
                        return <hr key={idx} className="my-2 border-slate-700/70" />;
                      }
                      const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
                      if (headingMatch) {
                        return (
                          <div
                            key={idx}
                            className={
                              headingMatch[1].length <= 2
                                ? 'text-sm font-extrabold text-white mt-2 mb-1'
                                : 'text-[13px] font-bold text-indigo-200 mt-2 mb-0.5'
                            }
                          >
                            {renderInlineMarkdown(headingMatch[2])}
                          </div>
                        );
                      }
                      const bulletMatch = line.match(/^(\s*)(?:•|-|\*)\s+(.+)$/);
                      if (bulletMatch) {
                        return (
                          <div key={idx} className={`${bulletMatch[1].length >= 2 ? 'ml-5' : 'ml-2'} flex gap-1.5 items-start`}>
                            <span className="text-indigo-400 mt-0.5 shrink-0">•</span>
                            <span className="flex-1">{renderInlineMarkdown(bulletMatch[2])}</span>
                          </div>
                        );
                      }
                      const orderedMatch = line.match(/^(\s*)(\d+)\.\s+(.+)$/);
                      if (orderedMatch) {
                        return (
                          <div key={idx} className={`${orderedMatch[1].length >= 2 ? 'ml-5' : 'ml-2'} flex gap-1.5 items-start`}>
                            <span className="text-indigo-300 font-bold shrink-0">{orderedMatch[2]}.</span>
                            <span className="flex-1">{renderInlineMarkdown(orderedMatch[3])}</span>
                          </div>
                        );
                      }
                      if (trimmed.startsWith('> ')) {
                        return (
                          <div key={idx} className="border-l-2 border-indigo-400/70 pl-2.5 py-0.5 bg-slate-900/50 rounded-r text-slate-200">
                            {renderInlineMarkdown(trimmed.substring(2))}
                          </div>
                        );
                      }
                      if (trimmed === '') {
                        return <div key={idx} className="h-1.5" />;
                      }
                      return <p key={idx} className="my-0.5">{renderInlineMarkdown(line)}</p>;
                    })}
                  </div>

                  {/* Copy Button */}
                  {msg.sender === 'assistant' && (
                    <button
                      onClick={() => handleCopy(msg.id, msg.text)}
                      className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-white bg-slate-900/80 rounded transition-all"
                      title="Copiar respuesta"
                    >
                      {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  )}

                  {/* Action Buttons if present */}
                  {msg.actionButtons && msg.actionButtons.length > 0 && (
                    <div className="mt-3 pt-2 border-t border-slate-700/60 flex flex-col gap-1.5">
                      {msg.actionButtons.map((btn, bIdx) => (
                        <button
                          key={bIdx}
                          onClick={btn.action}
                          className="w-full text-left px-3 py-2 bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-200 hover:text-white border border-indigo-500/40 rounded-xl text-xs font-semibold flex items-center justify-between transition-all group/btn"
                        >
                          <span>{btn.label}</span>
                          <ChevronRight className="w-3.5 h-3.5 group-hover/btn:translate-x-1 transition-transform text-indigo-300" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-800/50 p-3 rounded-2xl w-fit border border-slate-700/40">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                <span>Analizando solicitud...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestions Chips */}
          <div className="px-3 py-2 bg-slate-950/80 border-t border-slate-800 flex items-center gap-2 overflow-x-auto scrollbar-none text-xs">
            <button
              onClick={() => processQuery('¿Quién estuvo el 15 de julio?')}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/60 rounded-full whitespace-nowrap transition-all flex items-center gap-1 text-[11px]"
            >
              <Calendar className="w-3 h-3 text-purple-400" />
              ¿Quién estuvo el 15 de Julio?
            </button>

            <button
              onClick={() => processQuery('Dame un resumen de la nómina')}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/60 rounded-full whitespace-nowrap transition-all flex items-center gap-1 text-[11px]"
            >
              <DollarSign className="w-3 h-3 text-emerald-400" />
              Nómina
            </button>

            <button
              onClick={() => processQuery('¿Qué cuentas y perfiles libres tenemos disponibles en stock ahora?')}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/60 rounded-full whitespace-nowrap transition-all flex items-center gap-1 text-[11px]"
            >
              <TrendingUp className="w-3 h-3 text-indigo-400" />
              Stock libre
            </button>
          </div>

          {/* Attached Images Preview Strip */}
          {attachedImages.length > 0 && (
            <div className="px-3 py-2 bg-slate-900/95 border-t border-slate-800 flex items-center gap-2 overflow-x-auto">
              {attachedImages.map((img) => (
                <div key={img.id} className="relative shrink-0 group/att">
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    className="h-14 w-14 object-cover rounded-xl border border-indigo-500/50 bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => setAttachedImages(prev => prev.filter(i => i.id !== img.id))}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow"
                    title="Quitar imagen"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <span className="text-[11px] text-slate-400 whitespace-nowrap">
                {attachedImages.length}/3 imagen{attachedImages.length > 1 ? 'es' : ''} lista{attachedImages.length > 1 ? 's' : ''}
              </span>
            </div>
          )}

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              processQuery(inputQuery);
            }}
            className="p-3 bg-slate-950 border-t border-slate-800 flex items-center gap-2 rounded-b-2xl"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleAddImageFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isTyping || attachedImages.length >= 3}
              className="p-2.5 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/80 rounded-xl disabled:opacity-40 transition-all"
              title="Adjuntar imagen (o pega con Ctrl+V)"
            >
              <ImageIcon className="w-4 h-4" />
            </button>
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder="Escribe tu consulta o pega una imagen (Ctrl+V)..."
              className="flex-1 bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
            />
            <button
              type="submit"
              disabled={(!inputQuery.trim() && attachedImages.length === 0) || isTyping}
              className="p-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl disabled:opacity-40 transition-all shadow-md"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
