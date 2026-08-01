import * as fs from "fs";
import * as path from "path";

const files = [
  'ExclusionsTab.tsx', 'MainTab.tsx', 'MessagesTab.tsx', 
  'MultipliersTab.tsx', 'NotifBlock.tsx', 'RewardsTab.tsx', 
  'XpSlider.tsx', 'XpTab.tsx'
];

files.forEach(f => {
  let p = 'client/src/pages/Serverlevel/components/' + f;
  let c = fs.readFileSync(p, 'utf8');
  if (c.includes('../constants')) {
    // If it imports BRAND_ORANGE from ../constants
    if (c.includes('BRAND_ORANGE') && c.includes('from "../constants"')) {
      c = c.replace(/import\s*\{\s*BRAND_ORANGE\s*\}\s*from\s*"([^"]+constants)";/, 'import { BRAND_ORANGE } from "@/lib/brand";');
      fs.writeFileSync(p, c);
      console.log('Fixed', f);
    }
  }
});
