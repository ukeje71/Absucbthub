import React from "react"
import { useEffect } from 'react';
import { RouterProvider } from 'react-router';
import { AppProvider } from './context/AppContext';
import { router } from './routes';
import { Toaster } from './components/ui/sonner';
import { registerServiceWorker } from './utils/registerServiceWorker';
// Vercel Insight
import { SpeedInsights } from "@vercel/speed-insights/react"

export default function App() {
  useEffect(() => {
    registerServiceWorker();
  }, []);

  return (
    <AppProvider>
      <RouterProvider router={router} />
      <Toaster />
      <SpeedInsights/>
    </AppProvider>
  );
}
