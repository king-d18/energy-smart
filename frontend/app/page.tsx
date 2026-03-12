"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

const particles = Array.from({ length: 18 }, (_, index) => ({
  id: index,
  left: `${(index * 13) % 100}%`,
  top: `${(index * 17) % 100}%`,
  delay: index * 0.2,
  duration: 7 + (index % 5),
}));

export default function LandingPage() {
  const router = useRouter();
  const [transitioning, setTransitioning] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (transitioning) {
      timer = setTimeout(() => {
        router.push("/control-center/overview");
      }, 760);
    }
    return () => {
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [router, transitioning]);

  const energyLines = useMemo(
    () =>
      Array.from({ length: 6 }, (_, index) => ({
        id: index,
        rotate: -8 + index * 5,
        delay: index * 0.35,
      })),
    []
  );

  return (
    <main className="soft-grid relative min-h-screen overflow-hidden bg-hero px-6 py-10">
      <div className="absolute inset-0 animate-aurora opacity-90">
        {energyLines.map((line) => (
          <motion.div
            key={line.id}
            className="absolute left-1/2 top-1/2 h-px w-[150vw] bg-gradient-to-r from-transparent via-sky-400/25 to-transparent"
            style={{ rotate: `${line.rotate}deg` }}
            initial={{ opacity: 0.1, scaleX: 0.7 }}
            animate={{ opacity: [0.1, 0.45, 0.1], scaleX: [0.72, 1, 0.76] }}
            transition={{ duration: 8, delay: line.delay, repeat: Infinity, ease: "easeInOut" }}
          />
        ))}
      </div>

      {particles.map((particle) => (
        <motion.span
          key={particle.id}
          className="absolute h-1.5 w-1.5 rounded-full bg-sky-300/45 shadow-[0_0_18px_rgba(96,165,250,0.55)]"
          style={{ left: particle.left, top: particle.top }}
          animate={{ y: [-12, 12, -12], opacity: [0.25, 0.9, 0.25], scale: [0.9, 1.5, 0.9] }}
          transition={{ duration: particle.duration, delay: particle.delay, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}

      <div className="relative z-10 flex min-h-[calc(100vh-5rem)] items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 36 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="glass-panel relative mx-auto max-w-4xl overflow-hidden rounded-[40px] border border-white/10 px-8 py-12 text-center shadow-glow md:px-14 md:py-16"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(105,169,255,0.18),transparent_50%)]" />
          <div className="relative z-10">
            <div className="status-pill mx-auto inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs uppercase tracking-[0.32em] text-sky-200/80">
              <Sparkles className="h-4 w-4" />
              Energy Intelligence Suite
            </div>
            <h1 className="mx-auto mt-8 max-w-3xl text-5xl font-semibold tracking-tight text-white md:text-7xl">
              Smart City Energy Intelligence
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-slate-300 md:text-xl">
              AI-powered forecasting for sustainable cities
            </p>

            <motion.button
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setTransitioning(true)}
              className="mt-10 inline-flex items-center gap-3 rounded-full border border-sky-300/30 bg-gradient-to-r from-sky-400/20 via-white/10 to-teal-300/20 px-7 py-4 text-base font-medium text-white shadow-[0_0_40px_rgba(105,169,255,0.25)] backdrop-blur-xl"
            >
              Enter Control Center
              <ArrowRight className="h-5 w-5" />
            </motion.button>
          </div>
        </motion.div>
      </div>

      <AnimatePresence>
        {transitioning ? (
          <motion.div
            initial={{ opacity: 0, scale: 1 }}
            animate={{ opacity: 1, scale: 1.06 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: [0.76, 0, 0.24, 1] }}
            className="fixed inset-0 z-20 bg-[radial-gradient(circle_at_center,rgba(105,169,255,0.3),transparent_30%),linear-gradient(180deg,#02040a_0%,#020816_100%)]"
          >
            <div className="flex h-full items-center justify-center">
              <motion.div
                initial={{ opacity: 0.2, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4 }}
                className="status-pill rounded-full px-6 py-3 text-sm uppercase tracking-[0.34em] text-sky-100"
              >
                Initializing control center
              </motion.div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </main>
  );
}
