import React from 'react';
import { Play, Sparkles } from 'lucide-react';

interface HeroProps {
  onRandomCombo: () => void;
}

export function Hero({ onRandomCombo }: HeroProps) {
  const scrollToPlatforms = () => {
    const platformsSection = document.getElementById('platforms-section');
    if (platformsSection) {
      platformsSection.scrollIntoView({ 
        behavior: 'smooth', 
        block: 'start' 
      });
    }
  };
  
  return (
    <div className="relative bg-brand-primary dark:bg-gray-800 text-white">
      <div className="absolute inset-0">
        <img
          src="https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?auto=format&fit=crop&q=80"
          alt="Streaming Background"
          className="w-full h-full object-cover opacity-20"
        />
      </div>
      
      <div className="relative max-w-7xl mx-auto px-4 py-20 sm:py-24 sm:px-6 lg:px-8">
        <div className="text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 text-xs sm:text-sm font-bold text-white mb-6">
            <Sparkles className="h-4 w-4 text-emerald-300" />
            <span>Entrega inmediata por WhatsApp · +2.000 clientes atendidos</span>
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
            Todas tus suscripciones al precio justo
          </h1>
          <p className="mt-5 text-lg sm:text-xl max-w-3xl mx-auto text-white/90">
            Streaming, IA y productividad con entrega rápida, soporte real y garantía durante todo tu mes.
          </p>
          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <button
              onClick={scrollToPlatforms}
              data-track-name="Hero: Explorar plataformas"
              className="w-full sm:w-auto inline-flex items-center justify-center px-8 py-4 rounded-xl text-base sm:text-lg font-extrabold text-white bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] transition-all shadow-2xl shadow-emerald-950/50 ring-2 ring-emerald-300/50 hover:scale-[1.03] gap-2"
            >
              <Play className="h-5 w-5 fill-current" />
              Ver planes y precios
            </button>

            <button
              onClick={onRandomCombo}
              data-track-name="Hero: Ver Combo Recomendado"
              data-track-event="click_buy_plan"
              className="w-full sm:w-auto inline-flex items-center justify-center px-7 py-4 rounded-xl text-base font-bold text-white bg-white/15 hover:bg-white/25 backdrop-blur-sm border-2 border-white/60 active:scale-[0.98] transition-all shadow-lg hover:scale-[1.02] gap-2"
            >
              <Sparkles className="h-5 w-5 text-amber-300" />
              Armar Combo Recomendado
            </button>
          </div>
          <p className="mt-5 text-xs sm:text-sm text-white/80 font-medium">
            Sin contratos · Pagos por Nequi, Bancolombia y Bre-B · Soporte humano real
          </p>
        </div>
      </div>
    </div>
  );
}