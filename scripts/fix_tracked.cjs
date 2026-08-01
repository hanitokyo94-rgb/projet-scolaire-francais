const fs = require('fs');
let code = fs.readFileSync('src/pages/notifications/components/TrackedStreamerCard.tsx', 'utf8');
code = code.replace(/import \{ MessageConfig \} from "\.\/MessageEditor";/, 'import MessageConfig from "./MessageEditor";');
code = code.replace(/import \{ MessageConfig \} from "\.\/message-editor";/, 'import MessageConfig from "./message-editor";');
fs.writeFileSync('src/pages/notifications/components/TrackedStreamerCard.tsx', code);
