import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, motion } from 'framer-motion';
import './styles/game.css';
import './styles/app.css';

function App() {
  useEffect(() => {
    // Load the preserved game engine only after its host DOM is mounted.
    void import('./game/engine.ts');
  }, []);

  return (
    <AnimatePresence mode="wait">
      <>
      <canvas id="ocean" aria-hidden="true" />
      <div id="scanlines" aria-hidden="true" />
      <motion.div
        className="shell"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
      >
        <header>
          <div className="brand">STACK<span>HOP</span></div>
          <div className="row">
            <button className="quiet" id="homeBtn">⌂ MODES</button>
            <button className="quiet" id="soundBtn" aria-pressed="true">♫ SOUND ON</button>
          </div>
        </header>
        <main id="app" aria-live="polite" />
        <div className="footer">DAILY TECH TRIVIA · BUILT FOR DEVELOPERS &amp; EE · <button id="creditsBtn">ABOUT</button></div>
      </motion.div>
      <div id="toast" role="status" aria-live="polite" />
      </>
    </AnimatePresence>
  );
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
