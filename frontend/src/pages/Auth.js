import React, { useState, useContext } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthContext } from '@/App';
import axios from 'axios';

function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({ email: '', password: '', name: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, API } = useContext(AuthContext);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const endpoint = isLogin ? `${API}/auth/login` : `${API}/auth/signup`;
      const payload = isLogin
        ? { email: formData.email, password: formData.password }
        : { email: formData.email, password: formData.password, name: formData.name };

      const response = await axios.post(endpoint, payload);
      login(response.data.access_token, response.data.user);
    } catch (err) {
      setError(err.response?.data?.detail || 'An error occurred');
    } finally {
      setLoading(false);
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
          {/* Logo */}
          <div className="flex justify-center mb-6">
            <img 
              src="/logos/atlas-logo.png" 
              alt="ATLAS AI" 
              className="h-12"
              data-testid="atlas-logo-auth"
            />
          </div>

          <h2 
            className="text-3xl md:text-4xl font-semibold leading-tight text-center mb-2" 
            style={{ color: '#0F2E29', fontFamily: 'Poppins, sans-serif' }}
          >
            {isLogin ? 'Welcome Back' : 'Get Started'}
          </h2>
          <p className="text-center mb-8" style={{ color: '#1F5A4E' }}>
            {isLogin ? 'Sign in to continue' : 'Create your account'}
          </p>

          <form data-testid="auth-form" onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <Label htmlFor="name" className="text-sm" style={{ color: '#0F2E29' }}>Name</Label>
                <Input
                  id="name"
                  data-testid="name-input"
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required={!isLogin}
                  className="mt-1 rounded-xl transition-all focus:ring-2"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.7)',
                    borderColor: 'rgba(121, 198, 182, 0.3)'
                  }}
                />
              </div>
            )}

            <div>
              <Label htmlFor="email" className="text-sm" style={{ color: '#0F2E29' }}>Email</Label>
              <Input
                id="email"
                data-testid="email-input"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
                className="mt-1 rounded-xl transition-all focus:ring-2"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.7)',
                  borderColor: 'rgba(121, 198, 182, 0.3)'
                }}
              />
            </div>

            <div>
              <Label htmlFor="password" className="text-sm" style={{ color: '#0F2E29' }}>Password</Label>
              <Input
                id="password"
                data-testid="password-input"
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
                className="mt-1 rounded-xl transition-all focus:ring-2"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.7)',
                  borderColor: 'rgba(121, 198, 182, 0.3)'
                }}
              />
            </div>

            {error && (
              <div data-testid="error-message" className="text-sm text-red-600 text-center">
                {error}
              </div>
            )}

            <Button
              data-testid="submit-btn"
              type="submit"
              disabled={loading}
              className="w-full rounded-full px-8 py-6 text-lg font-medium shadow-md transition-all duration-300 hover:shadow-lg"
              style={{ 
                background: 'linear-gradient(135deg, #79C6B6 0%, #5FAF9F 50%, #1F5A4E 100%)',
                color: 'white' 
              }}
            >
              {loading ? 'Please wait...' : isLogin ? 'Sign In' : 'Create Account'}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <button
              data-testid="toggle-auth-mode"
              onClick={() => {
                setIsLogin(!isLogin);
                setError('');
              }}
              className="text-sm hover:underline transition-colors"
              style={{ color: '#5FAF9F' }}
            >
              {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default Auth;
