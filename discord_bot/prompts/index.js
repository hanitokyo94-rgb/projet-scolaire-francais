'use strict';

const { systemPrompt } = require('./system');
const { systemPromptChat } = require('./chat');
const { executionSummaryPrompt } = require('./summary');
const { systemPromptOwnerDm } = require('./owner-dm');

module.exports = { systemPrompt, systemPromptChat, executionSummaryPrompt, systemPromptOwnerDm };
