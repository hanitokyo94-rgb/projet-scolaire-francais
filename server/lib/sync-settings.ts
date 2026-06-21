import axios from 'axios';
import { repos } from '../../shared/repos/registry.js';

const REMOTE_URL = process.env.REMOTE_SETTINGS_URL;

async function syncSettings() {
    if (!REMOTE_URL) {
        return;
    }

    try {
        const response = await axios.get(REMOTE_URL);
        const data = response.data;
        const entries = data && typeof data === 'object' ? Object.entries(data) : [];
        await Promise.all(entries.map(([guildId, settings]) => repos.guildSettingsRepo.save(guildId, settings)));
        console.log('Settings synchronized to cloud database successfully at', new Date().toISOString());
    } catch (error: any) {
        console.error('Error syncing settings:', error.message);
    }
}

setInterval(syncSettings, 1000);
console.log('Sync service started, monitoring:', REMOTE_URL);
