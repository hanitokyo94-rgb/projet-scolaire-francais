const fs = require('fs');
let code = fs.readFileSync('src/pages/Login/index.tsx', 'utf8');
code = 'import { motion } from "framer-motion";\nimport { IntroPara } from "./components/IntroPara";\n' + code;
code = code.replace(/<Reveal/g, '<div');
code = code.replace(/<\/Reveal>/g, '</div>');
code = code.replace(/<FadeUp>/g, '<div>');
code = code.replace(/<\/FadeUp>/g, '</div>');
fs.writeFileSync('src/pages/Login/index.tsx', code);
