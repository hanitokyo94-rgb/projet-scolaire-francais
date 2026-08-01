$lines = Get-Content -Path 'd:\Malek-3mk\proj\dorx\client\src\pages\Login\index.tsx' -Encoding UTF8
$top = $lines[0..20]
$imports = 'import { IntroPara } from "./components/IntroPara";' + "`r`n" + 'import { HeroDashboard } from "./components/HeroDashboard";' + "`r`n" + 'import { SystemsStack } from "./components/SystemsStack";' + "`r`n" + 'import { FEATURES } from "./components/FeaturesData";' + "`r`n"
$bottom = $lines[668..($lines.Count - 1)]
$content = ($top -join "`r`n") + "`r`n" + $imports + "`r`n" + ($bottom -join "`r`n")
Set-Content -Path 'd:\Malek-3mk\proj\dorx\client\src\pages\Login\index.tsx' -Value $content -Encoding UTF8
