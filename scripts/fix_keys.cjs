const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'client/src/pages/Welcome/components/ImagePreview.tsx');
let content = fs.readFileSync(filePath, 'utf-8');

const replacements = {
  'Background': 'background',
  'Avatar': 'avatar',
  'Username': 'username',
  'Subtext': 'subtext',
  'Tap any element to select it, then drag to reposition.': 'tap_any_element_to',
  'Default Template': 'default_template',
  'Custom Background': 'custom_background',
  'Upload Image': 'upload_image',
  'Image URL': 'image_url',
  'Upload Background Image': 'upload_background_image',
  'Background Image URL': 'background_image_url',
  'Avatar Shape': 'avatar_shape',
  'Circle': 'circle',
  'Square': 'square',
  'Avatar Size (px)': 'avatar_size_px',
  'X Position (px)': 'x_position_px',
  'Y Position (px)': 'y_position_px',
  'You can also drag the avatar directly on the preview above.': 'you_can_also_drag',
  'Font Size (px)': 'font_size_px',
  'You can also drag the username directly on the preview above.': 'you_can_also_drag_1',
  'Welcome Text': 'welcome_text',
  'Welcome to the server!': 'welcome_to_the_server',
  'You can also drag the text directly on the preview above.': 'you_can_also_drag_2'
};

for (const [key, value] of Object.entries(replacements)) {
  const regex = new RegExp(`t\\("${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\)`, 'g');
  content = content.replace(regex, `t("${value}")`);
}

fs.writeFileSync(filePath, content);
console.log('Done replacing keys in ImagePreview.tsx');
