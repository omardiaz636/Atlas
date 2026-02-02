import React, { useState, useEffect, useContext, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Send, Brain, Sparkles, Info, Settings, X, Check, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { AuthContext } from '@/App';
import axios from 'axios';
import { VoiceInput, VoiceOutput } from '@/components/VoiceComponents';

function AtlasChat() {
  const navigate = useNavigate();
  const { API, user } = useContext(AuthContext);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [emotionalState, setEmotionalState] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    fetchHistory();
    fetchRecommendations();
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/atlas/history`);
      setMessages(response.data);
    } catch (error) {
      console.error('Error fetching history:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRecommendations = async () => {
    try {
      const response = await axios.get(`${API}/atlas/recommendations`);
      setRecommendations(response.data);
    } catch (error) {
      console.error('Error fetching recommendations:', error);
    }
  };

  const handleRecommendationAction = async (recId, status) => {
    try {
      await axios.post(`${API}/atlas/recommendations/${recId}/action`, { status });
      setRecommendations(prev => prev.filter(r => r.id !== recId));
    } catch (error) {
      console.error('Error updating recommendation:', error);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!inputMessage.trim() || sending) return;

    const userMessage = inputMessage;
    setInputMessage('');
    setSending(true);

    // Add user message optimistically
    const tempUserMsg = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: userMessage,
      timestamp: new Date().toISOString()
    };
    setMessages(prev => [...prev, tempUserMsg]);

    try {
      const response = await axios.post(`${API}/atlas/chat`, {
        message: userMessage
      });

      setEmotionalState(response.data.emotional_state);

      // Add AI response
      const aiMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: response.data.message,
        timestamp: new Date().toISOString(),
        emotional_state: response.data.emotional_state,
        referenced_memories: response.data.referenced_memories,
        confidence_note: response.data.confidence_note
      };
      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Failed to send message. Please try again.');
      setMessages(prev => prev.filter(m => m.id !== tempUserMsg.id));
    } finally {
      setSending(false);
    }
  };

  const handleVoiceTranscript = (transcript) => {
    setInputMessage(prev => prev + ' ' + transcript);
  };

  // Auto-speak AI responses when voice is enabled
  useEffect(() => {
    if (voiceEnabled && messages.length > 0) {
      const lastMessage = messages[messages.length - 1];
      if (lastMessage.role === 'assistant' && window.atlasSpeak) {
        window.atlasSpeak(lastMessage.content);
      }
    }
  }, [messages, voiceEnabled]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#F5F7FA' }}>
        <p style={{ color: '#64748B' }}>Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: '#F5F7FA' }}>
      {/* Header */}
      <div className="border-b" style={{ borderColor: 'rgba(226, 232, 240, 0.6)', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
        <div className="container max-w-4xl mx-auto px-6 py-4">
          <div className="flex items-center gap-4">
            <Button
              data-testid="back-to-dashboard-btn"
              onClick={() => navigate('/dashboard')}
              variant="ghost"
              className="rounded-full p-2 text-white hover:bg-white/20"
            >
              <ArrowLeft size={20} />
            </Button>
            <div className="flex items-center gap-3 flex-1">
              <div className="p-2 rounded-full bg-white/20">
                <Brain size={24} className="text-white" />
              </div>
              <div>
                <h1 className="text-xl font-medium text-white">Atlas AI</h1>
                <p className="text-sm text-white/80">Your personal AI assistant</p>
              </div>
            </div>
            <Button
              data-testid="view-memories-btn"
              onClick={() => navigate('/atlas/memories')}
              variant="ghost"
              className="text-white hover:bg-white/20 rounded-full"
            >
              <Sparkles size={18} className="mr-2" />
              Memories
            </Button>
            <Button
              data-testid="atlas-settings-btn"
              onClick={() => navigate('/atlas/settings')}
              variant="ghost"
              className="text-white hover:bg-white/20 rounded-full p-2"
            >
              <Settings size={20} />
            </Button>
            <VoiceOutput enabled={voiceEnabled} onToggle={() => setVoiceEnabled(!voiceEnabled)} />
          </div>
        </div>
      </div>

      {/* Emotional State Indicator */}
      <AnimatePresence>
        {emotionalState && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="border-b" style={{ backgroundColor: '#FFF', borderColor: 'rgba(226, 232, 240, 0.6)' }}
          >
            <div className="container max-w-4xl mx-auto px-6 py-2">
              <p className="text-sm flex items-center gap-2" style={{ color: '#64748B' }}>
                <Info size={14} />
                Atlas detected you&apos;re feeling <span className="font-medium">{emotionalState.emotion}</span>
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto" data-testid="atlas-messages-container">
        <div className="container max-w-4xl mx-auto px-6 py-8">
          {messages.length === 0 ? (
            <div className="text-center py-12">
              <div className="mb-4 inline-block p-4 rounded-full" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                <Brain size={48} className="text-white" />
              </div>
              <h2 className="text-2xl font-medium mb-2" style={{ color: '#2D3748' }}>Hey {user?.name}! 👋</h2>
              <p className="text-lg mb-4" style={{ color: '#64748B' }}>I&apos;m Atlas, your personal AI that learns about you over time.</p>
              <p className="text-sm" style={{ color: '#64748B' }}>Share anything - I&apos;ll remember what matters and adapt to how you&apos;re feeling.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Proactive Recommendations */}
              {recommendations.length > 0 && (
                <div className="space-y-3">
                  {recommendations.map((rec) => (
                    <RecommendationCard 
                      key={rec.id} 
                      recommendation={rec} 
                      onAction={handleRecommendationAction}
                    />
                  ))}
                </div>
              )}
              
              {messages.map((message, index) => (
                <AtlasMessageBubble key={message.id || index} message={message} />
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Input */}
      <div className="border-t" style={{ borderColor: 'rgba(226, 232, 240, 0.6)', backgroundColor: 'white' }}>
        <div className="container max-w-4xl mx-auto px-6 py-4">
          <form data-testid="atlas-input-form" onSubmit={handleSend} className="flex gap-3">
            <Textarea
              data-testid="atlas-message-input"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Share something with Atlas..."
              className="flex-1 min-h-[60px] max-h-[120px] rounded-xl resize-none"
              style={{
                backgroundColor: 'rgba(248, 250, 252, 1)',
                borderColor: 'rgba(226, 232, 240, 0.6)'
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
            />
            <VoiceInput onTranscript={handleVoiceTranscript} disabled={sending} />
            <Button
              data-testid="send-atlas-message-btn"
              type="submit"
              disabled={!inputMessage.trim() || sending}
              className="rounded-full px-6 h-[60px] font-medium"
              style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}
            >
              {sending ? (
                <span>Sending...</span>
              ) : (
                <Send size={20} />
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

function AtlasMessageBubble({ message }) {
  const isUser = message.role === 'user';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
      data-testid={`atlas-message-${message.role}`}
    >
      <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'} max-w-[80%]`}>
        {!isUser && (
          <div className="w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
            <Brain size={20} className="text-white" />
          </div>
        )}
        <div>
          <div
            className={`p-4 rounded-2xl ${
              isUser
                ? 'rounded-tr-sm'
                : 'rounded-tl-sm border shadow-sm'
            }`}
            style={{
              backgroundColor: isUser ? '#E0E7FF' : 'white',
              borderColor: isUser ? 'transparent' : 'rgba(226, 232, 240, 0.2)',
              color: '#2D3748'
            }}
          >
            <p className="text-base leading-relaxed whitespace-pre-wrap">{message.content}</p>
          </div>
          
          {/* Confidence note */}
          {!isUser && message.confidence_note && (
            <div className="mt-2 flex items-center gap-2 text-xs" style={{ color: '#667eea' }}>
              <Sparkles size={12} />
              <span>{message.confidence_note}</span>
            </div>
          )}
          
          {/* Referenced memories */}
          {!isUser && message.referenced_memories && message.referenced_memories.length > 0 && (
            <div className="mt-2 space-y-1">
              {message.referenced_memories.map((mem, idx) => (
                <div key={idx} className="text-xs p-2 rounded-lg" style={{ backgroundColor: '#F5F3FF', color: '#6B7280' }}>
                  <span className="font-medium">Confidence: {mem.confidence}%</span> - {mem.content.substring(0, 60)}...
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export default AtlasChat;


function RecommendationCard({ recommendation, onAction }) {
  const getTypeIcon = (type) => {
    switch (type) {
      case 'reminder': return <Clock size={20} />;
      case 'suggestion': return <Sparkles size={20} />;
      case 'insight': return <Brain size={20} />;
      default: return <Info size={20} />;
    }
  };

  const getTypeColor = (type) => {
    switch (type) {
      case 'reminder': return '#F59E0B';
      case 'suggestion': return '#8B5CF6';
      case 'insight': return '#10B981';
      default: return '#667eea';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 0.95 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 rounded-2xl p-4 shadow-sm"
      data-testid={`recommendation-${recommendation.id}`}
    >
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-full" style={{ backgroundColor: `${getTypeColor(recommendation.type)}20`, color: getTypeColor(recommendation.type) }}>
          {getTypeIcon(recommendation.type)}
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs font-medium px-2 py-1 rounded-full" style={{ backgroundColor: `${getTypeColor(recommendation.type)}20`, color: getTypeColor(recommendation.type) }}>
              {recommendation.type}
            </span>
            <span className="text-xs" style={{ color: '#64748B' }}>
              {Math.round(recommendation.confidence)}% confidence
            </span>
          </div>
          <p className="text-sm mb-3" style={{ color: '#2D3748' }}>{recommendation.content}</p>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => onAction(recommendation.id, 'completed')}
              className="rounded-full text-xs"
              style={{ background: getTypeColor(recommendation.type) }}
              data-testid={`recommendation-complete-${recommendation.id}`}
            >
              <Check size={14} className="mr-1" />
              Got it
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onAction(recommendation.id, 'snoozed')}
              className="rounded-full text-xs"
              data-testid={`recommendation-snooze-${recommendation.id}`}
            >
              <Clock size={14} className="mr-1" />
              Later
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onAction(recommendation.id, 'dismissed')}
              className="rounded-full text-xs"
              data-testid={`recommendation-dismiss-${recommendation.id}`}
            >
              <X size={14} className="mr-1" />
              Dismiss
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
