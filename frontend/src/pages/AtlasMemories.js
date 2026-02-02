import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Brain, TrendingUp, Heart, Star, Zap, Trash2, ThumbsUp, ThumbsDown, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AuthContext } from '@/App';
import axios from 'axios';

function AtlasMemories() {
  const navigate = useNavigate();
  const { API } = useContext(AuthContext);
  const [memories, setMemories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetchMemories();
  }, []);

  const fetchMemories = async () => {
    try {
      const response = await axios.get(`${API}/atlas/memories`);
      setMemories(response.data);
    } catch (error) {
      console.error('Error fetching memories:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMemory = async (memoryId) => {
    if (!window.confirm('Are you sure you want to delete this memory?')) return;
    
    try {
      await axios.delete(`${API}/atlas/memories/${memoryId}`);
      setMemories(prev => prev.filter(m => m.id !== memoryId));
    } catch (error) {
      console.error('Error deleting memory:', error);
      alert('Failed to delete memory');
    }
  };

  const handleFeedback = async (memoryId, feedbackType) => {
    try {
      await axios.post(`${API}/atlas/memories/feedback`, {
        memory_id: memoryId,
        feedback_type: feedbackType
      });
      // Refresh memories to see updated confidence
      fetchMemories();
    } catch (error) {
      console.error('Error providing feedback:', error);
    }
  };

  const getCategoryIcon = (category) => {
    switch (category) {
      case 'preference': return <Heart size={16} />;
      case 'habit': return <Zap size={16} />;
      case 'fact': return <Star size={16} />;
      case 'emotional_context': return <TrendingUp size={16} />;
      default: return <Brain size={16} />;
    }
  };

  const getCategoryColor = (category) => {
    switch (category) {
      case 'preference': return '#F472B6';
      case 'habit': return '#FBBF24';
      case 'fact': return '#60A5FA';
      case 'emotional_context': return '#A78BFA';
      default: return '#94A3B8';
    }
  };

  const getConfidenceLabel = (confidence) => {
    if (confidence >= 80) return 'Very High';
    if (confidence >= 60) return 'High';
    if (confidence >= 40) return 'Medium';
    return 'Low';
  };

  const filteredMemories = filter === 'all'
    ? memories
    : memories.filter(m => m.category === filter);

  const categoryCounts = {
    all: memories.length,
    preference: memories.filter(m => m.category === 'preference').length,
    habit: memories.filter(m => m.category === 'habit').length,
    fact: memories.filter(m => m.category === 'fact').length,
    emotional_context: memories.filter(m => m.category === 'emotional_context').length,
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#F5F7FA' }}>
        <p style={{ color: '#64748B' }}>Loading memories...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#F5F7FA' }}>
      {/* Header */}
      <div className="border-b" style={{ borderColor: 'rgba(226, 232, 240, 0.6)', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
        <div className="container max-w-6xl mx-auto px-6 py-6">
          <div className="flex items-center gap-4 mb-4">
            <Button
              data-testid="back-to-atlas-btn"
              onClick={() => navigate('/atlas')}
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
                <h1 className="text-2xl font-medium text-white">What Atlas Remembers</h1>
                <p className="text-sm text-white/80">{memories.length} memories stored</p>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="flex gap-2 flex-wrap">
            {['all', 'preference', 'habit', 'fact', 'emotional_context'].map((cat) => (
              <button
                key={cat}
                onClick={() => setFilter(cat)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                  filter === cat
                    ? 'bg-white text-purple-600'
                    : 'bg-white/20 text-white hover:bg-white/30'
                }`}
                data-testid={`filter-${cat}`}
              >
                {cat.replace('_', ' ')} ({categoryCounts[cat]})
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Memories Grid */}
      <div className="container max-w-6xl mx-auto px-6 py-8">
        {filteredMemories.length === 0 ? (
          <div className="text-center py-12">
            <Brain size={48} className="mx-auto mb-4" style={{ color: '#94A3B8' }} />
            <h2 className="text-xl font-medium mb-2" style={{ color: '#2D3748' }}>No memories yet</h2>
            <p style={{ color: '#64748B' }}>Start chatting with Atlas to build your memory base!</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMemories.map((memory) => (
              <MemoryCard 
                key={memory.id} 
                memory={memory} 
                getCategoryIcon={getCategoryIcon} 
                getCategoryColor={getCategoryColor} 
                getConfidenceLabel={getConfidenceLabel}
                onDelete={handleDeleteMemory}
                onFeedback={handleFeedback}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MemoryCard({ memory, getCategoryIcon, getCategoryColor, getConfidenceLabel, onDelete, onFeedback }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-white rounded-xl shadow-sm hover:shadow-md transition-all p-4 relative group"
      data-testid={`memory-card-${memory.id}`}
    >
      {/* Delete button */}
      <button
        onClick={() => onDelete(memory.id)}
        className="absolute top-2 right-2 p-2 rounded-full bg-red-50 text-red-600 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-100"
        data-testid={`delete-memory-${memory.id}`}
      >
        <Trash2 size={14} />
      </button>
      {/* Category & Confidence */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium" style={{ backgroundColor: `${getCategoryColor(memory.category)}20`, color: getCategoryColor(memory.category) }}>
          {getCategoryIcon(memory.category)}
          <span className="capitalize">{memory.category}</span>
        </div>
        <div className="text-xs font-medium" style={{ color: '#64748B' }}>
          {getConfidenceLabel(memory.confidence)}
        </div>
      </div>

      {/* Content */}
      <p className="text-sm leading-relaxed mb-3" style={{ color: '#2D3748' }}>
        {memory.content}
      </p>

      {/* Metadata */}
      <div className="flex items-center justify-between text-xs mb-2" style={{ color: '#94A3B8' }}>
        <span>Confidence: {Math.round(memory.confidence)}%</span>
        <span>{memory.repetition_count}x mentioned</span>
      </div>

      {/* Confidence Bar */}
      <div className="mb-3 h-1 rounded-full bg-gray-200 overflow-hidden">
        <div
          className="h-full transition-all rounded-full"
          style={{
            width: `${memory.confidence}%`,
            backgroundColor: getCategoryColor(memory.category)
          }}
        />
      </div>

      {/* Feedback Buttons (Phase 5) */}
      <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: 'rgba(226, 232, 240, 0.4)' }}>
        <span className="text-xs flex-1" style={{ color: '#94A3B8' }}>Accurate?</span>
        <button
          onClick={() => onFeedback(memory.id, 'accurate')}
          className="p-1.5 rounded-full hover:bg-green-50 text-green-600 transition-colors"
          data-testid={`feedback-accurate-${memory.id}`}
          title="Accurate"
        >
          <ThumbsUp size={14} />
        </button>
        <button
          onClick={() => onFeedback(memory.id, 'inaccurate')}
          className="p-1.5 rounded-full hover:bg-red-50 text-red-600 transition-colors"
          data-testid={`feedback-inaccurate-${memory.id}`}
          title="Inaccurate"
        >
          <ThumbsDown size={14} />
        </button>
        <button
          onClick={() => onFeedback(memory.id, 'outdated')}
          className="p-1.5 rounded-full hover:bg-yellow-50 text-yellow-600 transition-colors"
          data-testid={`feedback-outdated-${memory.id}`}
          title="Outdated"
        >
          <AlertCircle size={14} />
        </button>
      </div>
    </motion.div>
  );
}

export default AtlasMemories;