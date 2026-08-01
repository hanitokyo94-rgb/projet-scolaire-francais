$c1 = Get-Content 'd:\Malek-3mk\proj\dorx\client\src\pages\Login\components\HeroDashboard.tsx' -Encoding UTF8
$c1 = 'import React from "react";' + "`r`n" + ($c1 -join "`r`n")
Set-Content 'd:\Malek-3mk\proj\dorx\client\src\pages\Login\components\HeroDashboard.tsx' $c1 -Encoding UTF8

$c2 = Get-Content 'd:\Malek-3mk\proj\dorx\client\src\pages\Login\components\BotPreviewPlaceholder.tsx' -Encoding UTF8
$c2 = 'import React from "react";' + "`r`n" + ($c2 -join "`r`n")
Set-Content 'd:\Malek-3mk\proj\dorx\client\src\pages\Login\components\BotPreviewPlaceholder.tsx' $c2 -Encoding UTF8

$c3 = Get-Content 'd:\Malek-3mk\proj\dorx\client\src\pages\Login\components\FeaturesData.tsx' -Encoding UTF8
$c3 = 'import React from "react";' + "`r`n" + ($c3 -join "`r`n")
Set-Content 'd:\Malek-3mk\proj\dorx\client\src\pages\Login\components\FeaturesData.tsx' $c3 -Encoding UTF8

$c4 = Get-Content 'd:\Malek-3mk\proj\dorx\client\src\pages\Login\components\SystemsStack.tsx' -Encoding UTF8
$c4 = 'import React from "react";' + "`r`n" + ($c4 -join "`r`n")
Set-Content 'd:\Malek-3mk\proj\dorx\client\src\pages\Login\components\SystemsStack.tsx' $c4 -Encoding UTF8
