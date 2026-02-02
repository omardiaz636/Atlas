import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, LogOut, Trash2, MessageCircle, Brain } from 'lucide-react';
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
  const [formData, setFormData] = useState({ name: '', relationship: '', description: '', photo: null });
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
        setFormData({ ...formData, photo: reader.result });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validate photo is uploaded
    if (!formData.photo) {
      alert('Please upload a photo of your loved one');
      return;
    }

    setUploading(true);
    try {
      const photo_base64 = formData.photo.split(',')[1];
      await axios.post(`${API}/memorials`, {
        name: formData.name,
        relationship: formData.relationship,
        description: formData.description,
        photo_base64
      });
      setShowDialog(false);
      setFormData({ name: '', relationship: '', description: '', photo: null });
      fetchMemorials();
    } catch (error) {
      console.error('Error creating memorial:', error);
      alert('Failed to create memorial');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (memorialId) => {
    if (!window.confirm('Are you sure you want to delete this memorial?')) return;

    try {
      await axios.delete(`${API}/memorials/${memorialId}`);
      fetchMemorials();
    } catch (error) {
      console.error('Error deleting memorial:', error);
    }
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FAF9F6' }}>
      {/* Header */}
      <div className="border-b" style={{ borderColor: 'rgba(226, 232, 240, 0.6)' }}>
        <div className="container max-w-7xl mx-auto px-6 md:px-12 lg:px-24 py-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-medium" style={{ color: '#2D3748' }}>Your Connections</h1>
              <p className="text-sm mt-1" style={{ color: '#64748B' }}>Welcome back, {user?.name}</p>
            </div>
            <Button
              data-testid="logout-btn"
              onClick={logout}
              variant="ghost"
              className="hover:bg-accent/10 hover:text-accent font-medium tracking-wide"
            >
              <LogOut size={18} className="mr-2" />
              Sign Out
            </Button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="container max-w-7xl mx-auto px-6 md:px-12 lg:px-24 py-12">
        {loading ? (
          <div className="text-center py-12">
            <p style={{ color: '#64748B' }}>Loading...</p>
          </div>
        ) : (
          <>
            {/* Atlas AI Card */}
            <div className="mb-12">
              <div
                className="bg-white border rounded-2xl shadow-sm hover:shadow-lg transition-all duration-300 p-8 cursor-pointer"
                style={{ borderColor: 'rgba(226, 232, 240, 0.4)', background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%)' }}
                onClick={() => navigate('/atlas')}
                data-testid="atlas-ai-card"
              >
                <div className="flex items-center gap-6">
                  <div className="p-4 rounded-2xl" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                    <Brain size={48} className="text-white" />
                  </div>
                  <div className="flex-1">
                    <h2 className="text-3xl font-medium mb-2" style={{ color: '#2D3748' }}>Meet Atlas AI</h2>
                    <p className="text-lg mb-3" style={{ color: '#64748B' }}>Your personal AI assistant that learns about you, understands your emotions, and adapts to your needs.</p>
                    <div className="flex gap-3 flex-wrap">
                      <span className="px-3 py-1 rounded-full text-sm font-medium" style={{ backgroundColor: 'rgba(102, 126, 234, 0.2)', color: '#667eea' }}>Memory & Learning</span>
                      <span className="px-3 py-1 rounded-full text-sm font-medium" style={{ backgroundColor: 'rgba(102, 126, 234, 0.2)', color: '#667eea' }}>Emotional Awareness</span>
                      <span className="px-3 py-1 rounded-full text-sm font-medium" style={{ backgroundColor: 'rgba(102, 126, 234, 0.2)', color: '#667eea' }}>Confidence-Based</span>
                    </div>
                  </div>
                  <Button
                    className="rounded-full px-8 py-6 text-lg font-medium"
                    style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}
                  >
                    Start Chat
                  </Button>
                </div>
              </div>
            </div>

            {memorials.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center py-12"
              >
                <div className="max-w-md mx-auto">
                  <h2 className="text-3xl font-medium mb-4" style={{ color: '#2D3748' }}>Begin Your Journey</h2>
                  <p className="mb-8" style={{ color: '#64748B' }}>Create your first memorial to start connecting with your loved one.</p>
                  <Dialog open={showDialog} onOpenChange={setShowDialog}>
                    <DialogTrigger asChild>
                      <Button
                        data-testid="create-first-memorial-btn"
                        className="rounded-full px-8 py-6 text-lg font-medium shadow-sm"
                        style={{ backgroundColor: '#5D7B6F', color: 'white' }}
                      >
                        <Plus size={20} className="mr-2" />
                        Create Memorial
                      </Button>
                    </DialogTrigger>
                    <MemorialDialog
                      formData={formData}
                      setFormData={setFormData}
                      handlePhotoChange={handlePhotoChange}
                      handleSubmit={handleSubmit}
                      uploading={uploading}
                    />
                  </Dialog>
                </div>
              </motion.div>
            ) : (
              <>
                <div className="flex justify-between items-center mb-8">
                  <h2 className="text-2xl font-medium" style={{ color: '#2D3748' }}>Memorials</h2>
                  <Dialog open={showDialog} onOpenChange={setShowDialog}>
                    <DialogTrigger asChild>
                      <Button
                        data-testid="add-memorial-btn"
                        className="rounded-full px-6 py-3 font-medium shadow-sm"
                        style={{ backgroundColor: '#5D7B6F', color: 'white' }}
                      >
                        <Plus size={18} className="mr-2" />
                        Add Memorial
                      </Button>
                    </DialogTrigger>
                    <MemorialDialog
                      formData={formData}
                      setFormData={setFormData}
                      handlePhotoChange={handlePhotoChange}
                      handleSubmit={handleSubmit}
                      uploading={uploading}
                    />
                  </Dialog>
                </div>

                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {memorials.map((memorial) => (
                    <MemorialCard
                      key={memorial.id}
                      memorial={memorial}
                      onDelete={handleDelete}
                      onChat={() => navigate(`/chat/${memorial.id}`)}
                    />
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function MemorialDialog({ formData, setFormData, handlePhotoChange, handleSubmit, uploading }) {
  return (
    <DialogContent className="rounded-2xl bg-white">
      <DialogHeader>
        <DialogTitle className="text-2xl font-medium" style={{ color: '#2D3748' }}>Create Memorial</DialogTitle>
        <DialogDescription className="text-sm" style={{ color: '#64748B' }}>
          Share a photo and details about your loved one to begin your journey of connection.
        </DialogDescription>
      </DialogHeader>
      <form data-testid="memorial-form" onSubmit={handleSubmit} className="space-y-4 mt-4">
        <div>
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            data-testid="memorial-name-input"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            className="rounded-xl"
          />
        </div>
        <div>
          <Label htmlFor="relationship">Relationship</Label>
          <Input
            id="relationship"
            data-testid="memorial-relationship-input"
            value={formData.relationship}
            onChange={(e) => setFormData({ ...formData, relationship: e.target.value })}
            placeholder="e.g., Mother, Father, Grandmother"
            required
            className="rounded-xl"
          />
        </div>
        <div>
          <Label htmlFor="description">Description (Optional)</Label>
          <Textarea
            id="description"
            data-testid="memorial-description-input"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Share a few words about them..."
            className="rounded-xl"
            rows={3}
          />
        </div>
        <div>
          <Label htmlFor="photo">Photo (JPEG, PNG, or WEBP)</Label>
          <Input
            id="photo"
            data-testid="memorial-photo-input"
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp"
            onChange={handlePhotoChange}
            className="rounded-xl"
          />
          {formData.photo ? (
            <div className="mt-2">
              <img src={formData.photo} alt="Preview" className="w-32 h-32 object-cover rounded-xl" />
              <p className="text-xs mt-1" style={{ color: '#5D7B6F' }}>✓ Photo uploaded</p>
            </div>
          ) : (
            <p className="text-xs mt-1" style={{ color: '#64748B' }}>Please select a photo of your loved one</p>
          )}
        </div>
        <Button
          data-testid="create-memorial-submit-btn"
          type="submit"
          disabled={uploading}
          className="w-full rounded-full py-6 font-medium"
          style={{ backgroundColor: '#5D7B6F', color: 'white' }}
        >
          {uploading ? 'Creating...' : 'Create Memorial'}
        </Button>
      </form>
    </DialogContent>
  );
}

function MemorialCard({ memorial, onDelete, onChat }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-white border rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden"
      style={{ borderColor: 'rgba(226, 232, 240, 0.4)' }}
      data-testid={`memorial-card-${memorial.id}`}
    >
      <div className="aspect-square overflow-hidden">
        <img
          src={`data:image/jpeg;base64,${memorial.photo_base64}`}
          alt={memorial.name}
          className="w-full h-full object-cover"
        />
      </div>
      <div className="p-6">
        <h3 className="text-2xl font-medium mb-1" style={{ color: '#2D3748' }}>{memorial.name}</h3>
        <p className="text-sm mb-4" style={{ color: '#64748B' }}>{memorial.relationship}</p>
        {memorial.description && (
          <p className="text-sm mb-4 line-clamp-2" style={{ color: 'rgba(45, 55, 72, 0.8)' }}>{memorial.description}</p>
        )}
        <div className="flex gap-2">
          <Button
            data-testid={`chat-btn-${memorial.id}`}
            onClick={onChat}
            className="flex-1 rounded-full font-medium"
            style={{ backgroundColor: '#5D7B6F', color: 'white' }}
          >
            <MessageCircle size={16} className="mr-2" />
            Chat
          </Button>
          <Button
            data-testid={`delete-btn-${memorial.id}`}
            onClick={() => onDelete(memorial.id)}
            variant="outline"
            className="rounded-full"
            style={{ borderColor: 'rgba(226, 232, 240, 0.6)' }}
          >
            <Trash2 size={16} />
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

export default Dashboard;