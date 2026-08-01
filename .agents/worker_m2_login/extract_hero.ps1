$lines = Get-Content -Path 'd:\Malek-3mk\proj\dorx\client\src\pages\Login\index.tsx' -Encoding UTF8
$comp_lines = $lines[401..667]
$content = ($comp_lines -join "`r`n") -replace 'function HeroDashboard', 'export function HeroDashboard'
$header = 'import { motion } from "framer-motion";' + "`r`n" + 'import { Bot, LayoutDashboard, Settings, Sparkles, Activity, Tag, Bell, MessageSquare, CheckSquare, ArrowLeft, Users, HelpCircle, ArrowRight } from "lucide-react";' + "`r`n" + 'import { ORANGE } from "../constants";' + "`r`n`r`n"
Set-Content -Path 'd:\Malek-3mk\proj\dorx\client\src\pages\Login\components\HeroDashboard.tsx' -Value ($header + $content) -Encoding UTF8
