import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, LogOut, Trash2, MessageCircle } from 'lucide-react';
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
    
    if (!formData.photo) {
      alert('Please upload a photo');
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
      console.error('Error creating profile:', error);
      alert('Failed to create profile');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (memorialId) => {
    if (!window.confirm('Are you sure you want to delete this profile?')) return;

    try {
      await axios.delete(`${API}/memorials/${memorialId}`);
      fetchMemorials();
    } catch (error) {
      console.error('Error deleting profile:', error);
    }
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#F4FBF9' }}>
      {/* Header */}
      <div className="border-b glass" style={{ borderColor: 'rgba(121, 198, 182, 0.2)' }}>
        <div className="container max-w-7xl mx-auto px-6 md:px-12 lg:px-24 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <img 
                src="/logos/atlas-logo.png" 
                alt="ATLAS AI" 
                className="h-10"
                data-testid="atlas-logo-dashboard"
              />
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm hidden sm:block" style={{ color: '#1F5A4E' }}>
                Welcome, {user?.name}
              </span>
              <Button
                data-testid="logout-btn"
                onClick={logout}
                variant="ghost"
                className="rounded-full hover:bg-opacity-10 font-medium"
                style={{ color: '#5FAF9F' }}
              >
                <LogOut size={18} className="mr-2" />
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="container max-w-7xl mx-auto px-6 md:px-12 lg:px-24 py-12">
        {loading ? (
          <div className="text-center py-12">
            <div 
              className="inline-block w-8 h-8 border-4 rounded-full animate-spin"
              style={{ borderColor: '#79C6B6', borderTopColor: 'transparent' }}
            />
            <p className="mt-4" style={{ color: '#1F5A4E' }}>Loading...</p>
          </div>
        ) : (
          <>
            {memorials.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center py-12"
              >
                <div className="max-w-md mx-auto">
                  <h2 
                    className="text-2xl md:text-3xl font-semibold mb-4" 
                    style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}
                  >
                    Create Your First Profile
                  </h2>
                  <p className="mb-8" style={{ color: '#1F5A4E' }}>
                    Add a photo and describe someone's personality to start chatting.
                  </p>
                  <Dialog open={showDialog} onOpenChange={setShowDialog}>
                    <DialogTrigger asChild>
                      <Button
                        data-testid="create-first-memorial-btn"
                        className="rounded-full px-8 py-6 text-lg font-medium shadow-lg"
                        style={{ 
                          background: 'linear-gradient(135deg, #79C6B6 0%, #5FAF9F 50%, #1F5A4E 100%)',
                          color: 'white' 
                        }}
                      >
                        <Plus size={20} className="mr-2" />
                        Create Profile
                      </Button>
                    </DialogTrigger>
                    <ProfileDialog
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
                  <h2 
                    className="text-xl md:text-2xl font-semibold" 
                    style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}
                  >
                    Your Profiles
                  </h2>
                  <Dialog open={showDialog} onOpenChange={setShowDialog}>
                    <DialogTrigger asChild>
                      <Button
                        data-testid="add-memorial-btn"
                        className="rounded-full px-6 py-3 font-medium shadow-md"
                        style={{ 
                          background: 'linear-gradient(135deg, #79C6B6 0%, #5FAF9F 50%, #1F5A4E 100%)',
                          color: 'white' 
                        }}
                      >
                        <Plus size={18} className="mr-2" />
                        Add Profile
                      </Button>
                    </DialogTrigger>
                    <ProfileDialog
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
                    <ProfileCard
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

function ProfileDialog({ formData, setFormData, handlePhotoChange, handleSubmit, uploading }) {
  return (
    <DialogContent className="rounded-2xl glass">
      <DialogHeader>
        <DialogTitle 
          className="text-xl font-semibold" 
          style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}
        >
          Create Profile
        </DialogTitle>
        <DialogDescription className="text-sm" style={{ color: '#1F5A4E' }}>
          Add a photo and describe the person's personality.
        </DialogDescription>
      </DialogHeader>
      <form data-testid="memorial-form" onSubmit={handleSubmit} className="space-y-4 mt-4">
        <div>
          <Label htmlFor="name" style={{ color: '#0F2E29' }}>Name</Label>
          <Input
            id="name"
            data-testid="memorial-name-input"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            className="rounded-xl"
            style={{ borderColor: 'rgba(121, 198, 182, 0.3)' }}
          />
        </div>
        <div>
          <Label htmlFor="relationship" style={{ color: '#0F2E29' }}>Relationship</Label>
          <Input
            id="relationship"
            data-testid="memorial-relationship-input"
            value={formData.relationship}
            onChange={(e) => setFormData({ ...formData, relationship: e.target.value })}
            placeholder="e.g., Friend, Mother, Colleague"
            required
            className="rounded-xl"
            style={{ borderColor: 'rgba(121, 198, 182, 0.3)' }}
          />
        </div>
        <div>
          <Label htmlFor="description" style={{ color: '#0F2E29' }}>Personality Description</Label>
          <Textarea
            id="description"
            data-testid="memorial-description-input"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Describe their personality, speaking style, interests..."
            className="rounded-xl"
            style={{ borderColor: 'rgba(121, 198, 182, 0.3)' }}
            rows={3}
          />
        </div>
        <div>
          <Label htmlFor="photo" style={{ color: '#0F2E29' }}>Photo</Label>
          <Input
            id="photo"
            data-testid="memorial-photo-input"
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp"
            onChange={handlePhotoChange}
            className="rounded-xl"
            style={{ borderColor: 'rgba(121, 198, 182, 0.3)' }}
          />
          {formData.photo ? (
            <div className="mt-2">
              <img src={formData.photo} alt="Preview" className="w-24 h-24 object-cover rounded-xl" />
              <p className="text-xs mt-1" style={{ color: '#5FAF9F' }}>Photo uploaded</p>
            </div>
          ) : (
            <p className="text-xs mt-1" style={{ color: '#1F5A4E' }}>Select a photo</p>
          )}
        </div>
        <Button
          data-testid="create-memorial-submit-btn"
          type="submit"
          disabled={uploading}
          className="w-full rounded-full py-6 font-medium"
          style={{ 
            background: 'linear-gradient(135deg, #79C6B6 0%, #5FAF9F 50%, #1F5A4E 100%)',
            color: 'white' 
          }}
        >
          {uploading ? 'Creating...' : 'Create Profile'}
        </Button>
      </form>
    </DialogContent>
  );
}

function ProfileCard({ memorial, onDelete, onChat }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass rounded-2xl shadow-md hover:shadow-lg transition-all duration-300 overflow-hidden"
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
        <h3 
          className="text-xl font-semibold mb-1" 
          style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}
        >
          {memorial.name}
        </h3>
        <p className="text-sm mb-3" style={{ color: '#5FAF9F' }}>{memorial.relationship}</p>
        {memorial.description && (
          <p className="text-sm mb-4 line-clamp-2" style={{ color: '#1F5A4E' }}>{memorial.description}</p>
        )}
        <div className="flex gap-2">
          <Button
            data-testid={`chat-btn-${memorial.id}`}
            onClick={onChat}
            className="flex-1 rounded-full font-medium"
            style={{ 
              background: 'linear-gradient(135deg, #79C6B6 0%, #5FAF9F 50%, #1F5A4E 100%)',
              color: 'white' 
            }}
          >
            <MessageCircle size={16} className="mr-2" />
            Chat
          </Button>
          <Button
            data-testid={`delete-btn-${memorial.id}`}
            onClick={() => onDelete(memorial.id)}
            variant="outline"
            className="rounded-full"
            style={{ borderColor: 'rgba(121, 198, 182, 0.4)', color: '#1F5A4E' }}
          >
            <Trash2 size={16} />
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

export default Dashboard;
