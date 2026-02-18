import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart, MessageCircle, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';

function Landing() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen relative overflow-hidden" style={{ backgroundColor: '#F4FBF9' }}>
      {/* Gradient Background */}
      <div className="absolute inset-0 z-0">
        <div 
          className="absolute inset-0 opacity-30"
          style={{ 
            background: 'radial-gradient(ellipse at top right, rgba(121, 198, 182, 0.4) 0%, transparent 50%), radial-gradient(ellipse at bottom left, rgba(31, 90, 78, 0.2) 0%, transparent 50%)'
          }}
        />
      </div>

      {/* Content */}
      <div className="relative z-10 container max-w-7xl mx-auto px-6 md:px-12 lg:px-24 py-16 md:py-24">
        {/* Header with Logo */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex justify-center mb-12"
        >
          <img 
            src="/logos/atlas-logo.png" 
            alt="ATLAS AI" 
            className="h-16 md:h-20"
            data-testid="atlas-logo-landing"
          />
        </motion.div>

        {/* Hero */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="text-center max-w-2xl mx-auto"
        >
          <h1 
            className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-tight mb-6" 
            style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}
          >
            Create AI Personas of People You Know
          </h1>
          <p 
            className="text-base md:text-lg leading-relaxed mb-8" 
            style={{ color: '#1F5A4E' }}
          >
            Upload a photo, describe their personality, and chat with an AI that responds just like them. Keep memories alive through meaningful conversation.
          </p>
          <Button
            data-testid="get-started-btn"
            onClick={() => navigate('/auth')}
            className="rounded-full px-8 py-6 text-lg font-medium shadow-lg transition-all duration-300 hover:shadow-xl hover:-translate-y-0.5"
            style={{ 
              background: 'linear-gradient(135deg, #79C6B6 0%, #5FAF9F 50%, #1F5A4E 100%)',
              color: 'white' 
            }}
          >
            Get Started
          </Button>
        </motion.div>

        {/* Features */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2, delay: 0.3 }}
          className="mt-24 grid md:grid-cols-3 gap-8 md:gap-12"
        >
          <FeatureCard
            icon={<Heart size={28} />}
            title="Personal Profiles"
            description="Create detailed profiles with photos and personality descriptions for friends, family, or anyone you want to remember."
          />
          <FeatureCard
            icon={<MessageCircle size={28} />}
            title="Natural Conversations"
            description="Chat with AI that adopts the unique voice and style of the person you've described."
          />
          <FeatureCard
            icon={<Shield size={28} />}
            title="Private & Secure"
            description="Your conversations and memories stay completely private and protected."
          />
        </motion.div>
      </div>
    </div>
  );
}

function FeatureCard({ icon, title, description }) {
  return (
    <div
      className="glass hover:shadow-lg transition-all duration-500 p-8 flex flex-col items-center text-center group rounded-2xl"
    >
      <div 
        className="mb-4 p-3 rounded-full transition-colors duration-300" 
        style={{ backgroundColor: 'rgba(95, 175, 159, 0.15)', color: '#5FAF9F' }}
      >
        {icon}
      </div>
      <h3 
        className="text-xl md:text-2xl font-medium mb-3" 
        style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}
      >
        {title}
      </h3>
      <p className="text-sm leading-relaxed" style={{ color: '#1F5A4E' }}>
        {description}
      </p>
    </div>
  );
}

export default Landing;
