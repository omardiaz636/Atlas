import React, { useState, useEffect, useContext, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Send } from 'lucide-react';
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

    // Add user message optimistically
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

      // Add AI response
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
      // Remove optimistic message on error
      setMessages(prev => prev.filter(m => m.id !== tempUserMsg.id));
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FAF9F6' }}>
        <p style={{ color: '#64748B' }}>Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: '#FAF9F6' }}>
      {/* Header */}
      <div className="border-b" style={{ borderColor: 'rgba(226, 232, 240, 0.6)', backgroundColor: 'white' }}>
        <div className="container max-w-4xl mx-auto px-6 py-4">
          <div className="flex items-center gap-4">
            <Button
              data-testid="back-to-dashboard-btn"
              onClick={() => navigate('/dashboard')}
              variant="ghost"
              className="rounded-full p-2"
            >
              <ArrowLeft size={20} />
            </Button>
            {memorial && (
              <div className="flex items-center gap-4 flex-1">
                <img
                  src={`data:image/jpeg;base64,${memorial.photo_base64}`}
                  alt={memorial.name}
                  className="w-12 h-12 rounded-full object-cover"
                />
                <div>
                  <h1 className="text-xl font-medium" style={{ color: '#2D3748' }}>{memorial.name}</h1>
                  <p className="text-sm" style={{ color: '#64748B' }}>{memorial.relationship}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto" data-testid="chat-messages-container">
        <div className="container max-w-4xl mx-auto px-6 py-8">
          {messages.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-lg mb-2" style={{ color: '#2D3748' }}>Start the conversation</p>
              <p className="text-sm" style={{ color: '#64748B' }}>Share what's on your heart...</p>
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map((message, index) => (
                <MessageBubble key={message.id || index} message={message} memorial={memorial} />
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Input */}
      <div className="border-t" style={{ borderColor: 'rgba(226, 232, 240, 0.6)', backgroundColor: 'white' }}>
        <div className="container max-w-4xl mx-auto px-6 py-4">
          <form data-testid="chat-input-form" onSubmit={handleSend} className="flex gap-3">
            <Textarea
              data-testid="chat-message-input"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Type your message..."
              className="flex-1 min-h-[60px] max-h-[120px] rounded-xl resize-none"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.5)',
                borderColor: 'rgba(226, 232, 240, 0.6)'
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
              className="rounded-full px-6 h-[60px] font-medium"
              style={{ backgroundColor: '#5D7B6F', color: 'white' }}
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
      <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'} max-w-[80%]`}>
        {!isUser && memorial && (
          <img
            src={`data:image/jpeg;base64,${memorial.photo_base64}`}
            alt={memorial.name}
            className="w-10 h-10 rounded-full object-cover flex-shrink-0"
          />
        )}
        <div
          className={`p-4 rounded-2xl ${
            isUser
              ? 'rounded-tr-sm'
              : 'rounded-tl-sm border shadow-sm'
          }`}
          style={{
            backgroundColor: isUser ? 'rgba(232, 228, 217, 0.5)' : 'white',
            borderColor: isUser ? 'transparent' : 'rgba(226, 232, 240, 0.2)',
            color: '#2D3748'
          }}
        >
          <p className="text-base leading-relaxed whitespace-pre-wrap">{message.content}</p>
        </div>
      </div>
    </motion.div>
  );
}

export default Chat;