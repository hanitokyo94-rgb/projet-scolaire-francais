import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function verifyBug() {
    console.log("Running static analysis on UserOverview/index.tsx...");
    const filePath = "d:\\Malek-3mk\\proj\\dorx\\client\\src\\pages\\UserOverview\\index.tsx";
    const content = fs.readFileSync(filePath, 'utf8');

    const hasSetUsers = content.includes("setUsers(");
    const usesUsers = content.includes("users[transaction.userId]");
    
    if (usesUsers && !hasSetUsers) {
        console.error("FAIL: The 'users' state is used to map transaction users but 'setUsers' is never called. Avatars will always be fallback skeletons.");
        process.exit(1);
    } else {
        console.log("PASS: The 'users' state seems to be properly handled.");
        process.exit(0);
    }
}

verifyBug();
