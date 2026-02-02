import React, { useState, useContext } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthContext } from '@/App';
import axios from 'axios';
import { Leaf } from 'lucide-react';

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
    <div className="min-h-screen flex items-center justify-center px-6" style={{ backgroundColor: '#FAF9F6' }}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
        className="w-full max-w-md"
      >
        <div className="bg-white border rounded-2xl shadow-sm p-8" style={{ borderColor: 'rgba(226, 232, 240, 0.6)' }}>
          {/* Logo */}
          <div className="flex justify-center mb-6">
            <div className="p-3 rounded-full" style={{ backgroundColor: 'rgba(93, 123, 111, 0.1)' }}>
              <Leaf size={32} style={{ color: '#5D7B6F' }} />
            </div>
          </div>

          <h2 className="text-4xl md:text-5xl font-normal leading-tight text-center mb-2" style={{ color: '#2D3748' }}>
            {isLogin ? 'Welcome Back' : 'Begin Here'}
          </h2>
          <p className="text-center mb-8" style={{ color: '#64748B' }}>
            {isLogin ? 'Continue your journey of remembrance' : 'Create a space for connection'}
          </p>

          <form data-testid="auth-form" onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <Label htmlFor="name" className="text-sm" style={{ color: '#2D3748' }}>Name</Label>
                <Input
                  id="name"
                  data-testid="name-input"
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required={!isLogin}
                  className="mt-1 rounded-xl transition-all"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.5)',
                    borderColor: 'rgba(226, 232, 240, 0.6)'
                  }}
                />
              </div>
            )}

            <div>
              <Label htmlFor="email" className="text-sm" style={{ color: '#2D3748' }}>Email</Label>
              <Input
                id="email"
                data-testid="email-input"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
                className="mt-1 rounded-xl transition-all"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.5)',
                  borderColor: 'rgba(226, 232, 240, 0.6)'
                }}
              />
            </div>

            <div>
              <Label htmlFor="password" className="text-sm" style={{ color: '#2D3748' }}>Password</Label>
              <Input
                id="password"
                data-testid="password-input"
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
                className="mt-1 rounded-xl transition-all"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.5)',
                  borderColor: 'rgba(226, 232, 240, 0.6)'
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
              className="w-full rounded-full px-8 py-6 text-lg font-medium shadow-sm transition-all duration-300"
              style={{ backgroundColor: '#5D7B6F', color: 'white' }}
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
              className="text-sm hover:underline"
              style={{ color: '#5D7B6F' }}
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