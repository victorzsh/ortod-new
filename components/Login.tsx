
import React, { useState } from 'react';
import { supabase } from '../services/supabase';
import { Activity, Lock, Mail, Loader2, ArrowRight } from 'lucide-react';

export const Login = () => {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [message, setMessage] = useState<{ text: string, type: 'error' | 'success' } | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
        });
        if (error) throw error;
        setMessage({ text: 'Cadastro realizado! Verifique seu email para confirmar ou faça login se o auto-confirm estiver ativo.', type: 'success' });
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      }
    } catch (error: any) {
      setMessage({ text: error.message || 'Ocorreu um erro. Verifique suas credenciais.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans text-slate-900 bg-noise">
      <div className="bg-white/80 backdrop-blur-xl border border-white shadow-[0_20px_50px_-12px_rgba(0,0,0,0.1)] rounded-[32px] w-full max-w-md overflow-hidden flex flex-col relative animate-in fade-in zoom-in-95 duration-500">
        
        {/* Decorative Top */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"></div>

        {/* Header */}
        <div className="p-10 pb-0 text-center">
            <div className="w-16 h-16 bg-black text-white rounded-2xl mx-auto flex items-center justify-center mb-6 shadow-xl shadow-slate-200">
               <Activity className="w-8 h-8" />
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900 mb-2 tracking-tight">DentalAI</h1>
            <p className="text-slate-500 text-sm font-medium">Sua plataforma inteligente de ortodontia.</p>
        </div>
        
        {/* Form */}
        <div className="p-10 pt-8">
           <form onSubmit={handleAuth} className="space-y-5">
              <div className="space-y-2">
                <div className="relative group">
                  <Mail className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-black" />
                  <input 
                    type="email" 
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-12 pr-4 py-4 bg-slate-50 border-none rounded-2xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-4 focus:ring-slate-200/50 transition-all placeholder:text-slate-400"
                    placeholder="Email"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="relative group">
                  <Lock className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-black" />
                  <input 
                    type="password" 
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-12 pr-4 py-4 bg-slate-50 border-none rounded-2xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-4 focus:ring-slate-200/50 transition-all placeholder:text-slate-400"
                    placeholder="Senha"
                  />
                </div>
              </div>

              {message && (
                <div className={`p-4 rounded-2xl text-xs font-bold flex items-start gap-2 ${message.type === 'error' ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'}`}>
                  {message.text}
                </div>
              )}

              <button 
                type="submit" 
                disabled={loading}
                className="w-full py-4 bg-black text-white rounded-2xl font-bold text-sm shadow-xl shadow-slate-200 transition-all active:scale-[0.98] hover:bg-slate-900 flex items-center justify-center gap-2 group mt-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                  <>
                    <span>{isSignUp ? 'Criar Conta' : 'Entrar'}</span>
                    {!isSignUp && <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />}
                  </>
                )}
              </button>
           </form>

           <div className="mt-8 pt-6 border-t border-slate-50 text-center">
             <button 
               type="button"
               onClick={() => { setIsSignUp(!isSignUp); setMessage(null); }}
               className="text-xs text-slate-500 hover:text-black font-bold transition-colors"
             >
               {isSignUp ? 'Já tem uma conta? Faça Login' : 'Novo por aqui? Crie sua conta'}
             </button>
           </div>
        </div>
      </div>
    </div>
  );
};
