import  React from "react";
import { useEffect } from 'react';
import { RouterProvider } from 'react-router';
import { AppProvider, useApp } from './context/AppContext';
import { router } from './routes';
import { Toaster } from './components/ui/sonner';
import { registerServiceWorker } from './utils/registerServiceWorker';

function AppContent() {
  const { loading } = useApp();

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-sm text-zinc-500">
        Loading your study space...
      </div>
    );
  }

  return (
    <>
      <RouterProvider router={router} />
      <Toaster />
    </>
  );
}

export default function App() {
  useEffect(() => {
    registerServiceWorker();
  }, []);

  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
