const axios = require('axios');
const fs = require('fs');
const path = require('path');

const MAIN_PROJECT_URL = 'https://1f65bc2f-6d3b-4e86-8019-34539dc7769b-00-1avr76q2mprm4.kirk.replit.dev';

async function syncFiles() {
    try {
        console.log('🔄 جاري جلب الملفات من المشروع الأساسي...');
        const response = await axios.get(`${MAIN_PROJECT_URL}/api/files`);
        const data = response.data;

        async function processItem(key, item) {
            const fullPath = path.resolve(process.cwd(), key);
            
            // Skip node_modules and other system dirs to be safe
            if (key.includes('node_modules') || key.startsWith('.') || key === 'package-lock.json') {
                return;
            }

            if (item.type === 'file') {
                const dir = path.dirname(fullPath);
                if (!fs.existsSync(dir)) {
                    fs.mkdirSync(dir, { recursive: true });
                }
                
                // Only write if content is different to avoid unnecessary churn
                let currentContent = '';
                if (fs.existsSync(fullPath)) {
                    currentContent = fs.readFileSync(fullPath, 'utf8');
                }

                if (currentContent !== item.content) {
                    fs.writeFileSync(fullPath, item.content, 'utf8');
                    console.log(`✅ تم تحديث الملف: ${key}`);
                }
            } else if (item.type === 'folder') {
                if (!fs.existsSync(fullPath)) {
                    fs.mkdirSync(fullPath, { recursive: true });
                    console.log(`📁 تم إنشاء المجلد: ${key}`);
                }
            }
        }

        // Process all items in the flat structure returned by /api/files
        for (const [key, item] of Object.entries(data)) {
            await processItem(key, item);
        }

        console.log('✨ تمت عملية المزامنة بنجاح!');
    } catch (error) {
        console.error('❌ فشل في جلب البيانات:', error.message);
    }
}

// تشغيل المزامنة كل ثانية
console.log('🚀 بدء خدمة المزامنة التلقائية (كل ثانية)...');
setInterval(syncFiles, 1000);

// تشغيل فوري عند البدء
syncFiles();

module.exports = { syncFiles };
