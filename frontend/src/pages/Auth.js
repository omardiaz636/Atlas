import React, { useState, useContext } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthContext } from '@/App';
import axios from 'axios';

function Auth() {
  const [mode, setMode] = useState('login'); // login, signup, forgot, reset
  const [formData, setFormData] = useState({ email: '', password: '', name: '', newPassword: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, API } = useContext(AuthContext);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      if (mode === 'login') {
        const response = await axios.post(`${API}/auth/login`, {
          email: formData.email,
          password: formData.password
        });
        login(response.data.access_token, response.data.user);
      } else if (mode === 'signup') {
        const response = await axios.post(`${API}/auth/signup`, {
          email: formData.email,
          password: formData.password,
          name: formData.name
        });
        login(response.data.access_token, response.data.user);
      } else if (mode === 'forgot') {
        // Check if email exists
        await axios.post(`${API}/auth/forgot-password`, { email: formData.email });
        setSuccess('Email verified! You can now set a new password.');
        setMode('reset');
      } else if (mode === 'reset') {
        if (formData.newPassword !== formData.confirmPassword) {
          setError('Passwords do not match');
          setLoading(false);
          return;
        }
        if (formData.newPassword.length < 6) {
          setError('Password must be at least 6 characters');
          setLoading(false);
          return;
        }
        await axios.post(`${API}/auth/reset-password`, {
          email: formData.email,
          new_password: formData.newPassword
        });
        setSuccess('Password reset successfully! You can now sign in.');
        setMode('login');
        setFormData({ ...formData, password: '', newPassword: '', confirmPassword: '' });
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (newMode) => {
    setMode(newMode);
    setError('');
    setSuccess('');
  };

  const getTitle = () => {
    switch (mode) {
      case 'signup': return 'Get Started';
      case 'forgot': return 'Forgot Password';
      case 'reset': return 'Reset Password';
      default: return 'Welcome Back';
    }
  };

  const getSubtitle = () => {
    switch (mode) {
      case 'signup': return 'Create your account';
      case 'forgot': return 'Enter your email to reset password';
      case 'reset': return 'Set your new password';
      default: return 'Sign in to continue';
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6" style={{ backgroundColor: '#F4FBF9' }}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
        className="w-full max-w-md"
      >
        <div className="glass rounded-2xl shadow-lg p-8">
          {/* Back button for forgot/reset */}
          {(mode === 'forgot' || mode === 'reset') && (
            <button
              onClick={() => switchMode('login')}
              className="flex items-center gap-2 mb-4 text-sm hover:underline"
              style={{ color: '#5FAF9F' }}
            >
              <ArrowLeft size={16} />
              Back to Sign In
            </button>
          )}

          {/* Logo */}
          <div className="flex justify-center mb-6">
            <img 
              src="/logos/atlas-logo.png" 
              alt="ATLAS AI" 
              className="h-6"
              data-testid="atlas-logo-auth"
            />
          </div>

          <h2 
            className="text-3xl md:text-4xl font-semibold leading-tight text-center mb-2" 
            style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}
          >
            {getTitle()}
          </h2>
          <p className="text-center mb-8" style={{ color: '#1F5A4E' }}>
            {getSubtitle()}
          </p>

          <form data-testid="auth-form" onSubmit={handleSubmit} className="space-y-4">
            {/* Name field for signup */}
            {mode === 'signup' && (
              <div>
                <Label htmlFor="name" className="text-sm" style={{ color: '#0F2E29' }}>Name</Label>
                <Input
                  id="name"
                  data-testid="name-input"
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  className="mt-1 rounded-xl"
                  style={{ backgroundColor: 'rgba(255, 255, 255, 0.7)', borderColor: 'rgba(121, 198, 182, 0.3)' }}
                />
              </div>
            )}

            {/* Email field */}
            {(mode === 'login' || mode === 'signup' || mode === 'forgot') && (
              <div>
                <Label htmlFor="email" className="text-sm" style={{ color: '#0F2E29' }}>Email</Label>
                <Input
                  id="email"
                  data-testid="email-input"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  disabled={mode === 'reset'}
                  className="mt-1 rounded-xl"
                  style={{ backgroundColor: 'rgba(255, 255, 255, 0.7)', borderColor: 'rgba(121, 198, 182, 0.3)' }}
                />
              </div>
            )}

            {/* Password field for login/signup */}
            {(mode === 'login' || mode === 'signup') && (
              <div>
                <Label htmlFor="password" className="text-sm" style={{ color: '#0F2E29' }}>Password</Label>
                <Input
                  id="password"
                  data-testid="password-input"
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                  className="mt-1 rounded-xl"
                  style={{ backgroundColor: 'rgba(255, 255, 255, 0.7)', borderColor: 'rgba(121, 198, 182, 0.3)' }}
                />
              </div>
            )}

            {/* New password fields for reset */}
            {mode === 'reset' && (
              <>
                <div className="p-3 rounded-xl text-sm" style={{ backgroundColor: 'rgba(95, 175, 159, 0.1)', color: '#1F5A4E' }}>
                  Resetting password for: <strong>{formData.email}</strong>
                </div>
                <div>
                  <Label htmlFor="newPassword" className="text-sm" style={{ color: '#0F2E29' }}>New Password</Label>
                  <Input
                    id="newPassword"
                    data-testid="new-password-input"
                    type="password"
                    value={formData.newPassword}
                    onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                    required
                    minLength={6}
                    className="mt-1 rounded-xl"
                    style={{ backgroundColor: 'rgba(255, 255, 255, 0.7)', borderColor: 'rgba(121, 198, 182, 0.3)' }}
                  />
                </div>
                <div>
                  <Label htmlFor="confirmPassword" className="text-sm" style={{ color: '#0F2E29' }}>Confirm Password</Label>
                  <Input
                    id="confirmPassword"
                    data-testid="confirm-password-input"
                    type="password"
                    value={formData.confirmPassword}
                    onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                    required
                    className="mt-1 rounded-xl"
                    style={{ backgroundColor: 'rgba(255, 255, 255, 0.7)', borderColor: 'rgba(121, 198, 182, 0.3)' }}
                  />
                </div>
              </>
            )}

            {/* Error message */}
            {error && (
              <div data-testid="error-message" className="text-sm text-red-600 text-center p-2 rounded-lg" style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)' }}>
                {error}
              </div>
            )}

            {/* Success message */}
            {success && (
              <div data-testid="success-message" className="text-sm text-center p-2 rounded-lg" style={{ backgroundColor: 'rgba(95, 175, 159, 0.1)', color: '#1F5A4E' }}>
                {success}
              </div>
            )}

            {/* Submit button */}
            <Button
              data-testid="submit-btn"
              type="submit"
              disabled={loading}
              className="w-full rounded-full px-8 py-6 text-lg font-medium shadow-md transition-all duration-300 hover:shadow-lg"
              style={{ background: 'linear-gradient(135deg, #79C6B6 0%, #5FAF9F 50%, #1F5A4E 100%)', color: 'white' }}
            >
              {loading ? 'Please wait...' : 
                mode === 'login' ? 'Sign In' : 
                mode === 'signup' ? 'Create Account' : 
                mode === 'forgot' ? 'Verify Email' : 
                'Reset Password'}
            </Button>
          </form>

          {/* Toggle links */}
          <div className="mt-6 text-center space-y-2">
            {mode === 'login' && (
              <>
                <button
                  data-testid="forgot-password-link"
                  onClick={() => switchMode('forgot')}
                  className="text-sm hover:underline block w-full"
                  style={{ color: '#5FAF9F' }}
                >
                  Forgot password?
                </button>
                <button
                  data-testid="toggle-auth-mode"
                  onClick={() => switchMode('signup')}
                  className="text-sm hover:underline block w-full"
                  style={{ color: '#5FAF9F' }}
                >
                  Don't have an account? Sign up
                </button>
              </>
            )}
            {mode === 'signup' && (
              <button
                data-testid="toggle-auth-mode"
                onClick={() => switchMode('login')}
                className="text-sm hover:underline"
                style={{ color: '#5FAF9F' }}
              >
                Already have an account? Sign in
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default Auth;
