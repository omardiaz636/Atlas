import React, { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Plus, Trash2, MessageSquare, Users, Image, Mic, Calendar, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AuthContext } from '@/App';
import axios from 'axios';

const SOURCE_TYPES = [
  { id: 'contacts', label: 'Contacts', icon: Users, description: 'Add contact information and relationships' },
  { id: 'chats', label: 'Chats/Messages', icon: MessageSquare, description: 'Paste conversations or messages' },
  { id: 'media', label: 'Photos/Videos', icon: Image, description: 'Upload photos or videos' },
  { id: 'voice', label: 'Voice Notes', icon: Mic, description: 'Upload voice recordings' },
  { id: 'events', label: 'Important Events', icon: Calendar, description: 'Add significant events and memories' }
];

function MemorySources() {
  const { memorialId } = useParams();
  const navigate = useNavigate();
  const { API } = useContext(AuthContext);
  const [memorial, setMemorial] = useState(null);
  const [sources, setSources] = useState([]);
  const [personality, setPersonality] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [activeSourceType, setActiveSourceType] = useState('events');
  const [formData, setFormData] = useState({ title: '', content: '', file: null });
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    fetchData();
  }, [memorialId]);

  const fetchData = async () => {
    try {
      const [memorialRes, sourcesRes, personalityRes] = await Promise.all([
        axios.get(`${API}/memorials/${memorialId}`),
        axios.get(`${API}/memorials/${memorialId}/sources`),
        axios.get(`${API}/memorials/${memorialId}/personality`)
      ]);
      setMemorial(memorialRes.data);
      setSources(sourcesRes.data);
      setPersonality(personalityRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
      navigate('/dashboard');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, file: reader.result, fileType: file.type });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setUploading(true);

    try {
      const payload = {
        memorial_id: memorialId,
        source_type: activeSourceType,
        title: formData.title,
        content: formData.content || null,
        file_data: formData.file ? formData.file.split(',')[1] : null,
        file_type: formData.fileType || null,
        metadata: {}
      };

      await axios.post(`${API}/memorials/${memorialId}/sources`, payload);
      setShowDialog(false);
      setFormData({ title: '', content: '', file: null });
      fetchData();
    } catch (error) {
      console.error('Error adding source:', error);
      alert('Failed to add memory source');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (sourceId) => {
    if (!window.confirm('Delete this memory source?')) return;

    try {
      await axios.delete(`${API}/memorials/${memorialId}/sources/${sourceId}`);
      fetchData();
    } catch (error) {
      console.error('Error deleting source:', error);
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
    <div className="min-h-screen" style={{ backgroundColor: '#F4FBF9' }}>
      {/* Header */}
      <div className="border-b glass" style={{ borderColor: 'rgba(121, 198, 182, 0.2)' }}>
        <div className="container max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center gap-4">
            <Button
              data-testid="back-btn"
              onClick={() => navigate('/dashboard')}
              variant="ghost"
              className="rounded-full p-2"
            >
              <ArrowLeft size={20} style={{ color: '#5FAF9F' }} />
            </Button>
            {memorial && (
              <div className="flex items-center gap-3">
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
                    {memorial.name}'s Memory Sources
                  </h1>
                  <p className="text-xs" style={{ color: '#5FAF9F' }}>{memorial.relationship}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="container max-w-6xl mx-auto px-6 py-8">
        {/* Derived Personality Card */}
        {personality && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl p-6 mb-8"
          >
            <h2 
              className="text-lg font-semibold mb-4" 
              style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}
            >
              Derived Personality
            </h2>
            <div className="grid md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl" style={{ backgroundColor: 'rgba(95, 175, 159, 0.1)' }}>
                <p className="text-xs uppercase tracking-wide mb-1" style={{ color: '#5FAF9F' }}>Communication Style</p>
                <p className="font-medium" style={{ color: '#0F2E29' }}>{personality.communication_style}</p>
              </div>
              <div className="p-4 rounded-xl" style={{ backgroundColor: 'rgba(95, 175, 159, 0.1)' }}>
                <p className="text-xs uppercase tracking-wide mb-1" style={{ color: '#5FAF9F' }}>Emotional Tone</p>
                <p className="font-medium" style={{ color: '#0F2E29' }}>{personality.emotional_tone}</p>
              </div>
              <div className="p-4 rounded-xl" style={{ backgroundColor: 'rgba(95, 175, 159, 0.1)' }}>
                <p className="text-xs uppercase tracking-wide mb-1" style={{ color: '#5FAF9F' }}>Relationship Closeness</p>
                <p className="font-medium" style={{ color: '#0F2E29' }}>{personality.relationship_closeness}</p>
              </div>
            </div>
            {personality.common_phrases && personality.common_phrases.length > 0 && (
              <div className="mt-4">
                <p className="text-xs uppercase tracking-wide mb-2" style={{ color: '#5FAF9F' }}>Common Phrases</p>
                <div className="flex flex-wrap gap-2">
                  {personality.common_phrases.slice(0, 5).map((phrase, idx) => (
                    <span 
                      key={idx}
                      className="px-3 py-1 rounded-full text-xs"
                      style={{ backgroundColor: 'rgba(121, 198, 182, 0.2)', color: '#1F5A4E' }}
                    >
                      "{phrase.substring(0, 50)}..."
                    </span>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* Add Memory Source Button */}
        <div className="flex justify-between items-center mb-6">
          <h2 
            className="text-xl font-semibold" 
            style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}
          >
            Memory Sources ({sources.length})
          </h2>
          <Dialog open={showDialog} onOpenChange={setShowDialog}>
            <DialogTrigger asChild>
              <Button
                data-testid="add-source-btn"
                className="rounded-full px-6 py-3 font-medium shadow-md"
                style={{ 
                  background: 'linear-gradient(135deg, #79C6B6 0%, #5FAF9F 50%, #1F5A4E 100%)',
                  color: 'white' 
                }}
              >
                <Plus size={18} className="mr-2" />
                Add Memory Source
              </Button>
            </DialogTrigger>
            <AddSourceDialog
              activeSourceType={activeSourceType}
              setActiveSourceType={setActiveSourceType}
              formData={formData}
              setFormData={setFormData}
              handleFileChange={handleFileChange}
              handleSubmit={handleSubmit}
              uploading={uploading}
            />
          </Dialog>
        </div>

        {/* Sources List */}
        {sources.length === 0 ? (
          <div className="text-center py-12 glass rounded-2xl">
            <FileText size={48} className="mx-auto mb-4" style={{ color: '#79C6B6', opacity: 0.5 }} />
            <p className="text-lg mb-2" style={{ color: '#0F2E29' }}>No memory sources yet</p>
            <p className="text-sm" style={{ color: '#1F5A4E' }}>
              Add chats, events, photos, or voice notes to build their personality
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {sources.map((source) => (
              <SourceCard key={source.id} source={source} onDelete={handleDelete} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function AddSourceDialog({ activeSourceType, setActiveSourceType, formData, setFormData, handleFileChange, handleSubmit, uploading }) {
  const needsFile = ['media', 'voice'].includes(activeSourceType);
  const needsContent = ['chats', 'events', 'contacts'].includes(activeSourceType);

  return (
    <DialogContent className="rounded-2xl glass max-w-lg">
      <DialogHeader>
        <DialogTitle 
          className="text-xl font-semibold" 
          style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}
        >
          Add Memory Source
        </DialogTitle>
        <DialogDescription className="text-sm" style={{ color: '#1F5A4E' }}>
          Add real data to build an authentic personality
        </DialogDescription>
      </DialogHeader>

      <Tabs value={activeSourceType} onValueChange={setActiveSourceType} className="mt-4">
        <TabsList className="grid grid-cols-5 gap-1 p-1 rounded-xl" style={{ backgroundColor: 'rgba(121, 198, 182, 0.1)' }}>
          {SOURCE_TYPES.map((type) => (
            <TabsTrigger 
              key={type.id} 
              value={type.id}
              className="rounded-lg text-xs data-[state=active]:bg-white"
            >
              <type.icon size={14} />
            </TabsTrigger>
          ))}
        </TabsList>

        {SOURCE_TYPES.map((type) => (
          <TabsContent key={type.id} value={type.id} className="mt-4">
            <p className="text-sm mb-4" style={{ color: '#1F5A4E' }}>{type.description}</p>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="title" style={{ color: '#0F2E29' }}>Title</Label>
                <Input
                  id="title"
                  data-testid="source-title-input"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder={`e.g., ${type.id === 'chats' ? 'WhatsApp conversation 2023' : type.id === 'events' ? 'Birthday celebration' : 'Memory title'}`}
                  required
                  className="rounded-xl"
                  style={{ borderColor: 'rgba(121, 198, 182, 0.3)' }}
                />
              </div>

              {needsContent && (
                <div>
                  <Label htmlFor="content" style={{ color: '#0F2E29' }}>
                    {type.id === 'chats' ? 'Paste conversation' : type.id === 'events' ? 'Describe the event' : 'Details'}
                  </Label>
                  <Textarea
                    id="content"
                    data-testid="source-content-input"
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    placeholder={type.id === 'chats' ? 'Paste the chat messages here...' : 'Write details about this memory...'}
                    rows={6}
                    className="rounded-xl"
                    style={{ borderColor: 'rgba(121, 198, 182, 0.3)' }}
                  />
                </div>
              )}

              {needsFile && (
                <div>
                  <Label htmlFor="file" style={{ color: '#0F2E29' }}>
                    {type.id === 'media' ? 'Upload Photo/Video' : 'Upload Voice Note'}
                  </Label>
                  <Input
                    id="file"
                    data-testid="source-file-input"
                    type="file"
                    accept={type.id === 'media' ? 'image/*,video/*' : 'audio/*'}
                    onChange={handleFileChange}
                    className="rounded-xl"
                    style={{ borderColor: 'rgba(121, 198, 182, 0.3)' }}
                  />
                  {formData.file && (
                    <p className="text-xs mt-1" style={{ color: '#5FAF9F' }}>File selected</p>
                  )}
                </div>
              )}

              <Button
                data-testid="submit-source-btn"
                type="submit"
                disabled={uploading}
                className="w-full rounded-full py-6 font-medium"
                style={{ 
                  background: 'linear-gradient(135deg, #79C6B6 0%, #5FAF9F 50%, #1F5A4E 100%)',
                  color: 'white' 
                }}
              >
                {uploading ? 'Adding...' : 'Add Memory Source'}
              </Button>
            </form>
          </TabsContent>
        ))}
      </Tabs>
    </DialogContent>
  );
}

function SourceCard({ source, onDelete }) {
  const typeInfo = SOURCE_TYPES.find(t => t.id === source.source_type) || SOURCE_TYPES[4];
  const IconComponent = typeInfo.icon;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass rounded-xl p-4 flex items-start gap-4"
    >
      <div 
        className="p-3 rounded-full flex-shrink-0"
        style={{ backgroundColor: 'rgba(95, 175, 159, 0.15)' }}
      >
        <IconComponent size={20} style={{ color: '#5FAF9F' }} />
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="font-medium truncate" style={{ color: '#0F2E29' }}>{source.title}</h3>
        <p className="text-xs" style={{ color: '#5FAF9F' }}>{typeInfo.label}</p>
        {source.content && (
          <p className="text-xs mt-2 line-clamp-2" style={{ color: '#1F5A4E' }}>
            {source.content.substring(0, 100)}...
          </p>
        )}
      </div>
      <Button
        onClick={() => onDelete(source.id)}
        variant="ghost"
        size="sm"
        className="flex-shrink-0"
      >
        <Trash2 size={16} style={{ color: '#dc2626' }} />
      </Button>
    </motion.div>
  );
}

export default MemorySources;
