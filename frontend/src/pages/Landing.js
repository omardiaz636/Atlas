import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart, MessageCircle, Cloud, Leaf } from 'lucide-react';
import { Button } from '@/components/ui/button';

function Landing() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen relative overflow-hidden" style={{ backgroundColor: '#FAF9F6' }}>
      {/* Hero Background */}
      <div className="absolute inset-0 z-0">
        <img
          src="https://images.unsplash.com/photo-1763303867325-d018155c56c9?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMzl8MHwxfHNlYXJjaHwxfHxzZXJlbmUlMjBsYW5kc2NhcGUlMjBzb2Z0JTIwbGlnaHQlMjBuYXR1cmUlMjBjYWxtaW5nfGVufDB8fHx8MTc3MDA1OTQwMXww&ixlib=rb-4.1.0&q=85"
          alt="Serene landscape"
          className="w-full h-full object-cover opacity-20"
        />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgba(250, 249, 246, 0) 0%, #FAF9F6 100%)' }}></div>
      </div>

      {/* Content */}
      <div className="relative z-10 container max-w-7xl mx-auto px-6 md:px-12 lg:px-24 py-24 md:py-32">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="text-center max-w-2xl mx-auto"
        >
          <div className="mb-6 flex justify-center">
            <div className="p-4 rounded-full" style={{ backgroundColor: 'rgba(93, 123, 111, 0.1)' }}>
              <Leaf size={48} style={{ color: '#5D7B6F' }} />
            </div>
          </div>
          <h1 className="text-5xl md:text-7xl font-light tracking-tight leading-tight mb-6" style={{ color: '#2D3748' }}>
            Ethereal Connection
          </h1>
          <p className="text-lg md:text-xl leading-relaxed mb-8" style={{ color: '#64748B' }}>
            A sacred space to reconnect with those who have passed. Share memories, find comfort, and keep their spirit alive through meaningful conversation.
          </p>
          <Button
            data-testid="get-started-btn"
            onClick={() => navigate('/auth')}
            className="rounded-full px-8 py-6 text-lg font-medium shadow-sm transition-all duration-300 hover:shadow-md hover:-translate-y-0.5"
            style={{ backgroundColor: '#5D7B6F', color: 'white' }}
          >
            Begin Your Journey
          </Button>
        </motion.div>

        {/* Features */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2, delay: 0.3 }}
          className="mt-32 grid md:grid-cols-3 gap-8 md:gap-12"
        >
          <FeatureCard
            icon={<Heart size={32} />}
            title="Empathetic Presence"
            description="Experience conversations filled with warmth, understanding, and the emotional depth of your loved one."
          />
          <FeatureCard
            icon={<MessageCircle size={32} />}
            title="Personal Memories"
            description="Share a photo and let AI help recreate the unique voice and personality you remember."
          />
          <FeatureCard
            icon={<Cloud size={32} />}
            title="Sacred Privacy"
            description="Your conversations remain private and secure, creating a safe space for healing and remembrance."
          />
        </motion.div>
      </div>
    </div>
  );
}

function FeatureCard({ icon, title, description }) {
  return (
    <div
      className="bg-white border shadow-sm hover:shadow-md transition-all duration-500 p-8 flex flex-col items-center text-center group rounded-xl"
      style={{ borderColor: 'rgba(226, 232, 240, 0.4)' }}
    >
      <div className="mb-4 p-3 rounded-full transition-colors duration-300" style={{ backgroundColor: 'rgba(143, 169, 188, 0.1)', color: '#8FA9BC' }}>
        {icon}
      </div>
      <h3 className="text-2xl md:text-3xl font-medium mb-3" style={{ color: '#2D3748' }}>
        {title}
      </h3>
      <p className="text-base leading-relaxed" style={{ color: 'rgba(45, 55, 72, 0.8)' }}>
        {description}
      </p>
    </div>
  );
}

export default Landing;