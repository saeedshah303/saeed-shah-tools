import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { ToastContainer } from './components/layout/ToastContainer';
import { HomeDashboard } from './components/sections/HomeDashboard';
import { ToolRenderer } from './components/tools/ToolRenderer';

function MainLayout() {
  const { activeToolId } = useApp();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <Header />
      <main className="flex-1">
        {activeToolId ? <ToolRenderer toolId={activeToolId} /> : <HomeDashboard />}
      </main>
      <Footer />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainLayout />
    </AppProvider>
  );
}
