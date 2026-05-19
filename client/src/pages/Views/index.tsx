import { useEffect, useState } from "react";
import { Link } from "wouter";
import { 
  Star, 
  Settings2, 
  Plus, 
  Layers, 
  BookOpen, 
  Diamond 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { CreateViewDialog } from "@/components/CreateViewDialog";
import { useViews } from "@/hooks/use-views";
import { motion } from "framer-motion";

export default function ViewsPage() {
  const [activeTab, setActiveTab] = useState<"issues" | "projects">("issues");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const isAr = lang === "ar";
  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h);
    return () => window.removeEventListener("lang-change", h);
  }, []);
  const { data: views, isLoading } = useViews();

  return (
    <div dir={isAr ? "rtl" : "ltr"} className="min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-primary/20">
      {/* Header */}
      <header className="border-b border-border sticky top-0 bg-background/80 backdrop-blur-md z-10">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-medium text-foreground tracking-tight">Views</h1>
            <button className="text-muted-foreground hover:text-yellow-400 transition-colors duration-200">
              <Star className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
              <Settings2 className="w-4 h-4" />
            </Button>
            <Button 
              size="sm" 
              variant="outline" 
              className="h-8 gap-1.5 text-xs font-medium border-border bg-transparent hover:bg-muted/50 transition-all"
              onClick={() => setIsDialogOpen(true)}
            >
              <Plus className="w-3.5 h-3.5" />
              View
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center gap-6 text-sm">
            <button
              onClick={() => setActiveTab("issues")}
              className={`pb-3 relative transition-colors duration-200 ${
                activeTab === "issues" 
                  ? "text-foreground font-medium" 
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Issues
              {activeTab === "issues" && (
                <motion.div 
                  layoutId="activeTab"
                  className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary"
                />
              )}
            </button>
            <button
              onClick={() => setActiveTab("projects")}
              className={`pb-3 relative transition-colors duration-200 ${
                activeTab === "projects" 
                  ? "text-foreground font-medium" 
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Projects
              {activeTab === "projects" && (
                <motion.div 
                  layoutId="activeTab"
                  className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary"
                />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col items-center justify-center p-6 min-h-[calc(100vh-120px)]">
        
        {/* We only show the empty state if there are no views or specific conditions met. 
            For this demo, we assume the user wants to see the empty state primarily as per the prompt. 
            Real app would list views if they exist. */}
        
        <div className="max-w-lg w-full flex flex-col items-center text-center space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
          
          {/* Icon */}
          <div className="relative group cursor-default">
            <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <Layers className="w-16 h-16 text-muted-foreground/40 stroke-[1.5px] relative z-10 group-hover:text-primary/60 transition-colors duration-300" />
          </div>

          <div className="space-y-4">
            <h2 className="text-xl font-medium tracking-tight text-foreground">Views</h2>
            <p className="text-muted-foreground text-[15px] leading-relaxed">
              Create custom views using filters to show only the issues you want to see. 
              You can save, share, and favorite these views for easy access and faster team collaboration.
            </p>
            
            <p className="text-muted-foreground text-[13px] pt-2 flex items-center justify-center gap-1.5 opacity-80">
              You can also save any existing view by clicking the 
              <span className="inline-flex items-center justify-center p-0.5 rounded bg-muted border border-border">
                <Diamond className="w-3 h-3" />
                <Plus className={`w-2 h-2 ${isAr ? "-mr-0.5" : "-ml-0.5"}`} />
              </span>
              icon.
            </p>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <Button 
              onClick={() => setIsDialogOpen(true)}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-medium shadow-lg shadow-primary/20 px-5 h-10 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
            >
              Create new view
            </Button>
            
            <Button 
              variant="outline" 
              className="bg-[#1C1C1F] border-[#2E2E32] hover:bg-[#27272A] hover:text-foreground text-muted-foreground font-medium px-5 h-10 gap-2 transition-all duration-200"
            >
              <BookOpen className="w-4 h-4" />
              Documentation
            </Button>
          </div>
        </div>

        {/* Existing Views List (Hidden if empty, or shown below for context if data exists) */}
        {views && views.length > 0 && (
          <div className="mt-20 w-full max-w-3xl border-t border-border pt-8 animate-in fade-in duration-1000 delay-300">
            <h3 className="text-sm font-medium text-muted-foreground mb-4 uppercase tracking-wider text-center">Your Active Views</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {views.map((view) => (
                <div 
                  key={view.id} 
                  className="bg-[#141416] border border-border p-4 rounded-lg hover:border-primary/40 transition-colors cursor-pointer group"
                >
                  <div className="flex justify-between items-start">
                    <h4 className="font-medium text-foreground group-hover:text-primary transition-colors">{view.name}</h4>
                    {view.isFavorite && <Star className="w-4 h-4 text-yellow-500 fill-yellow-500/20" />}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 capitalize">{view.type} View</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      <CreateViewDialog open={isDialogOpen} onOpenChange={setIsDialogOpen} />
    </div>
  );
}
