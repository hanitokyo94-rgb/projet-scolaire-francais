'use strict';

const { generatePackage, handleButton } = require('./interactions');
const { droxyPackages, KTAI_BASE, KTAI_KEY, CHAT_MODEL, IMG_MODEL } = require('./utils');
const { autoDetectStyle } = require('./style');
const { generateImage } = require('./image-generator');
const { translateToEnglish, analyzeShowcaseStyle } = require('./style');

module.exports = {
    generatePackage,
    handleButton,
    droxyPackages,
    autoDetectStyle,
    generateImage,
    translateToEnglish,
    analyzeShowcaseStyle,
    KTAI_BASE,
    KTAI_KEY,
    CHAT_MODEL,
    IMG_MODEL,
};
