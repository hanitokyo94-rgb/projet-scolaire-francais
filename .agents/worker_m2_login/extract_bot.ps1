$lines = Get-Content -Path 'd:\Malek-3mk\proj\dorx\client\src\pages\Login\index.tsx' -Encoding UTF8
$comp_lines = $lines[47..248]
$comp_lines[0] = $comp_lines[0] -replace 'function BotPreviewPlaceholder', 'export function BotPreviewPlaceholder'
$header = 'import { Bot, Check, Send, Terminal, Ticket } from "lucide-react";' + "`r`n" + 'import { ORANGE } from "../constants";' + "`r`n`r`n"
$content = $header + ($comp_lines -join "`r`n")
Set-Content -Path 'd:\Malek-3mk\proj\dorx\client\src\pages\Login\components\BotPreviewPlaceholder.tsx' -Value $content -Encoding UTF8
