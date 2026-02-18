import React, { useState, useEffect, useContext, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { AuthContext } from '@/App';
import axios from 'axios';

function Chat() {
  const { memorialId } = useParams();
  const navigate = useNavigate();
  const { API } = useContext(AuthContext);
  const [memorial, setMemorial] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    fetchMemorial();
    fetchMessages();
  }, [memorialId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchMemorial = async () => {
    try {
      const response = await axios.get(`${API}/memorials/${memorialId}`);
      setMemorial(response.data);
    } catch (error) {
      console.error('Error fetching memorial:', error);
      navigate('/dashboard');
    }
  };

  const fetchMessages = async () => {
    try {
      const response = await axios.get(`${API}/messages/${memorialId}`);
      setMessages(response.data);
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!inputMessage.trim() || sending) return;

    const userMessage = inputMessage;
    setInputMessage('');
    setSending(true);

    const tempUserMsg = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: userMessage,
      timestamp: new Date().toISOString()
    };
    setMessages(prev => [...prev, tempUserMsg]);

    try {
      const response = await axios.post(`${API}/chat`, {
        memorial_id: memorialId,
        message: userMessage
      });

      const aiMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: response.data.message,
        timestamp: response.data.timestamp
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#F4FBF9' }}>
        <div 
          className="w-8 h-8 border-4 rounded-full animate-spin"
          style={{ borderColor: '#79C6B6', borderTopColor: 'transparent' }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4FBF9' }}>
      {/* Header */}
      <div className="border-b glass" style={{ borderColor: 'rgba(121, 198, 182, 0.2)' }}>
        <div className="container max-w-4xl mx-auto px-4 py-3">
          <div className="flex items-center gap-4">
            <Button
              data-testid="back-to-dashboard-btn"
              onClick={() => navigate('/dashboard')}
              variant="ghost"
              className="rounded-full p-2 hover:bg-opacity-10"
            >
              <img 
                src="/logos/atlas-icon.png" 
                alt="Back to ATLAS" 
                className="w-8 h-8"
                data-testid="atlas-icon-chat"
              />
            </Button>
            {memorial && (
              <div className="flex items-center gap-3 flex-1">
                <img
                  src={`data:image/jpeg;base64,${memorial.photo_base64}`}
                  alt={memorial.name}
                  className="w-10 h-10 rounded-full object-cover border-2"
                  style={{ borderColor: '#79C6B6' }}
                />
                <div>
                  <h1 
                    className="text-lg font-semibold" 
                    style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}
                  >
                    {memorial.name}
                  </h1>
                  <p className="text-xs" style={{ color: '#5FAF9F' }}>{memorial.relationship}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto" data-testid="chat-messages-container">
        <div className="container max-w-4xl mx-auto px-4 py-6">
          {messages.length === 0 ? (
            <div className="text-center py-12">
              <img 
                src="/logos/atlas-icon.png" 
                alt="ATLAS" 
                className="w-16 h-16 mx-auto mb-4 opacity-50"
              />
              <p className="text-base mb-2" style={{ color: '#0F2E29' }}>Start the conversation</p>
              <p className="text-sm" style={{ color: '#1F5A4E' }}>Say hello to {memorial?.name}...</p>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((message, index) => (
                <MessageBubble key={message.id || index} message={message} memorial={memorial} />
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Input */}
      <div className="border-t glass" style={{ borderColor: 'rgba(121, 198, 182, 0.2)' }}>
        <div className="container max-w-4xl mx-auto px-4 py-4">
          <form data-testid="chat-input-form" onSubmit={handleSend} className="flex gap-3">
            <Textarea
              data-testid="chat-message-input"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Type your message..."
              className="flex-1 min-h-[50px] max-h-[120px] rounded-xl resize-none"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.7)',
                borderColor: 'rgba(121, 198, 182, 0.3)'
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
            />
            <Button
              data-testid="send-message-btn"
              type="submit"
              disabled={!inputMessage.trim() || sending}
              className="rounded-full px-5 h-[50px] font-medium shadow-md"
              style={{ 
                background: 'linear-gradient(135deg, #79C6B6 0%, #5FAF9F 50%, #1F5A4E 100%)',
                color: 'white' 
              }}
            >
              {sending ? (
                <div 
                  className="w-5 h-5 border-2 rounded-full animate-spin"
                  style={{ borderColor: 'white', borderTopColor: 'transparent' }}
                />
              ) : (
                <Send size={18} />
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message, memorial }) {
  const isUser = message.role === 'user';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
      data-testid={`message-${message.role}`}
    >
      <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'} max-w-[85%]`}>
        {!isUser && memorial && (
          <img
            src={`data:image/jpeg;base64,${memorial.photo_base64}`}
            alt={memorial.name}
            className="w-8 h-8 rounded-full object-cover flex-shrink-0 border"
            style={{ borderColor: '#79C6B6' }}
          />
        )}
        <div
          className={`px-4 py-3 rounded-2xl ${
            isUser ? 'rounded-tr-sm' : 'rounded-tl-sm'
          }`}
          style={{
            backgroundColor: isUser ? '#5FAF9F' : 'rgba(255, 255, 255, 0.8)',
            color: isUser ? 'white' : '#0F2E29',
            border: isUser ? 'none' : '1px solid rgba(121, 198, 182, 0.2)'
          }}
        >
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
        </div>
      </div>
    </motion.div>
  );
}

export default Chat;
