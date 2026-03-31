import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, LogOut, Trash2, MessageCircle, Database, Users, MessageSquare, Image, Mic, Calendar, ChevronDown, ChevronUp, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AuthContext } from '@/App';
import axios from 'axios';

function Dashboard() {
  const [memorials, setMemorials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [formData, setFormData] = useState({ 
    name: '', 
    relationship: '', 
    photo: null,
    contacts: '',
    chats: '',
    events: '',
    mediaFiles: [],
    voiceFiles: []
  });
  const [expandedSections, setExpandedSections] = useState({});
  const [uploading, setUploading] = useState(false);
  const { user, logout, API } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    fetchMemorials();
  }, []);

  const fetchMemorials = async () => {
    try {
      const response = await axios.get(`${API}/memorials`);
      setMemorials(response.data);
    } catch (error) {
      console.error('Error fetching memorials:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, photo: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleMediaFiles = (e) => {
    const files = Array.from(e.target.files);
    Promise.all(files.map(file => {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve({ data: reader.result, type: file.type, name: file.name });
        reader.readAsDataURL(file);
      });
    })).then(fileData => {
      setFormData(prev => ({ ...prev, mediaFiles: [...prev.mediaFiles, ...fileData] }));
    });
  };

  const handleVoiceFiles = (e) => {
    const files = Array.from(e.target.files);
    Promise.all(files.map(file => {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve({ data: reader.result, type: file.type, name: file.name });
        reader.readAsDataURL(file);
      });
    })).then(fileData => {
      setFormData(prev => ({ ...prev, voiceFiles: [...prev.voiceFiles, ...fileData] }));
    });
  };

  const removeMediaFile = (index) => {
    setFormData(prev => ({ ...prev, mediaFiles: prev.mediaFiles.filter((_, i) => i !== index) }));
  };

  const removeVoiceFile = (index) => {
    setFormData(prev => ({ ...prev, voiceFiles: prev.voiceFiles.filter((_, i) => i !== index) }));
  };

  const toggleSection = (key) => {
    setExpandedSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const resetForm = () => {
    setFormData({ name: '', relationship: '', photo: null, contacts: '', chats: '', events: '', mediaFiles: [], voiceFiles: [] });
    setExpandedSections({});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.photo) {
      alert('Please upload a photo');
      return;
    }

    setUploading(true);
    let memorialId = null;
    
    try {
      // Step 1: Create the profile
      const photo_base64 = formData.photo.split(',')[1];
      console.log('Creating profile...');
      const memorialRes = await axios.post(`${API}/memorials`, {
        name: formData.name,
        relationship: formData.relationship,
        photo_base64
      }, { timeout: 60000 });
      
      memorialId = memorialRes.data.id;
      console.log('Profile created:', memorialId);

      // Step 2: Add text sources
      if (formData.contacts.trim()) {
        console.log('Adding contacts source...');
        await axios.post(`${API}/memorials/${memorialId}/sources`, {
          memorial_id: memorialId, source_type: 'contacts', title: 'Contacts', content: formData.contacts, metadata: {}
        }, { timeout: 60000 });
      }
      
      if (formData.chats.trim()) {
        console.log('Adding chats source...');
        await axios.post(`${API}/memorials/${memorialId}/sources`, {
          memorial_id: memorialId, source_type: 'chats', title: 'Chats/Messages', content: formData.chats, metadata: {}
        }, { timeout: 60000 });
      }
      
      if (formData.events.trim()) {
        console.log('Adding events source...');
        await axios.post(`${API}/memorials/${memorialId}/sources`, {
          memorial_id: memorialId, source_type: 'events', title: 'Important Events', content: formData.events, metadata: {}
        }, { timeout: 60000 });
      }

      // Step 3: Add media files (with size check)
      for (let i = 0; i < formData.mediaFiles.length; i++) {
        const file = formData.mediaFiles[i];
        const fileSize = file.data.length * 0.75; // Approximate size in bytes
        console.log(`Adding media file ${i + 1}/${formData.mediaFiles.length}: ${file.name} (${Math.round(fileSize / 1024)}KB)`);
        
        if (fileSize > 15 * 1024 * 1024) { // 15MB limit
          alert(`File "${file.name}" is too large (${Math.round(fileSize / 1024 / 1024)}MB). Maximum size is 15MB. Skipping...`);
          continue;
        }
        
        await axios.post(`${API}/memorials/${memorialId}/sources`, {
          memorial_id: memorialId, source_type: 'media', title: file.name, file_data: file.data.split(',')[1], file_type: file.type, metadata: {}
        }, { timeout: 120000 }); // 2 min timeout for large files
      }

      // Step 4: Add voice files (with size check)
      for (let i = 0; i < formData.voiceFiles.length; i++) {
        const file = formData.voiceFiles[i];
        const fileSize = file.data.length * 0.75;
        console.log(`Adding voice file ${i + 1}/${formData.voiceFiles.length}: ${file.name} (${Math.round(fileSize / 1024)}KB)`);
        
        if (fileSize > 15 * 1024 * 1024) { // 15MB limit
          alert(`File "${file.name}" is too large (${Math.round(fileSize / 1024 / 1024)}MB). Maximum size is 15MB. Skipping...`);
          continue;
        }
        
        await axios.post(`${API}/memorials/${memorialId}/sources`, {
          memorial_id: memorialId, source_type: 'voice', title: file.name, file_data: file.data.split(',')[1], file_type: file.type, metadata: {}
        }, { timeout: 120000 }); // 2 min timeout for large files
      }

      console.log('Profile creation complete!');
      setShowDialog(false);
      resetForm();
      fetchMemorials();
    } catch (error) {
      console.error('Error creating profile:', error);
      console.error('Error response:', error.response?.data);
      
      let errorMsg = 'Unknown error';
      if (error.code === 'ECONNABORTED') {
        errorMsg = 'Request timed out. Please try with smaller files.';
      } else if (error.response?.data?.detail) {
        errorMsg = error.response.data.detail;
      } else if (error.message) {
        errorMsg = error.message;
      }
      
      // If memorial was created but sources failed, still navigate to it
      if (memorialId) {
        alert(`Profile created but some memory sources failed to upload: ${errorMsg}\n\nYou can add more sources from the Manage Memories page.`);
        setShowDialog(false);
        resetForm();
        fetchMemorials();
      } else {
        alert(`Failed to create profile: ${errorMsg}`);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (memorialId) => {
    if (!window.confirm('Delete this profile and all memories?')) return;
    try {
      await axios.delete(`${API}/memorials/${memorialId}`);
      fetchMemorials();
    } catch (error) {
      console.error('Error deleting profile:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#F4FBF9' }}>
        <div className="w-8 h-8 border-4 rounded-full animate-spin" style={{ borderColor: '#79C6B6', borderTopColor: 'transparent' }} />
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#F4FBF9' }}>
      <Header user={user} logout={logout} />
      
      <div className="container max-w-7xl mx-auto px-6 md:px-12 lg:px-24 py-12">
        {memorials.length === 0 ? (
          <EmptyState showDialog={showDialog} setShowDialog={setShowDialog} resetForm={resetForm} formData={formData} setFormData={setFormData} handlePhotoChange={handlePhotoChange} handleMediaFiles={handleMediaFiles} handleVoiceFiles={handleVoiceFiles} removeMediaFile={removeMediaFile} removeVoiceFile={removeVoiceFile} expandedSections={expandedSections} toggleSection={toggleSection} handleSubmit={handleSubmit} uploading={uploading} />
        ) : (
          <ProfileList memorials={memorials} showDialog={showDialog} setShowDialog={setShowDialog} resetForm={resetForm} formData={formData} setFormData={setFormData} handlePhotoChange={handlePhotoChange} handleMediaFiles={handleMediaFiles} handleVoiceFiles={handleVoiceFiles} removeMediaFile={removeMediaFile} removeVoiceFile={removeVoiceFile} expandedSections={expandedSections} toggleSection={toggleSection} handleSubmit={handleSubmit} uploading={uploading} handleDelete={handleDelete} navigate={navigate} />
        )}
      </div>

      <InfoSection />
    </div>
  );
}

function Header({ user, logout }) {
  return (
    <div className="border-b glass" style={{ borderColor: 'rgba(121, 198, 182, 0.2)' }}>
      <div className="container max-w-7xl mx-auto px-6 md:px-12 lg:px-24 py-4">
        <div className="flex justify-between items-center">
          <img src="/logos/atlas-logo.png" alt="ATLAS AI" className="h-5" data-testid="atlas-logo-dashboard" />
          <div className="flex items-center gap-4">
            <span className="text-sm hidden sm:block" style={{ color: '#1F5A4E' }}>Welcome, {user?.name}</span>
            <Button data-testid="logout-btn" onClick={logout} variant="ghost" className="rounded-full" style={{ color: '#5FAF9F' }}>
              <LogOut size={18} className="mr-2" /> Sign Out
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function EmptyState(props) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center py-12">
      <div className="max-w-md mx-auto">
        <h2 className="text-2xl md:text-3xl font-semibold mb-4" style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}>
          Create Your First Memory Profile
        </h2>
        <p className="mb-8" style={{ color: '#1F5A4E' }}>
          Add a photo and real memories to build an authentic AI companion.
        </p>
        <CreateProfileDialog {...props} buttonTestId="create-first-memorial-btn" buttonText="Create Profile" buttonSize="lg" />
      </div>
    </motion.div>
  );
}

function ProfileList({ memorials, handleDelete, navigate, ...dialogProps }) {
  return (
    <>
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-xl md:text-2xl font-semibold" style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}>Your Profiles</h2>
        <CreateProfileDialog {...dialogProps} buttonTestId="add-memorial-btn" buttonText="Add Profile" buttonSize="md" />
      </div>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {memorials.map((memorial) => (
          <ProfileCard key={memorial.id} memorial={memorial} onDelete={handleDelete} onChat={() => navigate(`/chat/${memorial.id}`)} onMemories={() => navigate(`/memories/${memorial.id}`)} />
        ))}
      </div>
    </>
  );
}

function CreateProfileDialog({ showDialog, setShowDialog, resetForm, formData, setFormData, handlePhotoChange, handleMediaFiles, handleVoiceFiles, removeMediaFile, removeVoiceFile, expandedSections, toggleSection, handleSubmit, uploading, buttonTestId, buttonText, buttonSize }) {
  const btnClass = buttonSize === 'lg' ? 'px-8 py-6 text-lg' : 'px-6 py-3';
  
  return (
    <Dialog open={showDialog} onOpenChange={(open) => { setShowDialog(open); if (!open) resetForm(); }}>
      <DialogTrigger asChild>
        <Button data-testid={buttonTestId} className={`rounded-full font-medium shadow-lg ${btnClass}`} style={{ background: 'linear-gradient(135deg, #79C6B6 0%, #5FAF9F 50%, #1F5A4E 100%)', color: 'white' }}>
          <Plus size={18} className="mr-2" /> {buttonText}
        </Button>
      </DialogTrigger>
      <DialogContent className="rounded-2xl glass max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold" style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}>Create Memory Profile</DialogTitle>
          <DialogDescription className="text-sm" style={{ color: '#1F5A4E' }}>
            Add a photo and real memories. Atlas learns personality from actual data - not made-up traits.
          </DialogDescription>
        </DialogHeader>
        <ProfileForm formData={formData} setFormData={setFormData} handlePhotoChange={handlePhotoChange} handleMediaFiles={handleMediaFiles} handleVoiceFiles={handleVoiceFiles} removeMediaFile={removeMediaFile} removeVoiceFile={removeVoiceFile} expandedSections={expandedSections} toggleSection={toggleSection} handleSubmit={handleSubmit} uploading={uploading} />
      </DialogContent>
    </Dialog>
  );
}

function ProfileForm({ formData, setFormData, handlePhotoChange, handleMediaFiles, handleVoiceFiles, removeMediaFile, removeVoiceFile, expandedSections, toggleSection, handleSubmit, uploading }) {
  return (
    <form data-testid="memorial-form" onSubmit={handleSubmit} className="space-y-6 mt-4">
      <BasicInfoSection formData={formData} setFormData={setFormData} handlePhotoChange={handlePhotoChange} />
      <MemorySourcesSection formData={formData} setFormData={setFormData} handleMediaFiles={handleMediaFiles} handleVoiceFiles={handleVoiceFiles} removeMediaFile={removeMediaFile} removeVoiceFile={removeVoiceFile} expandedSections={expandedSections} toggleSection={toggleSection} />
      <InfoBox />
      <Button data-testid="create-memorial-submit-btn" type="submit" disabled={uploading} className="w-full rounded-full py-6 font-medium" style={{ background: 'linear-gradient(135deg, #79C6B6 0%, #5FAF9F 50%, #1F5A4E 100%)', color: 'white' }}>
        {uploading ? 'Creating Profile & Analyzing...' : 'Create Memory Profile'}
      </Button>
    </form>
  );
}

function BasicInfoSection({ formData, setFormData, handlePhotoChange }) {
  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="name" style={{ color: '#0F2E29' }}>Name *</Label>
        <Input id="name" data-testid="memorial-name-input" value={formData.name} onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} placeholder="Their name" required className="rounded-xl" style={{ borderColor: 'rgba(121, 198, 182, 0.3)' }} />
      </div>
      <div>
        <Label htmlFor="relationship" style={{ color: '#0F2E29' }}>Relationship *</Label>
        <Input id="relationship" data-testid="memorial-relationship-input" value={formData.relationship} onChange={(e) => setFormData(prev => ({ ...prev, relationship: e.target.value }))} placeholder="e.g., Mother, Friend, Grandfather" required className="rounded-xl" style={{ borderColor: 'rgba(121, 198, 182, 0.3)' }} />
      </div>
      <div>
        <Label htmlFor="photo" style={{ color: '#0F2E29' }}>Photo *</Label>
        <Input id="photo" data-testid="memorial-photo-input" type="file" accept="image/*" onChange={handlePhotoChange} className="rounded-xl" style={{ borderColor: 'rgba(121, 198, 182, 0.3)' }} />
        {formData.photo && (
          <div className="mt-2 flex items-center gap-2">
            <img src={formData.photo} alt="Preview" className="w-16 h-16 object-cover rounded-xl" />
            <span className="text-xs" style={{ color: '#5FAF9F' }}>Photo uploaded</span>
          </div>
        )}
      </div>
    </div>
  );
}

function MemorySourcesSection({ formData, setFormData, handleMediaFiles, handleVoiceFiles, removeMediaFile, removeVoiceFile, expandedSections, toggleSection }) {
  return (
    <div className="border-t pt-6" style={{ borderColor: 'rgba(121, 198, 182, 0.2)' }}>
      <h3 className="text-base font-semibold mb-2" style={{ color: '#0F2E29' }}>Memory Sources</h3>
      <p className="text-xs mb-4" style={{ color: '#1F5A4E' }}>Add real data so Atlas can understand how this person talks, their emotional tone, and shared memories.</p>
      
      <div className="space-y-3">
        <SourceAccordion icon={Users} label="Contacts" expanded={expandedSections.contacts} onToggle={() => toggleSection('contacts')} hasContent={!!formData.contacts}>
          <Textarea value={formData.contacts} onChange={(e) => setFormData(prev => ({ ...prev, contacts: e.target.value }))} placeholder="Add contact details, names, relationships, how you know them..." rows={3} className="rounded-xl text-sm" style={{ borderColor: 'rgba(121, 198, 182, 0.3)' }} />
        </SourceAccordion>

        <SourceAccordion icon={MessageSquare} label="Chats/Messages" expanded={expandedSections.chats} onToggle={() => toggleSection('chats')} hasContent={!!formData.chats}>
          <Textarea value={formData.chats} onChange={(e) => setFormData(prev => ({ ...prev, chats: e.target.value }))} placeholder="Paste conversations, text messages, emails..." rows={4} className="rounded-xl text-sm" style={{ borderColor: 'rgba(121, 198, 182, 0.3)' }} />
        </SourceAccordion>

        <SourceAccordion icon={Image} label="Photos/Videos" expanded={expandedSections.media} onToggle={() => toggleSection('media')} hasContent={formData.mediaFiles.length > 0}>
          <Input type="file" accept="image/*,video/*" multiple onChange={handleMediaFiles} className="rounded-xl text-sm" style={{ borderColor: 'rgba(121, 198, 182, 0.3)' }} />
          <FileList files={formData.mediaFiles} onRemove={removeMediaFile} />
        </SourceAccordion>

        <SourceAccordion icon={Mic} label="Voice Notes" expanded={expandedSections.voice} onToggle={() => toggleSection('voice')} hasContent={formData.voiceFiles.length > 0}>
          <Input type="file" accept="audio/*" multiple onChange={handleVoiceFiles} className="rounded-xl text-sm" style={{ borderColor: 'rgba(121, 198, 182, 0.3)' }} />
          <FileList files={formData.voiceFiles} onRemove={removeVoiceFile} />
        </SourceAccordion>

        <SourceAccordion icon={Calendar} label="Important Events" expanded={expandedSections.events} onToggle={() => toggleSection('events')} hasContent={!!formData.events}>
          <Textarea value={formData.events} onChange={(e) => setFormData(prev => ({ ...prev, events: e.target.value }))} placeholder="Describe birthdays, trips, special moments, milestones..." rows={4} className="rounded-xl text-sm" style={{ borderColor: 'rgba(121, 198, 182, 0.3)' }} />
        </SourceAccordion>
      </div>
    </div>
  );
}

function SourceAccordion({ icon: Icon, label, expanded, onToggle, hasContent, children }) {
  const bgColor = hasContent ? 'rgba(95, 175, 159, 0.08)' : 'rgba(255, 255, 255, 0.5)';
  const borderColor = hasContent ? 'rgba(95, 175, 159, 0.3)' : 'rgba(121, 198, 182, 0.2)';
  
  return (
    <div className="rounded-xl overflow-hidden" style={{ backgroundColor: bgColor, border: `1px solid ${borderColor}` }}>
      <button type="button" onClick={onToggle} className="w-full px-4 py-3 flex items-center justify-between text-left">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg" style={{ backgroundColor: 'rgba(95, 175, 159, 0.15)' }}>
            <Icon size={16} style={{ color: '#5FAF9F' }} />
          </div>
          <div>
            <p className="text-sm font-medium" style={{ color: '#0F2E29' }}>{label}</p>
            {hasContent && <p className="text-xs" style={{ color: '#5FAF9F' }}>Content added</p>}
          </div>
        </div>
        {expanded ? <ChevronUp size={18} style={{ color: '#5FAF9F' }} /> : <ChevronDown size={18} style={{ color: '#5FAF9F' }} />}
      </button>
      {expanded && <div className="px-4 pb-4 space-y-2">{children}</div>}
    </div>
  );
}

function FileList({ files, onRemove }) {
  if (files.length === 0) return null;
  return (
    <div className="mt-2 space-y-1">
      {files.map((file, index) => (
        <div key={index} className="flex items-center justify-between px-3 py-2 rounded-lg text-xs" style={{ backgroundColor: 'rgba(255, 255, 255, 0.5)' }}>
          <span style={{ color: '#0F2E29' }}>{file.name}</span>
          <button type="button" onClick={() => onRemove(index)} className="p-1 hover:bg-red-100 rounded">
            <X size={14} style={{ color: '#dc2626' }} />
          </button>
        </div>
      ))}
    </div>
  );
}

function InfoBox() {
  return (
    <div className="p-4 rounded-xl text-xs" style={{ backgroundColor: 'rgba(95, 175, 159, 0.1)', color: '#1F5A4E' }}>
      <p className="font-medium mb-2" style={{ color: '#5FAF9F' }}>What Atlas will learn:</p>
      <ul className="space-y-1 list-disc list-inside">
        <li>How they talk (formal, casual, humorous)</li>
        <li>Emotional tone (warm, caring, energetic)</li>
        <li>Relationship closeness</li>
        <li>Common phrases they used</li>
        <li>Shared memories and events</li>
      </ul>
    </div>
  );
}

function InfoSection() {
  return (
    <div className="container max-w-7xl mx-auto px-6 md:px-12 lg:px-24 pb-12">
      <div className="glass rounded-2xl p-6 mt-8">
        <h3 className="text-lg font-semibold mb-4" style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}>How Atlas Works</h3>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm" style={{ color: '#1F5A4E' }}>
          <InfoCard title="Communication Style" desc="Learns how the person talks from your messages" />
          <InfoCard title="Emotional Tone" desc="Understands their emotional patterns and warmth" />
          <InfoCard title="Shared Memories" desc="References real events and moments you shared" />
          <InfoCard title="Common Phrases" desc="Uses phrases and expressions they actually used" />
        </div>
      </div>
    </div>
  );
}

function InfoCard({ title, desc }) {
  return (
    <div className="p-4 rounded-xl" style={{ backgroundColor: 'rgba(95, 175, 159, 0.1)' }}>
      <p className="font-medium mb-1" style={{ color: '#5FAF9F' }}>{title}</p>
      <p>{desc}</p>
    </div>
  );
}

function ProfileCard({ memorial, onDelete, onChat, onMemories }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="glass rounded-2xl shadow-md hover:shadow-lg transition-all duration-300 overflow-hidden" data-testid={`memorial-card-${memorial.id}`}>
      <div className="aspect-square overflow-hidden">
        <img src={`data:image/jpeg;base64,${memorial.photo_base64}`} alt={memorial.name} className="w-full h-full object-cover" />
      </div>
      <div className="p-6">
        <h3 className="text-xl font-semibold mb-1" style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}>{memorial.name}</h3>
        <p className="text-sm mb-4" style={{ color: '#5FAF9F' }}>{memorial.relationship}</p>
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button data-testid={`chat-btn-${memorial.id}`} onClick={onChat} className="flex-1 rounded-full font-medium" style={{ background: 'linear-gradient(135deg, #79C6B6 0%, #5FAF9F 50%, #1F5A4E 100%)', color: 'white' }}>
              <MessageCircle size={16} className="mr-2" /> Chat
            </Button>
            <Button data-testid={`delete-btn-${memorial.id}`} onClick={() => onDelete(memorial.id)} variant="outline" className="rounded-full" style={{ borderColor: 'rgba(121, 198, 182, 0.4)', color: '#1F5A4E' }}>
              <Trash2 size={16} />
            </Button>
          </div>
          <Button data-testid={`memories-btn-${memorial.id}`} onClick={onMemories} variant="outline" className="w-full rounded-full font-medium" style={{ borderColor: 'rgba(121, 198, 182, 0.4)', color: '#5FAF9F' }}>
            <Database size={16} className="mr-2" /> Manage Memories
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

export default Dashboard;
