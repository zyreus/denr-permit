import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import { isAdmin } from '../../utils/helpers';
import { authAPI } from '../../services/api';

const modules = [
  { key: 'wood_processing', title: 'Wood Processing Permit (W.P.P)', description: 'Manage wood processing permit records and monitoring.' },
  { key: 'lumber_dealer', title: 'Lumber Dealer (L.D)', description: 'Manage lumber dealer permit records and monitoring.' },
];

export default function PermitModuleSelection() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selected, setSelected] = useState('wood_processing');

  const handleSelectModule = async (moduleKey) => {
    try {
      await authAPI.selectPermitModule(moduleKey);
    } catch {
      // Do not enter a portal when the server did not persist the selection.
      return;
    }
    localStorage.setItem('permitModule', moduleKey);
    setSelected(moduleKey);
    const target = isAdmin(user?.role) ? '/admin/dashboard' : '/client/dashboard';
    navigate(target);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f7faf9] p-6">
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-5xl">
        <div className="rounded-[2rem] bg-white px-8 py-10 shadow-xl shadow-slate-200/40">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-semibold text-slate-900">Select Permit Module</h2>
            <p className="text-slate-500 mt-2 text-sm sm:text-base">Choose the permit type to continue to your dashboard.</p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {modules.map((module) => (
              <button
                key={module.key}
                type="button"
                onClick={() => handleSelectModule(module.key)}
                className="text-left rounded-[1.75rem] border-2 border-slate-200 p-6 transition-all duration-300 transform bg-white shadow-sm hover:border-primary/50 hover:bg-primary/5 hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
              >
                <div className="text-sm font-semibold text-primary uppercase tracking-[0.12em]">Permit Module</div>
                <h3 className="mt-4 text-2xl font-bold text-slate-900">{module.title}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-600">{module.description}</p>
              </button>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
