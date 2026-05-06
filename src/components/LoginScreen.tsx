import React, { useState } from 'react';
import { auth } from '../lib/firebase';
import { Mail, Lock, AlertCircle, Heart, CheckCircle, ArrowLeft } from 'lucide-react';
import { api } from '../services/api';

interface LoginProps {
  onLoginSuccess: () => void;
}

export function LoginScreen({ onLoginSuccess }: LoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [error, setError] = useState('');
  const [isConfirmationSent, setIsConfirmationSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const formatAuthError = (err: any) => {
    if (!err) return 'Authentication failed';
    
    // Handle Supabase error structure
    const msg = err.message || err.msg || (typeof err === 'string' ? err : '');
    
    if (msg.toLowerCase().includes('too many requests') || err.status === 429) {
      return 'Too many sign-up attempts. Please wait a few minutes or increase the "Signup Rate Limit" in your Supabase Auth Settings.';
    }
    if (msg.includes('Invalid login credentials')) return 'Incorrect email or password.';
    if (msg.includes('User already registered')) return 'This email is already in use. Try signing in instead.';
    
    return msg || 'An unexpected error occurred';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    if (isSignUp && !fullName.trim()) {
      setError('Please enter your full name.');
      setLoading(false);
      return;
    }

    try {
      let result;
      if (isSignUp) {
        result = await auth.signUp({ email, password, options: { data: { full_name: fullName.trim() } } });
        if (result.data?.user && !result.data?.session && result.data?.user?.identities?.length === 0) {
          setIsConfirmationSent(true);
          setLoading(false);
          return;
        }
      } else {
        result = await auth.signInWithPassword({ email, password });
      }

      // If Supabase is configured to require email confirmation, session will be null
      if (isSignUp && result.data?.user && !result.data?.session) {
        setIsConfirmationSent(true);
      }
      
      if (result.error) throw result.error;
      onLoginSuccess();
    } catch (err: any) {
      setError(formatAuthError(err));
      setLoading(false);
    } finally {
      if (!isConfirmationSent) setLoading(false);
    }
  };

  if (isConfirmationSent) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-brand-orange via-orange-100 to-orange-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-3xl shadow-2xl p-8 text-center space-y-6">
            <div className="flex justify-center">
              <div className="w-20 h-20 bg-green-50 rounded-full flex items-center justify-center">
                <CheckCircle className="w-10 h-10 text-green-500" />
              </div>
            </div>
            
            <div className="space-y-2">
              <h2 className="text-2xl font-black text-gray-900">Check your email</h2>
              <p className="text-gray-500">
                We've sent a confirmation link to <span className="font-semibold text-gray-900">{email}</span>. 
                Please click the link to activate your account.
              </p>
            </div>

            <button
              onClick={() => {
                setIsConfirmationSent(false);
                setIsSignUp(false);
              }}
              className="flex items-center justify-center gap-2 w-full text-gray-500 hover:text-brand-orange font-semibold transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-orange via-orange-100 to-orange-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-2xl p-8 space-y-8">
          <div className="text-center">
            <h1 className="text-3xl font-black text-gray-900 mb-2">ADW</h1>
            <p className="text-gray-500">Order & Service Management</p>
          </div>

          <div className="space-y-4">
            {/* Email Authentication */}
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your@email.com"
                      className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange transition-all"
                      required
                    />
                  </div>
                </div>

                {isSignUp && (
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Full Name</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" /> {/* Reusing Mail icon for simplicity */}
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Your Full Name"
                        className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange transition-all"
                        required={isSignUp}
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange transition-all"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-brand-orange text-white py-3 rounded-xl font-bold hover:bg-brand-orange-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Loading...' : isSignUp ? 'Create Account' : 'Sign In'}
                </button>
              </form>

            {/* Error Display */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
                <p className="text-sm text-red-700">{error}</p>
              </div>
            )}
          </div>

          {/* Toggle for Email Auth */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-white text-gray-500">
                {isSignUp ? 'Already have an account?' : "Don't have an account?"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsSignUp(!isSignUp)}
            className="w-full py-3 border-2 border-gray-200 text-gray-700 font-semibold rounded-xl hover:border-brand-orange hover:text-brand-orange transition-colors"
          >
            {isSignUp ? 'Sign In Instead' : 'Create New Account'}
          </button>
        </div>

        <p className="text-center text-gray-500 text-xs mt-6 flex items-center justify-center gap-1">
          <Heart className="w-3.5 h-3.5 text-red-500" />
          made with love by handysolver @2026
        </p>
      </div>
    </div>
  );
}
