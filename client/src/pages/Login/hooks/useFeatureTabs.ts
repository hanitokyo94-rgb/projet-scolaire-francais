import { useState, useEffect } from "react";
import { FEATURES } from "../components/FeaturesData";

export const useFeatureTabs = () => {
  const [activeFeature, setActiveFeature] = useState(0);
  const [tabProgress, setTabProgress] = useState(0);

  useEffect(() => {
    setTabProgress(0);
    const DURATION = 4000;
    const TICK = 100;
    let elapsed = 0;
    const interval = setInterval(() => {
      elapsed += TICK;
      const pct = Math.min((elapsed / DURATION) * 100, 100);
      setTabProgress(pct);
      if (elapsed >= DURATION) {
        setActiveFeature((prev) => (prev + 1) % FEATURES.length);
        elapsed = 0;
      }
    }, TICK);
    return () => clearInterval(interval);
  }, [activeFeature]);

  return { activeFeature, setActiveFeature, tabProgress, setTabProgress };
};
