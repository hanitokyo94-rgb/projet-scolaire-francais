import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Settings as SettingsIcon, Save } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SettingsProps {
  lang: string;
}

export default function Settings({ lang }: SettingsProps) {
  const [activeTab, setActiveTab] = useState("general");

  const t = {
    en: {
      title: "Settings",
      general: "General",
      notifications: "Notifications",
      security: "Security",
      save: "Save Changes",
    },
    ar: {
      title: "الإعدادات",
      general: "عام",
      notifications: "الإشعارات",
      security: "الأمان",
      save: "حفظ التغييرات",
    }
  }[lang as 'en' | 'ar'] || {
    title: "Settings",
    general: "General",
    notifications: "Notifications",
    security: "Security",
    save: "Save Changes",
  };

  return (
    <div className="space-y-6">
      <div className={`flex items-center gap-3 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
        <SettingsIcon className="w-6 h-6 text-white/40" />
        <h2 className="text-2xl font-bold text-white">{t.title}</h2>
      </div>

      <Card className={`border-0 ${isDiscordMode ? "bg-[#0c0805]" : "bg-white/[0.03] backdrop-blur-md"}`}>
        <CardContent className="p-6">
          <div className="flex flex-col gap-6">
             <div className={`flex gap-4 border-b border-white/5 pb-4 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                {["general", "notifications", "security"].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`text-sm font-medium transition-colors ${
                      activeTab === tab ? "text-white" : "text-white/40 hover:text-white/60"
                    }`}
                  >
                    {(t as any)[tab]}
                  </button>
                ))}
             </div>
             
             <div className="min-h-[200px] flex items-center justify-center text-white/20 italic">
                {lang === "ar" ? "قريباً..." : "Coming soon..."}
             </div>

             <div className={`flex ${lang === "ar" ? "justify-start" : "justify-end"}`}>
                <Button className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2">
                  <Save className="w-4 h-4" />
                  {t.save}
                </Button>
             </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
