import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Shield, Download, Trash2, AlertCircle, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { AuthContext } from '@/App';
import axios from 'axios';

function AtlasSettings() {
  const navigate = useNavigate();
  const { API } = useContext(AuthContext);
  const [permissions, setPermissions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    fetchPermissions();
  }, []);

  const fetchPermissions = async () => {
    try {
      const response = await axios.get(`${API}/atlas/permissions`);
      setPermissions(response.data);
    } catch (error) {
      console.error('Error fetching permissions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePermissionToggle = async (key, value) => {
    setSaving(true);
    try {
      const response = await axios.put(`${API}/atlas/permissions`, { [key]: value });
      setPermissions(response.data);
      showMessage('success', 'Settings updated successfully');
    } catch (error) {
      console.error('Error updating permissions:', error);
      showMessage('error', 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  const handleExportData = async () => {
    try {
      const response = await axios.get(`${API}/atlas/export`);
      const dataStr = JSON.stringify(response.data, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `atlas-data-export-${new Date().toISOString()}.json`;
      link.click();
      showMessage('success', 'Data exported successfully');
    } catch (error) {
      console.error('Error exporting data:', error);
      showMessage('error', 'Failed to export data');
    }
  };

  const handleDeleteAllMemories = async () => {
    if (!window.confirm('Are you sure you want to delete ALL memories? This cannot be undone.')) return;
    
    try {
      const response = await axios.delete(`${API}/atlas/memories`);
      showMessage('success', `Deleted ${response.data.count} memories`);
    } catch (error) {
      console.error('Error deleting memories:', error);
      showMessage('error', 'Failed to delete memories');
    }
  };

  const showMessage = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 3000);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#F5F7FA' }}>
        <p style={{ color: '#64748B' }}>Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#F5F7FA' }}>
      {/* Header */}
      <div className="border-b" style={{ borderColor: 'rgba(226, 232, 240, 0.6)', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
        <div className="container max-w-4xl mx-auto px-6 py-6">
          <div className="flex items-center gap-4">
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
                <Shield size={24} className="text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-medium text-white">Privacy & Security</h1>
                <p className="text-sm text-white/80">Control what Atlas remembers</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Message Banner */}
      {message.text && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className={`border-b p-4 flex items-center gap-2 justify-center ${
            message.type === 'success' ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
          }`}
        >
          {message.type === 'success' ? <CheckCircle size={20} className="text-green-600" /> : <AlertCircle size={20} className="text-red-600" />}
          <span className={message.type === 'success' ? 'text-green-800' : 'text-red-800'}>{message.text}</span>
        </motion.div>
      )}

      {/* Content */}
      <div className="container max-w-4xl mx-auto px-6 py-8 space-y-8">
        {/* Memory Permissions */}
        <div className="bg-white rounded-2xl shadow-sm p-6">
          <h2 className="text-xl font-medium mb-4" style={{ color: '#2D3748' }}>What Atlas Can Remember</h2>
          <p className="text-sm mb-6" style={{ color: '#64748B' }}>Choose what types of information Atlas can store about you.</p>
          
          <div className="space-y-4">
            <PermissionToggle
              label="Preferences"
              description="Things you like, enjoy, or prefer"
              checked={permissions?.remember_preferences}
              onChange={(val) => handlePermissionToggle('remember_preferences', val)}
              disabled={saving}
            />
            <PermissionToggle
              label="Habits"
              description="Your routines and regular activities"
              checked={permissions?.remember_habits}
              onChange={(val) => handlePermissionToggle('remember_habits', val)}
              disabled={saving}
            />
            <PermissionToggle
              label="Facts"
              description="Personal information like name, job, location"
              checked={permissions?.remember_facts}
              onChange={(val) => handlePermissionToggle('remember_facts', val)}
              disabled={saving}
            />
            <PermissionToggle
              label="Emotional Contexts"
              description="Your emotional states and feelings"
              checked={permissions?.remember_emotional_contexts}
              onChange={(val) => handlePermissionToggle('remember_emotional_contexts', val)}
              disabled={saving}
            />
          </div>
        </div>

        {/* Proactive Features */}
        <div className="bg-white rounded-2xl shadow-sm p-6">
          <h2 className="text-xl font-medium mb-4" style={{ color: '#2D3748' }}>Proactive Assistance</h2>
          <p className="text-sm mb-6" style={{ color: '#64748B' }}>Allow Atlas to make suggestions and recommendations based on what it knows.</p>
          
          <PermissionToggle
            label="Proactive Suggestions"
            description="Atlas can offer reminders, suggestions, and insights when confidence is high (≥70%)"
            checked={permissions?.proactive_suggestions}
            onChange={(val) => handlePermissionToggle('proactive_suggestions', val)}
            disabled={saving}
          />
        </div>

        {/* Data Management */}
        <div className="bg-white rounded-2xl shadow-sm p-6">
          <h2 className="text-xl font-medium mb-4" style={{ color: '#2D3748' }}>Data Management</h2>
          <p className="text-sm mb-6" style={{ color: '#64748B' }}>Export or delete your Atlas data.</p>
          
          <div className="space-y-3">
            <Button
              data-testid="export-data-btn"
              onClick={handleExportData}
              variant="outline"
              className="w-full justify-start rounded-xl"
            >
              <Download size={18} className="mr-3" />
              Export All Data (JSON)
            </Button>
            <Button
              data-testid="delete-all-memories-btn"
              onClick={handleDeleteAllMemories}
              variant="outline"
              className="w-full justify-start rounded-xl text-red-600 hover:bg-red-50"
            >
              <Trash2 size={18} className="mr-3" />
              Delete All Memories
            </Button>
          </div>
        </div>

        {/* Privacy Notice */}
        <div className="bg-purple-50 rounded-2xl p-6 border border-purple-100">
          <h3 className="font-medium mb-2" style={{ color: '#667eea' }}>Your Privacy Matters</h3>
          <p className="text-sm" style={{ color: '#64748B' }}>
            Atlas stores your data locally in your account. Only you can access this information. 
            We use end-to-end practices to ensure your conversations and memories remain private.
            You can export or delete your data at any time.
          </p>
        </div>
      </div>
    </div>
  );
}

function PermissionToggle({ label, description, checked, onChange, disabled }) {
  return (
    <div className="flex items-center justify-between py-3 border-b" style={{ borderColor: 'rgba(226, 232, 240, 0.4)' }}>
      <div className="flex-1">
        <Label className="font-medium" style={{ color: '#2D3748' }}>{label}</Label>
        <p className="text-sm mt-1" style={{ color: '#64748B' }}>{description}</p>
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        data-testid={`toggle-${label.toLowerCase().replace(' ', '-')}`}
      />
    </div>
  );
}

export default AtlasSettings;