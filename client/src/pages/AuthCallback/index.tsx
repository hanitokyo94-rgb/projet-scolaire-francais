import { useEffect } from "react";
import { useLocation } from "wouter";

export default function AuthCallback() {
  const [, setLocation] = useLocation();

  useEffect(() => {
    const timer = setTimeout(() => {
      window.dispatchEvent(new CustomEvent("login_success"));
      setLocation("/dashboard");
    }, 2000);
    return () => clearTimeout(timer);
  }, [setLocation]);

  return null;
}
