import React, { useState, useRef, useEffect } from 'react';
import { useWhatsAppContact } from '../hooks/useWhatsAppContact';
import { CustomerFormModal } from './CustomerFormModal';
import { 
  X, Mic, MicOff, Send, Sparkles, CheckCheck, 
  MessageSquare, Heart, Clock, Film, Briefcase, ChevronRight, 
  RefreshCw, ArrowLeft, ShieldCheck, Zap, ArrowRight, CornerDownLeft,
  QrCode, CreditCard, ExternalLink, Smartphone, Check, Copy
} from 'lucide-react';

const PAREJA_GOLDEN_RULES = [
  'Pausar y avisarme ante peleas / reclamos / urgencias',
  'Cero promesas (no confirmar citas, horas ni dinero)',
  'Mensajes cortos y naturales (anti-complacencia)'
];

const REPLY_DELAY_OPTIONS: { id: string; label: string; desc: string; demoMinMs: number; demoMaxMs: number }[] = [
  { id: 'rapido', label: '⚡ Rápido', desc: '3–8 s', demoMinMs: 600, demoMaxMs: 1200 },
  { id: 'natural', label: '🙂 Natural', desc: '15–45 s', demoMinMs: 1800, demoMaxMs: 3200 },
  { id: 'relajado', label: '🕐 Relajado', desc: '1–3 min', demoMinMs: 2800, demoMaxMs: 4500 },
  { id: 'aleatorio', label: '🎲 Aleatorio', desc: '10 s – 2 min', demoMinMs: 1200, demoMaxMs: 4200 }
];

const RELATIONSHIP_STAGES: { id: string; label: string; desc: string; promptRule: string }[] = [
  {
    id: 'conociendose',
    label: '🌱 Conociéndose',
    desc: 'Sin apodos intensos aún',
    promptRule: 'Fase de la relación: apenas se están conociendo. NO digas "amor", "te amo" ni apodos intensos. Usa su nombre si hace falta y mantén un tono natural, cercano, amable y relajado.'
  },
  {
    id: 'casi_algo',
    label: '✨ Saliendo / Casi algo',
    desc: 'A veces apodo, sin exagerar',
    promptRule: 'Fase de la relación: están saliendo / casi algo. Hay cariño y confianza, pero usa apodos cariñosos solo de forma ocasional (a veces sí, a veces no) sin exagerar ni decir "te amo".'
  },
  {
    id: 'novios',
    label: '❤️ Novios / Pareja',
    desc: 'Cariño abierto y confianza',
    promptRule: 'Fase de la relación: novios / pareja estable. Habla con cariño abierto, confianza total, naturalidad y afecto real (apodos y planes juntos).'
  },
  {
    id: 'larga',
    label: '💍 Larga relación / Convivencia',
    desc: 'Práctico, cercano y afectuoso',
    promptRule: 'Fase de la relación: larga relación / convivencia. Combina afecto natural y confianza total con mensajes prácticos para planes, casa y día a día.'
  }
];

interface PersonaConfig {
  phone?: string;
  name: string;
  type: 'negocio' | 'pareja' | 'recordatorios' | 'cine';
  instructions: string;
  tone: string;
}

interface Message {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  time: string;
}

interface WhatsAppBotSimulatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPlan?: (planName: string, price: string) => void;
  mode?: 'personal' | 'business';
}

const COUNTRY_CODES = [
  { code: '57', label: '🇨🇴 +57' },
  { code: '52', label: '🇲🇽 +52' },
  { code: '1', label: '🇺🇸 +1' },
  { code: '34', label: '🇪🇸 +34' },
  { code: '51', label: '🇵🇪 +51' },
  { code: '54', label: '🇦🇷 +54' },
  { code: '56', label: '🇨🇱 +56' },
  { code: '58', label: '🇻🇪 +58' },
  { code: '', label: '🌍 Otro' }
];

export const WhatsAppBotSimulatorModal: React.FC<WhatsAppBotSimulatorModalProps> = ({
  isOpen,
  onClose,
  onSelectPlan,
  mode = 'personal'
}) => {
  const { getWaLink, getFormattedPhone } = useWhatsAppContact();
  const isBusiness = mode === 'business';
  const planPriceNum = isBusiness ? 60000 : 10000;
  const planPriceStr = isBusiness ? '$60.000 COP' : '$10.000 COP';
  const planShortPrice = isBusiness ? '$60.000/mes' : '$10.000/mes';
  const planDisplayName = isBusiness ? 'Plan Negocio Esencial' : 'Plan Personal Esencial';

  // Estados generales: 'interview' | 'chat'
  const [step, setStep] = useState<'interview' | 'chat'>('interview');
  const [showLinkingModal, setShowLinkingModal] = useState(false);
  const [showCustomerFormModal, setShowCustomerFormModal] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>(['Tratar de tú y con amabilidad']);
  const [relationshipStage, setRelationshipStage] = useState<string>('conociendose');
  const [replyDelay, setReplyDelay] = useState<string>('natural');
  const [countryCode, setCountryCode] = useState<string>('57');
  
  // Preguntas Typeform: 1 -> 2 -> 3 -> 4
  const [currentQuestion, setCurrentQuestion] = useState<number>(1);
  const totalQuestions = 4;
  
  // Configuración de la Persona: name inicia COMPLETAMENTE VACÍO
  const [persona, setPersona] = useState<PersonaConfig>({
    name: '',
    type: 'negocio',
    instructions: '',
    tone: 'Amable y cercano'
  });

  // Grabación de audio
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Estado del Chat
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [remainingMessages, setRemainingMessages] = useState<number>(20);
  const [chatExportInfo, setChatExportInfo] = useState<string | null>(null);
  const [phoneMessageSent, setPhoneMessageSent] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping]);

  useEffect(() => {
    if (isRecording) {
      setRecordingSeconds(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds(s => s + 1);
      }, 1000);
    } else {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    }
    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    };
  }, [isRecording]);

  if (!isOpen) return null;

  const cleanPhoneDigits = (persona.phone || '').replace(/\D/g, '');
  const getFullPhone = () => {
    if (!cleanPhoneDigits) return '';
    if (
      persona.phone?.trim().startsWith('+') ||
      (countryCode && cleanPhoneDigits.startsWith(countryCode) && cleanPhoneDigits.length > 10)
    ) {
      return cleanPhoneDigits;
    }
    return `${countryCode}${cleanPhoneDigits}`;
  };

  // Grabación de audio
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await handleAudioUpload(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
    } catch (err) {
      console.warn("No se pudo acceder al micrófono:", err);
      alert("No se pudo acceder al micrófono. Puedes escribir las instrucciones en el recuadro.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleAudioUpload = async (audioBlob: Blob) => {
    setIsTranscribing(true);
    try {
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);
      reader.onloadend = async () => {
        const base64Audio = reader.result as string;
        const res = await fetch('/api/public/bot-demo/transcribe-audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ audioBase64: base64Audio, mimeType: 'audio/webm' })
        });
        const data = await res.json();
        if (data.success && data.text) {
          setPersona(prev => ({
            ...prev,
            instructions: prev.instructions ? `${prev.instructions} ${data.text}` : data.text
          }));
        }
        setIsTranscribing(false);
      };
    } catch (e) {
      console.error("Error transcribiendo audio:", e);
      setIsTranscribing(false);
    }
  };

  // Extractor local de .txt dentro de un .zip (exportación nativa de WhatsApp en iPhone/Android, 100% en navegador)
  const extractChatTextFromZip = async (file: File): Promise<string> => {
    const buf = await file.arrayBuffer();
    const view = new DataView(buf);
    const bytes = new Uint8Array(buf);
    const decoder = new TextDecoder('utf-8');

    // Buscar el End of Central Directory (EOCD: 0x06054b50) desde el final
    let eocdOffset = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) {
      throw new Error('No se encontró la estructura de archivo ZIP.');
    }

    const totalEntries = view.getUint16(eocdOffset + 10, true);
    let cdOffset = view.getUint32(eocdOffset + 16, true);

    let bestEntry: { method: number; compSize: number; localHeaderOffset: number; name: string } | null = null;
    for (let idx = 0; idx < totalEntries; idx++) {
      if (cdOffset + 46 > bytes.length || view.getUint32(cdOffset, true) !== 0x02014b50) break;
      const method = view.getUint16(cdOffset + 10, true);
      const compSize = view.getUint32(cdOffset + 20, true);
      const nameLen = view.getUint16(cdOffset + 28, true);
      const extraLen = view.getUint16(cdOffset + 30, true);
      const commentLen = view.getUint16(cdOffset + 32, true);
      const localHeaderOffset = view.getUint32(cdOffset + 42, true);
      const name = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
      cdOffset += 46 + nameLen + extraLen + commentLen;

      if (/\.txt$/i.test(name) && !name.includes('__MACOSX/')) {
        if (!bestEntry || /_chat\.txt$/i.test(name)) {
          bestEntry = { method, compSize, localHeaderOffset, name };
          if (/_chat\.txt$/i.test(name)) break;
        }
      }
    }

    if (!bestEntry) {
      throw new Error('El .zip no contiene ningún archivo .txt de chat de WhatsApp.');
    }

    const lh = bestEntry.localHeaderOffset;
    if (view.getUint32(lh, true) !== 0x04034b50) {
      throw new Error('Encabezado ZIP inválido.');
    }
    const lhNameLen = view.getUint16(lh + 26, true);
    const lhExtraLen = view.getUint16(lh + 28, true);
    const dataStart = lh + 30 + lhNameLen + lhExtraLen;
    const compData = bytes.subarray(dataStart, dataStart + bestEntry.compSize);

    if (bestEntry.method === 0) {
      return decoder.decode(compData);
    }
    if (bestEntry.method === 8) {
      if (typeof DecompressionStream === 'undefined') {
        throw new Error('Tu navegador no soporta descomprimir .zip automáticamente. Actualízalo o sube el archivo .txt.');
      }
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      writer.write(compData);
      writer.close();
      const rawBuf = await new Response(ds.readable).arrayBuffer();
      return decoder.decode(rawBuf);
    }
    throw new Error(`Método de compresión ZIP no soportado (${bestEntry.method}).`);
  };

  // Analizador local (100% en navegador) de exportación de chat de WhatsApp (.zip o .txt)
  const handleChatExportUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const isZip = /\.zip$/i.test(file.name) || file.type.includes('zip');
      const text = isZip ? await extractChatTextFromZip(file) : await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && !/omitió multimedia|media omitted|imagen omitida|audio omitido|cifrado de extremo a extremo|end-to-end encrypted/i.test(l));

      // Extraer mensajes reales "Autor: mensaje" (soporta formato iPhone [dd/mm/yy, hh:mm] y Android dd/mm/yy hh:mm -)
      const parsed: string[] = [];
      for (const l of lines) {
        const cleanLine = l.replace(/^[\u200e\u200f\ufeff]+/, '');
        const match = cleanLine.match(/^\[?\d{1,2}\/\d{1,2}\/\d{2,4}[^\]]*\]?\s*[-–]?\s*[^:]+:\s*(.+)$/);
        const body = match ? match[1].trim() : '';
        if (body && body.length >= 4 && body.length <= 160 && !/^https?:\/\//i.test(body)) {
          parsed.push(body);
        }
      }
      if (parsed.length === 0) {
        setChatExportInfo(`No se detectaron mensajes válidos en ${isZip ? 'el .zip' : 'el .txt'}.`);
        return;
      }
      const recent = parsed.slice(-80);
      const avgLen = Math.round(recent.reduce((acc, m) => acc + m.length, 0) / recent.length);
      const usesEmojis = recent.some((m) => /[\u{1F300}-\u{1FAFF}]/u.test(m));
      const samples = recent
        .filter((m) => m.length >= 12 && m.length <= 95)
        .slice(-5)
        .map((s) => `"${s}"`)
        .join(' | ');
      const styleBlock = `\n[Estilo real extraído de chat exportado: ~${avgLen} caracteres por msj, ${usesEmojis ? 'usa emojis moderados' : 'tono sobrio sin emojis'}. Imita este ritmo y naturalidad. Ejemplos reales: ${samples}]`;
      setPersona((prev) => ({
        ...prev,
        instructions: `${prev.instructions.trim()}${styleBlock}`.trim()
      }));
      setChatExportInfo(`✅ Estilo aprendido desde ${parsed.length} mensajes (${isZip ? 'extraído del .zip' : '.txt'}, solo en tu navegador).`);
    } catch (err: any) {
      setChatExportInfo(err?.message || 'No se pudo leer el archivo .zip/.txt.');
    } finally {
      e.target.value = '';
    }
  };

  // Iniciar la simulación de chat (skipPhone = prueba rápida de 3 mensajes sin dejar número)
  const startChatSimulation = async (skipPhone = false) => {
    const finalName = persona.name.trim();
    if (!finalName) return;

    const fullPhone = skipPhone ? '' : getFullPhone();
    const initialRemaining = skipPhone ? 3 : 20;
    setRemainingMessages(initialRemaining);

    // Guardar lead y enviar mensaje de WhatsApp en vivo solo si dejó teléfono
    if (!skipPhone && fullPhone) {
      try {
        const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
        fetch(`${apiUrl}/api/public/bot-demo/save-lead`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: fullPhone,
            countryCode,
            name: finalName,
            type: persona.type,
            instructions: persona.instructions || 'Sin instrucciones adicionales',
            remaining: 20
          })
        })
        .then(r => r.json())
        .then(data => {
          if (data.whatsappSent) {
            setPhoneMessageSent(true);
          }
        })
        .catch(err => console.warn('Lead save background note:', err));
      } catch (e) {
        // Ignorar fallo no bloqueante
      }
    }

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    let greeting = "¡Hola! Estoy listo para ayudarte. Escríbeme cualquier consulta para probar cómo respondería tu bot.";
    
    if (persona.type === 'pareja') {
      if (relationshipStage === 'conociendose') {
        greeting = `Hola ${finalName} 🙂 Ahorita estoy un poco ocupado, apenas me desocupe te escribo bien.`;
      } else if (relationshipStage === 'casi_algo') {
        greeting = `Hey ${finalName}, ando un poco ocupado ahorita pero ya te leo en un rato 😊`;
      } else if (relationshipStage === 'larga') {
        greeting = `Hola, ando ocupado en este momento. Si es urgente me avisas y si no te escribo apenas salga.`;
      } else {
        greeting = `Hola amor, estoy un poco ocupado ahorita pero apenas salga te escribo con calma.`;
      }
    } else if (persona.type === 'recordatorios') {
      greeting = "¡Hola! ⏰ Soy tu asistente personal de WhatsApp. ¿Qué tarea, cobro o cita quieres que agende o te recuerde?";
    } else if (persona.type === 'cine') {
      greeting = "¡Hola! 🎬 Tu recomendador de películas está listo. ¿Qué tipo de película o serie quieres ver hoy en Netflix o Max?";
    } else if (persona.type === 'negocio') {
      greeting = `¡Hola! Bienvenido a ${finalName}. ¿En qué producto o servicio te gustaría que te asesoremos hoy?`;
    }

    setPersona(prev => ({ ...prev, name: finalName }));
    setMessages([
      {
        id: 'msg-init',
        sender: 'bot',
        text: greeting,
        time: now
      }
    ]);
    setStep('chat');
  };

  // Enviar mensaje al bot
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || isTyping) return;

    const userText = inputText.trim();
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    const userMsg: Message = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: userText,
      time: now
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setIsTyping(true);

    try {
      const historyPayload = messages.slice(-5).map(m => ({
        role: m.sender === 'user' ? 'user' : 'bot',
        text: m.text
      }));

      const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);

      const res = await fetch(`${apiUrl}/api/public/bot-demo/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: userText,
          personaConfig: {
            ...persona,
            instructions: (() => {
              const stageRule = persona.type === 'pareja'
                ? RELATIONSHIP_STAGES.find((s) => s.id === relationshipStage)?.promptRule || ''
                : '';
              const delayObj = REPLY_DELAY_OPTIONS.find((d) => d.id === replyDelay);
              const delayRule = delayObj ? `Ritmo de respuesta real deseado: ${delayObj.label} (${delayObj.desc})` : '';
              const parts = [
                persona.instructions,
                stageRule,
                delayRule,
                selectedTags.length > 0 ? `Reglas activas: ${selectedTags.join(' | ')}` : ''
              ].filter(Boolean);
              return parts.join('. ');
            })()
          },
          history: historyPayload,
          remaining: remainingMessages,
          userPhone: getFullPhone()
        })
      });
      clearTimeout(timeoutId);

      const data = await res.json();
      // Variación humana de tiempo en la demo (simulada de forma ágil para no hacer esperar minutos)
      const delayCfg = REPLY_DELAY_OPTIONS.find((d) => d.id === replyDelay) || REPLY_DELAY_OPTIONS[1];
      const waitMs = Math.floor(delayCfg.demoMinMs + Math.random() * (delayCfg.demoMaxMs - delayCfg.demoMinMs));
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      setIsTyping(false);

      if (data && data.success) {
        setRemainingMessages(data.remaining ?? Math.max(0, remainingMessages - 1));
        const botMsg: Message = {
          id: `bot-${Date.now()}`,
          sender: 'bot',
          text: data.reply,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        setMessages(prev => [...prev, botMsg]);
      } else {
        const errMsg: Message = {
          id: `bot-${Date.now()}`,
          sender: 'bot',
          text: data?.reply || "¡Hola! Con gusto te atiendo. ¿Deseas conocer más detalles de nuestros productos o servicios?",
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        setMessages(prev => [...prev, errMsg]);
      }
    } catch (err) {
      console.warn("Error en fetch chat, usando fallback suave:", err);
      setIsTyping(false);
      
      // Fallback amigable inmediato basado en el tipo de negocio
      let fallbackAnswer = "¡Hola! Con mucho gusto te asesoro. ¿Qué referencia o consulta puntual tienes?";
      if (persona.type === 'negocio') {
        fallbackAnswer = `¡Hola! En ${persona.name || 'nuestra tienda'} estamos para servirte. Cuéntame qué modelo o servicio te interesa y con gusto te damos precios.`;
      } else if (persona.type === 'pareja') {
        fallbackAnswer = "Hola! Ahorita estoy un poco ocupado(a), apenas me desocupe te escribo con calma.";
      }

      setRemainingMessages(prev => Math.max(0, prev - 1));
      setMessages(prev => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          sender: 'bot',
          text: fallbackAnswer,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    }
  };

  const handleOpenLinking = () => {
    setShowLinkingModal(true);
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleCheckoutWhatsAppAdvisor = () => {
    const msg = `¡Hola Sheerit! Probé el demo de mi bot "${persona.name || 'Mi Bot'}" (tel: ${getFullPhone()}). Quiero activar el ${planDisplayName} de ${planPriceStr}/mes y vincular mi sesión de WhatsApp.`;
    window.open(getWaLink(msg), '_blank');
  };

  const handleGoToClientLogin = () => {
    const cleanPhone = getFullPhone();
    window.location.href = `/servicios?phone=${cleanPhone}&vincular=whatsapp`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-xl h-[92vh] sm:h-[85vh] max-h-[720px] bg-white dark:bg-gray-900 rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-emerald-500/20">
        
        {/* HEADER DECORATIVO WHATSAPP */}
        <div className="px-5 py-3.5 bg-emerald-600 dark:bg-emerald-800 text-white flex items-center justify-between shrink-0 shadow-md">
          <div className="flex items-center gap-3">
            {step === 'chat' && (
              <button
                onClick={() => setStep('interview')}
                className="p-1 hover:bg-emerald-700 rounded-full transition-colors"
                title="Volver a configurar"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center font-bold text-lg shrink-0">
              {persona.type === 'pareja' ? '❤️' : persona.type === 'recordatorios' ? '⏰' : persona.type === 'cine' ? '🎬' : '💼'}
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base leading-tight">
                {step === 'interview'
                  ? 'Configura tu Bot de WhatsApp'
                  : persona.type === 'pareja'
                  ? `Tu clon → ${persona.name || 'tu pareja'}`
                  : (persona.name || 'Mi Bot')}
              </h3>
              <p className="text-xs text-emerald-100 flex items-center gap-1.5">
                {step === 'interview' 
                  ? `Pregunta ${currentQuestion} de ${totalQuestions}`
                  : persona.type === 'pareja'
                  ? (isTyping ? 'tu clon escribiendo...' : `Tú respondiendo a ${persona.name || 'tu pareja'}`)
                  : (isTyping ? 'escribiendo...' : 'en línea • Simulación activa')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {step === 'chat' && (
              <div className="px-2.5 py-1 rounded-full bg-emerald-800/80 text-[11px] font-bold tracking-wide">
                {remainingMessages} msgs gratis
              </div>
            )}
            <button 
              onClick={onClose}
              className="p-1.5 hover:bg-emerald-700 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* BARRA DE PROGRESO TYPEFORM */}
        {step === 'interview' && (
          <div className="w-full bg-emerald-950/20 h-1.5 shrink-0">
            <div 
              className="bg-emerald-500 h-1.5 transition-all duration-300"
              style={{ width: `${(currentQuestion / totalQuestions) * 100}%` }}
            />
          </div>
        )}

        {/* CUERPO: PASO 1 - TYPEFORM QUESTION FLOW */}
        {step === 'interview' && (
          <div className="flex-1 overflow-y-auto p-5 sm:p-8 flex flex-col justify-between">
            
            {/* PREGUNTA 1: ¿A quién quieres que le conteste? */}
            {currentQuestion === 1 && (
              <div className="space-y-6 animate-fadeIn my-auto">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold mb-3">
                    <Sparkles className="w-3.5 h-3.5" /> 1 → Propósito clave
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                    ¿A quién quieres que tu bot le conteste hoy?
                  </h2>
                  <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Selecciona a quién estará dirigido para que adaptemos su inteligencia y estilo:
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {[
                    {
                      key: 'A',
                      type: 'negocio',
                      title: 'Mis Clientes / Ventas',
                      desc: 'Precios, catálogos y resolver dudas 24/7 sin dejar a nadie en visto.',
                      icon: <Briefcase className="w-5 h-5 text-emerald-500" />
                    },
                    {
                      key: 'B',
                      type: 'pareja',
                      title: 'Mi Pareja / Novia',
                      desc: 'Modo cariñoso: responder con amor cuando ando ocupado o manejando.',
                      icon: <Heart className="w-5 h-5 text-pink-500" />
                    },
                    {
                      key: 'C',
                      type: 'recordatorios',
                      title: 'A mí mismo (Asistente & Alarmas)',
                      desc: 'Recordatorios de pagos, citas, tareas y apuntes rápidos por WhatsApp.',
                      icon: <Clock className="w-5 h-5 text-amber-500" />
                    },
                    {
                      key: 'D',
                      type: 'cine',
                      title: 'Amigos / Grupo (Cine & Streaming)',
                      desc: 'Recomendar qué ver en Netflix o Max según tu ánimo o el de tus amigos.',
                      icon: <Film className="w-5 h-5 text-purple-500" />
                    },
                    {
                      key: 'E',
                      type: 'negocio',
                      presetInstructions: 'Informa de forma breve y clara que estoy ausente / ocupado en este momento o que este número cambió temporalmente. Pide que escriban al número principal o dejen un mensaje corto si es urgente.',
                      title: 'Desvío / Ausencia temporal',
                      desc: 'Avisa si estás en reunión, manejando o que este número cambió al nuevo.',
                      icon: <RefreshCw className="w-5 h-5 text-cyan-500" />
                    }
                  ].map((item: any) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        // NO sobreescribimos name, se mantiene vacío para que el usuario deba escribirlo
                        setPersona(p => ({ 
                          ...p, 
                          type: item.type as any,
                          ...(item.presetInstructions ? { instructions: item.presetInstructions } : {})
                        }));
                        setSelectedTags(
                          item.key === 'A'
                            ? ['Tratar de tú y con amabilidad']
                            : item.type === 'pareja'
                            ? [...PAREJA_GOLDEN_RULES]
                            : []
                        );
                        setCurrentQuestion(2);
                      }}
                      className="group p-4 rounded-2xl border-2 text-left transition-all border-gray-200 dark:border-gray-800 hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 active:scale-[0.98] flex items-start gap-3.5"
                    >
                      <div className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-extrabold text-xs flex items-center justify-center border border-gray-200 dark:border-gray-700 group-hover:border-emerald-500 group-hover:bg-emerald-500 group-hover:text-white transition-colors shrink-0">
                        {item.key}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {item.icon}
                          <span className="font-bold text-sm text-gray-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                            {item.title}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 leading-snug">
                          {item.desc}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* PREGUNTA 2: Nombre del Bot o Negocio (COMPLETAMENTE VACÍO Y BLOQUEANTE) */}
            {currentQuestion === 2 && (
              <div className="space-y-6 animate-fadeIn my-auto">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold mb-3">
                    2 → Identidad
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                    {persona.type === 'pareja'
                      ? '¿Cómo se llama tu pareja (o cómo le dices)?'
                      : persona.type === 'recordatorios'
                      ? '¿Cómo quieres llamar a tu asistente?'
                      : persona.type === 'cine'
                      ? '¿Cómo quieres llamar a tu recomendador de cine?'
                      : '¿Cómo se llama tu bot o tu negocio?'}
                  </h2>
                  <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
                    {persona.type === 'pareja'
                      ? 'Escribe su nombre real o un apodo — si no le tienes apodo, basta con su nombre.'
                      : persona.type === 'recordatorios'
                      ? 'Dale un nombre fácil de recordar para tu asistente personal.'
                      : persona.type === 'cine'
                      ? 'Ponle un nombre a tu experto personal en películas y series.'
                      : 'Escribe el nombre de tu marca, tienda o asistente para continuar.'}
                  </p>
                </div>

                {persona.type === 'pareja' && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {['Mi Amor', 'Amor', 'Cielo', 'Sin apodo (escribir su nombre)'].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          if (chip.startsWith('Sin apodo')) {
                            setPersona({ ...persona, name: '' });
                          } else {
                            setPersona({ ...persona, name: chip });
                          }
                        }}
                        className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-pink-500/10 hover:bg-pink-500/20 border border-pink-500/30 text-pink-700 dark:text-pink-300 transition cursor-pointer"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}

                <div className="pt-2">
                  <input
                    type="text"
                    autoFocus
                    value={persona.name}
                    onChange={(e) => setPersona({ ...persona, name: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && persona.name.trim()) {
                        setCurrentQuestion(3);
                      }
                    }}
                    placeholder={
                      persona.type === 'negocio' ? "Escribe el nombre de tu negocio (ej. Pantalones, Mi Tienda...)" :
                      persona.type === 'pareja' ? "Su nombre real o apodo (ej. Andrea, Dani, Mi Amor...)" :
                      persona.type === 'recordatorios' ? "Escribe el nombre de tu asistente (ej. Asistente Juan...)" : "Escribe un nombre (ej. Cinefilo Sheerit...)"
                    }
                    className="w-full px-4 py-3.5 rounded-2xl border-2 border-emerald-500/50 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-base sm:text-lg focus:ring-4 focus:ring-emerald-500/20 outline-none transition-all shadow-inner"
                  />
                  {persona.type === 'pareja' && (
                    <div className="mt-4 space-y-2">
                      <label className="text-xs font-bold text-gray-700 dark:text-gray-300 block">
                        ¿En qué fase de la relación sienten que van?
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {RELATIONSHIP_STAGES.map((st) => {
                          const active = relationshipStage === st.id;
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => setRelationshipStage(st.id)}
                              className={`text-left px-3 py-2.5 rounded-xl border transition cursor-pointer ${
                                active
                                  ? 'bg-pink-500/15 border-pink-500 text-pink-900 dark:text-pink-200 ring-2 ring-pink-500/20'
                                  : 'bg-white dark:bg-gray-800/70 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-pink-400/60'
                              }`}
                            >
                              <div className="text-xs font-bold">{st.label}</div>
                              <div className="text-[11px] opacity-80">{st.desc}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-2 flex items-center gap-1">
                    {persona.name.trim() ? (
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                        <CornerDownLeft className="w-3.5 h-3.5" /> Presiona Continuar o Enter para avanzar
                      </span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400 font-medium">
                        * Debes escribir un nombre para poder continuar
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-4">
                  <button
                    type="button"
                    onClick={() => setCurrentQuestion(1)}
                    className="px-4 py-2.5 text-xs font-bold text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 transition-colors flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" /> Atrás
                  </button>

                  <button
                    type="button"
                    disabled={!persona.name.trim()}
                    onClick={() => setCurrentQuestion(3)}
                    className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold rounded-xl text-xs sm:text-sm transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    Continuar <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* PREGUNTA 3: Instrucciones y Nota de Voz */}
            {currentQuestion === 3 && (
              <div className="space-y-5 animate-fadeIn my-auto">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold mb-3">
                    3 → Personalidad e Instrucciones
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                    ¿Qué debe saber tu bot para responder como tú quieres?
                  </h2>
                  <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Cuéntale en tus palabras qué vendes, cómo debe hablar o qué no debe decir:
                  </p>
                </div>

                <div className="space-y-3">
                  {/* Plantillas rápidas en 1 clic */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 block">
                      Plantillas rápidas en 1 clic (edítalas a tu gusto):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(persona.type === 'pareja'
                        ? [
                            {
                              label: '💬 Hablar como yo',
                              text: 'Responde en base a cómo hemos hablado en nuestro chat, con mi mismo tono natural, cercano y sin sonar robótico.'
                            },
                            {
                              label: '🤫 Modo reunión / ocupado',
                              text: 'Di con cariño que estoy en reunión u ocupado en este momento pero que apenas salga le respondo con calma. Si es urgente, que me deje un audio corto.'
                            },
                            {
                              label: '❤️ Detallista y cariñoso',
                              text: 'Responde con ternura, interés genuino en cómo estuvo su día y recuerda planes o fechas importantes que mencionemos.'
                            },
                            {
                              label: '😅 Corto y natural',
                              text: 'Mantén mensajes cortos, casuales y reales, como un WhatsApp normal entre pareja, sin párrafos largos ni frases de robot.'
                            }
                          ]
                        : persona.type === 'recordatorios'
                        ? [
                            {
                              label: '💳 Pagos y facturas',
                              text: 'Avísame de pagos de servicios, tarjetas y facturas próximas. Pídeme confirmar fecha límite y monto.'
                            },
                            {
                              label: '🩺 Citas médicas',
                              text: 'Ayúdame a recordar citas médicas, exámenes y medicamentos. Confirma siempre fecha, hora y lugar.'
                            },
                            {
                              label: '✅ Tareas del día',
                              text: 'Organiza mis pendientes del día por prioridad en mensajes cortos y claros.'
                            }
                          ]
                        : [
                            {
                              label: '👕 Tienda ropa',
                              text: 'Vendemos ropa y accesorios con envío nacional y pago contra entrega o Nequi. Precios desde $50.000 COP. Pide talla, ciudad y color para cerrar el pedido.'
                            },
                            {
                              label: '💪 Suplementos',
                              text: 'Vendemos suplementos deportivos originales con envío rápido. Aceptamos Nequi, Bancolombia y contra entrega. Pregunta objetivo del cliente y recomienda producto.'
                            },
                            {
                              label: '🔒 Seguridad / Servicios',
                              text: 'Ofrecemos cámaras, alarmas y control de acceso con instalación profesional. Pide ciudad y cantidad de puntos para cotizar de inmediato.'
                            },
                            {
                              label: '📲 Desvío de número',
                              text: 'Informa amablemente que este número de WhatsApp está fuera de servicio temporalmente y que nos escriban al nuevo número principal para atención inmediata.'
                            }
                          ]
                      ).map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          onClick={() => setPersona((p) => ({ ...p, instructions: tpl.text }))}
                          className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 transition cursor-pointer"
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <textarea
                    rows={4}
                    value={persona.instructions}
                    onChange={(e) => setPersona({ ...persona, instructions: e.target.value })}
                    placeholder={
                      persona.type === 'negocio' 
                        ? `Ej: Vendemos ropa y accesorios en ${persona.name || 'nuestro negocio'}. Precios desde $50.000 COP. Pagos por Nequi y Bancolombia. Trata a la gente de tú y pide comprobante...`
                        : persona.type === 'pareja'
                        ? "Ej: Si me escriben, di que estoy en reunión importante pero que salgo a las 6pm para vernos. Responde con mucho amor..."
                        : persona.type === 'recordatorios'
                        ? "Ej: Ayúdame a agendar pagos, alarmas y reuniones. Confírmame siempre la hora exacta..."
                        : "Ej: Me gustan las películas de suspenso, drama y ciencia ficción en Netflix y Max..."
                    }
                    className="w-full p-4 rounded-2xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 outline-none resize-none leading-relaxed shadow-sm"
                  />

                  {/* Grabación de Audio con IA */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 p-3 bg-gray-50 dark:bg-gray-800/60 rounded-2xl border border-gray-200 dark:border-gray-700">
                    <div className="flex items-center gap-2">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        isRecording ? 'bg-red-500 text-white animate-ping' : 'bg-emerald-500/10 text-emerald-600'
                      }`}>
                        <Mic className="w-4 h-4" />
                      </div>
                      <div className="text-xs">
                        <span className="font-bold text-gray-800 dark:text-gray-200 block">
                          {isRecording ? `Grabando audio... 0:0${recordingSeconds}` : '¿Prefieres no escribir?'}
                        </span>
                        <span className="text-gray-500 text-[11px]">
                          {isRecording ? 'Habla con tranquilidad, transcribiremos con IA' : 'Graba un audio y lo transcribimos automáticamente'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={isRecording ? stopRecording : startRecording}
                      disabled={isTranscribing}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm ${
                        isRecording
                          ? 'bg-red-500 hover:bg-red-600 text-white'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      {isTranscribing ? (
                        <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Transcribiendo...</>
                      ) : isRecording ? (
                        <><MicOff className="w-3.5 h-3.5" /> Detener y Guardar</>
                      ) : (
                        <><Mic className="w-3.5 h-3.5" /> Grabar Nota de Voz</>
                      )}
                    </button>
                  </div>

                  {/* Exportación de chat de WhatsApp (.zip de iPhone o .txt) para imitar tono real */}
                  <div className="p-3 bg-indigo-50/70 dark:bg-indigo-950/30 rounded-2xl border border-indigo-200 dark:border-indigo-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="text-xs">
                      <span className="font-bold text-indigo-800 dark:text-indigo-200 block">
                        ¿Quieres que suene exactamente como tú?
                      </span>
                      <span className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80">
                        {chatExportInfo || 'Sube el .zip exportado directo de WhatsApp (iPhone/Android, sin descomprimir) o el .txt. Todo se analiza solo en tu navegador.'}
                      </span>
                    </div>
                    <label className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer text-center shrink-0">
                      Subir chat .zip / .txt
                      <input type="file" accept=".zip,.txt,application/zip,application/x-zip-compressed,text/plain" className="hidden" onChange={handleChatExportUpload} />
                    </label>
                  </div>

                  {/* Reglas de Estilo y Comportamiento (checks interactivos) */}
                  <div className="space-y-2 pt-1">
                    <label className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 block">
                      {persona.type === 'pareja'
                        ? '🛡️ Reglas de oro anti-peleas (actívalas o ajústalas como prefieras):'
                        : 'Estilo y reglas de atención (actívalas sin alterar tu descripción):'}
                    </label>
                    <div className={persona.type === 'pareja' ? 'grid grid-cols-1 gap-1.5' : 'flex flex-wrap gap-1.5'}>
                      {(persona.type === 'pareja'
                        ? [...PAREJA_GOLDEN_RULES, 'Usar emojis moderados con cariño']
                        : [
                            'Tratar de tú y con amabilidad',
                            'Precios y entrega inmediata',
                            'Pedir comprobante de pago',
                            'Responder corto y al grano'
                          ]
                      ).map((tag) => {
                        const isSelected = selectedTags.includes(tag);
                        return (
                          <label
                            key={tag}
                            onClick={(e) => {
                              e.preventDefault();
                              setSelectedTags(prev => 
                                isSelected ? prev.filter(t => t !== tag) : [...prev, tag]
                              );
                            }}
                            className={`px-3 py-2 rounded-xl text-[11px] font-bold transition-all flex items-center gap-2 cursor-pointer border ${
                              isSelected
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 border-gray-200 dark:border-gray-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              readOnly
                              className="w-3.5 h-3.5 accent-emerald-300 shrink-0 pointer-events-none"
                            />
                            <span className="flex-1">{tag}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Variación de tiempo de respuesta para que no suene instantáneo */}
                  <div className="space-y-1.5 pt-1">
                    <label className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 block">
                      ⏱️ Variación de tiempo para responder (evita respuestas instantáneas robóticas):
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {REPLY_DELAY_OPTIONS.map((opt) => {
                        const active = replyDelay === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setReplyDelay(opt.id)}
                            className={`px-2.5 py-2 rounded-xl border text-center transition cursor-pointer ${
                              active
                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                : 'bg-gray-50 dark:bg-gray-800/70 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-indigo-400'
                            }`}
                          >
                            <div className="text-[11px] font-bold">{opt.label}</div>
                            <div className="text-[10px] opacity-80">{opt.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCurrentQuestion(2)}
                    className="px-4 py-2.5 text-xs font-bold text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 transition-colors flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" /> Atrás
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCurrentQuestion(4)}
                      className="px-3.5 py-2.5 border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 font-bold rounded-xl text-xs transition-all cursor-pointer"
                    >
                      Vincular mi WhatsApp (20 msjs)
                    </button>
                    <button
                      type="button"
                      onClick={() => startChatSimulation(true)}
                      className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs sm:text-sm transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                    >
                      Probar bot ahora <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* PREGUNTA 4: Teléfono para 20 créditos & Envío a su WhatsApp Real */}
            {currentQuestion === 4 && (
              <div className="space-y-6 animate-fadeIn my-auto">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold mb-3">
                    4 → Activación en tu WhatsApp
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                    ¿A qué número de WhatsApp vincularemos tus 20 créditos?
                  </h2>
                  <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Te escribiremos a tu WhatsApp para que puedas probar a tu bot desde tu propio celular y en esta pantalla.
                  </p>
                </div>

                <div className="pt-2 space-y-3">
                  <div className="flex items-center rounded-2xl border-2 border-emerald-500/50 bg-white dark:bg-gray-800 focus-within:ring-4 focus-within:ring-emerald-500/20 transition-all shadow-inner overflow-hidden">
                    <select
                      aria-label="Código de país"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="pl-3 pr-2 py-3.5 bg-transparent text-xs sm:text-sm font-black text-gray-700 dark:text-gray-200 border-r border-gray-300 dark:border-gray-700 outline-none cursor-pointer shrink-0"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.label} value={c.code} className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="tel"
                      autoFocus
                      required
                      value={persona.phone || ''}
                      onChange={(e) => setPersona({ ...persona, phone: e.target.value.replace(/[^0-9+]/g, '') })}
                      placeholder={countryCode === '57' ? '310 123 4567' : 'Número de WhatsApp'}
                      className="w-full px-3.5 py-3.5 bg-transparent text-gray-900 dark:text-white text-base sm:text-lg outline-none font-mono font-bold"
                    />
                  </div>

                  {cleanPhoneDigits.length < 7 && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                      * Ingresa tu número real de WhatsApp (mínimo 7 dígitos) para habilitar "Iniciar Prueba (20 Mensajes Gratis)".
                    </p>
                  )}
                  
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 flex items-start gap-2.5">
                    <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-emerald-900 dark:text-emerald-200 leading-snug">
                      <strong>Prueba en vivo en tu celular:</strong> Nuestro bot te enviará un WhatsApp directo para que chatees con tu bot como si fuera un cliente real.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-4">
                  <button
                    type="button"
                    onClick={() => setCurrentQuestion(3)}
                    className="px-4 py-2.5 text-xs font-bold text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 transition-colors flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" /> Atrás
                  </button>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => startChatSimulation(true)}
                      className="px-4 py-3 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 font-bold rounded-2xl text-xs transition-all cursor-pointer"
                    >
                      Probar 3 msjs sin número
                    </button>
                    <button
                      type="button"
                      disabled={cleanPhoneDigits.length < 7}
                      onClick={() => startChatSimulation(false)}
                      className="px-6 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black rounded-2xl text-xs sm:text-sm transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer transform hover:-translate-y-0.5 active:scale-95"
                    >
                      <Sparkles className="w-4 h-4" /> Iniciar Prueba (20 Mensajes Gratis) →
                    </button>
                  </div>
                </div>
              </div>
            )}

          </div>
        )}

        {/* CUERPO: PASO 2 - CHAT SIMULADOR WHATSAPP */}
        {step === 'chat' && (
          <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#efeae2] dark:bg-[#0b141a] relative">
            
            {/* Fondo con marcas sutiles estilo WhatsApp */}
            <div className="absolute inset-0 opacity-[0.04] dark:opacity-[0.03] pointer-events-none bg-[radial-gradient(#000_1px,transparent_1px)] dark:bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]"></div>

            {/* Aviso Superior de Prueba con Botón de Vincular */}
            <div className="bg-amber-100 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-900/40 px-4 py-2 flex items-center justify-between text-[11px] text-amber-800 dark:text-amber-300 z-10">
              <span className="flex items-center gap-1 truncate mr-2">
                🔒 <strong>Simulación en vivo:</strong> Responde en web y a tu WhatsApp ({countryCode ? `+${countryCode} ` : '+'}{persona.phone || ''}).
              </span>
              <button
                onClick={handleOpenLinking}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-3 py-1 rounded-xl text-xs transition-all shadow-sm flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" /> Vincular a {planShortPrice}
              </button>
            </div>

            {/* Mensajes del Chat */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 relative z-10">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'} animate-fadeIn`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2 text-xs sm:text-sm shadow-sm relative ${
                      msg.sender === 'user'
                        ? 'bg-[#d9fdd3] dark:bg-[#005c4b] text-gray-900 dark:text-gray-100 rounded-tr-none'
                        : 'bg-white dark:bg-[#202c33] text-gray-900 dark:text-gray-100 rounded-tl-none border border-gray-100 dark:border-gray-800'
                    }`}
                  >
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                    <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-gray-500 dark:text-gray-400">
                      <span>{msg.time}</span>
                      {msg.sender === 'user' && (
                        <CheckCheck className="w-3.5 h-3.5 text-blue-500" />
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {isTyping && (
                <div className="flex justify-start animate-pulse">
                  <div className="bg-white dark:bg-[#202c33] rounded-2xl rounded-tl-none px-4 py-2.5 text-xs text-gray-500 dark:text-gray-400 shadow-sm border border-gray-100 dark:border-gray-800 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce"></span>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce [animation-delay:0.2s]"></span>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce [animation-delay:0.4s]"></span>
                    <span className="ml-1 text-[11px] font-medium">{persona.name} está respondiendo...</span>
                  </div>
                </div>
              )}

              <div ref={chatBottomRef} />
            </div>

            {/* Preguntas rápidas sugeridas al iniciar */}
            {messages.length <= 1 && !isTyping && (
              <div className="px-3 py-2 bg-[#f0f2f5]/90 dark:bg-[#1a252b] border-t border-gray-200 dark:border-gray-800 flex flex-wrap gap-1.5 relative z-10">
                {(persona.type === 'recordatorios'
                  ? ['Recuérdame pagar arriendo mañana 9 AM', 'Anota cita médica el viernes 3 PM', '¿Qué tareas tengo pendientes?']
                  : persona.type === 'pareja'
                  ? ['Amor ¿dónde estás?', '¿A qué hora sales hoy?', 'Llámame apenas te desocupes']
                  : ['Hola, ¿qué precios manejan?', '¿Hacen envíos y cómo pago?', 'Quiero hacer un pedido hoy']
                ).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setInputText(q)}
                    className="px-2.5 py-1 rounded-full bg-white dark:bg-[#202c33] border border-emerald-500/30 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {/* Input Bar Estilo WhatsApp */}
            <form 
              onSubmit={handleSendMessage}
              className="p-2 sm:p-3 bg-[#f0f2f5] dark:bg-[#202c33] border-t border-gray-200 dark:border-gray-800 flex items-center gap-2 relative z-10"
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={remainingMessages > 0 ? "Escribe un mensaje para probar al bot..." : "Límite de 20 mensajes completado"}
                disabled={remainingMessages <= 0 || isTyping}
                className="flex-1 px-4 py-2.5 rounded-2xl bg-white dark:bg-[#2a3942] text-gray-900 dark:text-white placeholder-gray-400 text-xs sm:text-sm outline-none focus:ring-1 focus:ring-emerald-500 border border-transparent shadow-sm"
              />

              <button
                type="submit"
                disabled={!inputText.trim() || isTyping || remainingMessages <= 0}
                className="p-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white transition-all shadow-md flex items-center justify-center cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>

            {/* Banner de Cierre / Conversión cuando quedan pocos mensajes o 0 */}
            {remainingMessages <= 5 && (
              <div className="bg-emerald-900 text-white p-3 flex flex-wrap items-center justify-between gap-2 z-20 shadow-lg">
                <div className="text-xs">
                  <strong>¿Te gustó cómo responde?</strong> Vincula tu WhatsApp oficial y genera tu QR.
                </div>
                <button
                  onClick={handleOpenLinking}
                  className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-bold rounded-xl text-xs transition-all shadow flex items-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" /> Vincular ({planPriceStr})
                </button>
              </div>
            )}

          </div>
        )}

        {/* MODAL SECUNDARIO: VINCULAR YA PARA PAGAR Y GENERAR QR */}
        {showLinkingModal && (
          <div className="absolute inset-0 z-30 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
            <div className="bg-white dark:bg-gray-800 rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-emerald-500/30 text-center relative space-y-4">
              <button 
                onClick={() => setShowLinkingModal(false)}
                className="absolute top-4 right-4 p-1 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mx-auto mb-2 shadow-inner">
                <QrCode className="w-7 h-7" />
              </div>

              <h3 className="text-xl font-black text-gray-950 dark:text-white">
                Vincular Bot a tu WhatsApp Oficial
              </h3>
              
              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                Tu bot <strong>"{persona.name || (isBusiness ? 'Mi Negocio' : 'Mi Asistente')}"</strong> está configurado con tus instrucciones. Con el <strong>{planDisplayName} ({planPriceStr}/mes)</strong> se enlazará a tu número de WhatsApp para responder 24/7.
              </p>

              <div className="p-3 bg-gray-50 dark:bg-gray-700/50 rounded-2xl border border-gray-200 dark:border-gray-600 text-left text-xs space-y-1.5 text-gray-700 dark:text-gray-300">
                <div className="flex justify-between font-bold">
                  <span>{planDisplayName}</span>
                  <span className="text-emerald-600 dark:text-emerald-400">{planPriceStr} / mes</span>
                </div>
                <div className="text-[11px] text-gray-500 dark:text-gray-400">
                  {isBusiness ? (
                    <>
                      • 500 Mensajes con IA al mes<br/>
                      • Detección de anuncios + Modo Semiautomático + Chats en Vivo<br/>
                      • Generación de código QR o código de 8 dígitos para conectar tu WhatsApp
                    </>
                  ) : (
                    <>
                      • 150 Mensajes con IA al mes (solo texto • 100% autoservicio)<br/>
                      • Recordatorios, mensajes programados y charlas aburridas<br/>
                      • Generación de código QR para conectar tu WhatsApp
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-3 pt-2">
                {/* Opción 1: Pago en línea directo con PSE, Nequi o Tarjeta */}
                <button
                  type="button"
                  onClick={() => setShowCustomerFormModal(true)}
                  className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 text-xs sm:text-sm cursor-pointer transform hover:-translate-y-0.5 active:scale-95"
                >
                  <CreditCard className="w-4 h-4" /> Pagar en Línea con PSE / Tarjeta / Nequi ({planPriceStr})
                </button>

                {/* Opción 2: Transferencia Bancaria Directa (Bre-V / Bancolombia) */}
                <div className="p-3.5 bg-gray-50 dark:bg-gray-800/80 rounded-2xl border border-gray-200 dark:border-gray-700 text-left space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-gray-800 dark:text-gray-200">
                    <span className="flex items-center gap-1.5">
                      ⚡ Transferencia Directa ({planPriceStr})
                    </span>
                    <span className="text-[10px] bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-bold">
                      Entrega Inmediata
                    </span>
                  </div>

                  {/* Llave Bre-V */}
                  <div className="flex items-center justify-between bg-white dark:bg-gray-700/60 p-2 rounded-xl border border-gray-200 dark:border-gray-600 text-xs">
                    <div>
                      <span className="text-[10px] text-gray-400 block">Llave Bre-V (Nequi / Daviplata / Bancos):</span>
                      <span className="font-mono font-bold text-gray-900 dark:text-white">0087387259</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('0087387259', 'brev')}
                      className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-600 hover:bg-emerald-50 text-gray-600 dark:text-gray-200 hover:text-emerald-600 transition-colors text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'brev' ? <><Check className="w-3.5 h-3.5 text-emerald-500" /> Copiado</> : <><Copy className="w-3.5 h-3.5" /> Copiar</>}
                    </button>
                  </div>

                  {/* Bancolombia Ahorros */}
                  <div className="flex items-center justify-between bg-white dark:bg-gray-700/60 p-2 rounded-xl border border-gray-200 dark:border-gray-600 text-xs">
                    <div>
                      <span className="text-[10px] text-gray-400 block">Bancolombia Ahorros:</span>
                      <span className="font-mono font-bold text-gray-900 dark:text-white">46772753713</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('46772753713', 'banco')}
                      className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-600 hover:bg-emerald-50 text-gray-600 dark:text-gray-200 hover:text-emerald-600 transition-colors text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'banco' ? <><Check className="w-3.5 h-3.5 text-emerald-500" /> Copiado</> : <><Copy className="w-3.5 h-3.5" /> Copiar</>}
                    </button>
                  </div>

                  <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight pt-1">
                    Envía tu comprobante de {planPriceStr} al WhatsApp del bot para activar la sesión de inmediato.
                  </p>
                </div>

                {/* Opción 3: Confirmar por WhatsApp */}
                <button
                  type="button"
                  onClick={handleCheckoutWhatsAppAdvisor}
                  className="w-full py-2.5 px-4 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 font-bold rounded-xl border border-emerald-200 dark:border-emerald-800 transition-all flex items-center justify-center gap-1.5 text-xs cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Enviar Comprobante por WhatsApp ({getFormattedPhone()})
                </button>

                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  🔒 El código QR de vinculación se generará automáticamente en tu sesión tras confirmar el pago de {planPriceStr}.
                </p>
              </div>
            </div>
          </div>
        )}

      </div>
      {showCustomerFormModal && (
        <CustomerFormModal
          onClose={() => setShowCustomerFormModal(false)}
          platformName={`${planDisplayName} WhatsApp IA (${persona.name || (isBusiness ? 'Mi Negocio' : 'Personal')})`}
          platformPrice={planPriceNum}
        />
      )}
    </div>
  );
};