import React, { createContext, useContext, useState, useEffect } from "react";
import { useLocation } from "wouter";
const NavigationContext = createContext<{
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  currentPath: string;
} | null>(null);
export const useNavigation = () => {
  const context = useContext(NavigationContext);
  if (!context)
    throw new Error("useNavigation must be used within NavigationProvider");
  return context;
};
export function NavigationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [location] = useLocation();
  const [isLoading, setIsLoading] = useState(false);
  const [prevLocation, setPrevLocation] = useState(location);
  const [currentPath, setCurrentPath] = useState(location);
  const [isInitial, setIsInitial] = useState(true);
  useEffect(() => {
    if (isInitial) {
      setIsInitial(false);
      setPrevLocation(location);
      return;
    }
    if (location !== prevLocation) {
      if (location === "/" || prevLocation === "/") {
        setPrevLocation(location);
        return;
      }
      const pathSegments = location.split("/").filter(Boolean);
      const pathName =
        pathSegments.length > 0 ? "/" + pathSegments.join("/") : "/dashboard";
      setCurrentPath(pathName);
      setIsLoading(true);
      setPrevLocation(location);
      const timer = setTimeout(() => setIsLoading(false), 400);
      return () => clearTimeout(timer);
    }
  }, [location, prevLocation, isInitial]);
  return (
    <NavigationContext.Provider
      value={{ isLoading, setIsLoading, currentPath }}
    >
      {" "}
      {children}{" "}
    </NavigationContext.Provider>
  );
}
