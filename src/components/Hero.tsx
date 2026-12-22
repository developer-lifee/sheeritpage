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
      
      <div className="relative max-w-7xl mx-auto px-4 py-24 sm:px-6 lg:px-8">
        <div className="text-center">
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
            Todas tus suscripciones al precio justo
          </h1>
          <p className="mt-6 text-xl max-w-3xl mx-auto opacity-90">
            Democratizamos el acceso a tus plataformas favoritas de entretenimiento y productividad. Paga el precio justo por lo que usas y arma tu combinación ideal.
          </p>
          <div className="mt-10 space-y-4 sm:space-y-0 sm:space-x-4 sm:flex sm:justify-center">
            <button 
              onClick={scrollToPlatforms}
              data-track-name="Hero: Explorar plataformas"
              className="inline-flex items-center justify-center px-7 py-3.5 border border-transparent text-base font-bold rounded-xl text-brand-primary bg-white hover:bg-gray-50 dark:bg-gray-900 dark:hover:bg-gray-800 transition-all shadow-xl hover:scale-[1.02]"
            >
              <Play className="h-5 w-5 mr-2" />
              Explorar plataformas
            </button>
            
            {/* Generate recommended combo based on high stock */}
            <button
              onClick={onRandomCombo}
              data-track-name="Hero: Ver Combo Recomendado"
              data-track-event="click_buy_plan"
              className="inline-flex items-center justify-center px-7 py-3.5 border border-transparent text-base font-extrabold rounded-xl text-white bg-emerald-500 hover:bg-emerald-600 transition-all shadow-xl shadow-emerald-900/30 hover:scale-[1.02] gap-2"
            >
              <Sparkles className="h-5 w-5" />
              Ver Combo Recomendado 🔥
            </button>
          </div>
          <p className="mt-4 text-xs sm:text-sm text-white/80">
            Entrega inmediata por WhatsApp · Garantía total · Sin contratos
          </p>
        </div>
      </div>
    </div>
  );
}