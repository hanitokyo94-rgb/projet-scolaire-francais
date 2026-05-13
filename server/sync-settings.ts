import axios from 'axios';
import fs from 'fs';
import path from 'path';

const REMOTE_URL = process.env.REMOTE_SETTINGS_URL;
const SETTINGS_PATH = path.join(process.cwd(), 'JSON', 'settings.json');

async function syncSettings() {
    if (!REMOTE_URL) {
        return;
    }

    try {
        const response = await axios.get(REMOTE_URL);
        const data = response.data;
        
        const dir = path.dirname(SETTINGS_PATH);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        fs.writeFileSync(SETTINGS_PATH, JSON.stringify(data, null, 2), 'utf8');
        console.log('Settings synchronized successfully at', new Date().toISOString());
    } catch (error: any) {
        console.error('Error syncing settings:', error.message);
    }
}

setInterval(syncSettings, 1000);
console.log('Sync service started, monitoring:', REMOTE_URL);
