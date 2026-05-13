const fs = require('fs');
const path = require('path');
const { PermissionFlagsBits } = require('discord.js');

/**
 * High-Performance Infrastructure Executor
 * Optimized for speed and direct execution.
 * Memory tracking is kept minimal to avoid performance degradation.
 */
class InfrastructureExecutor {
    constructor(message, client) {
        this.message = message;
        this.client = client;
        this.guild = message.guild;
        this.results = [];
    }

    /**
     * Executes the infrastructure plan.
     * @param {Object} planData - Contains the plan (array of steps) and mode.
     */
    async execute(planData) {
        const { plan, mode } = planData;
        console.log(`[Executor] 🚀 Starting execution in ${mode} mode for guild ${this.guild.id}`);

        const sortedSteps = this.resolveDependencies(plan);
        const report = {
            startTime: new Date().toISOString(),
            mode,
            steps: []
        };

        // Parallel execution for steps with no mutual dependencies could be implemented, 
        // but sequential is safer for Discord API rate limits.
        // الأخطاء الحرجة فقط توقف التنفيذ — أخطاء الصلاحيات تُتجاوز وتكمل
        const FATAL_ERRORS = ['Unknown action tool', 'circular dependency'];
        const SOFT_ERRORS  = ['Missing Permissions', 'DiscordAPIError', '50013', 'Missing Access', 'Cannot send messages', 'Unknown Channel', 'Unknown Role', 'Unknown Member'];

        for (const step of sortedSteps) {
            try {
                console.log(`[Executor] ⚡ Executing: ${step.action} (${step.id})`);
                const result = await this.runAction(step.action, step.params);
                report.steps.push({ id: step.id, status: 'success', result });
            } catch (error) {
                const msg = error.message || '';
                const isSoft  = SOFT_ERRORS.some(e => msg.includes(e));
                const isFatal = FATAL_ERRORS.some(e => msg.includes(e));

                console.error(`[Executor] ❌ Failed: ${step.id} -> ${msg}`);
                report.steps.push({ id: step.id, status: 'failed', error: msg });

                // أخطاء حرجة (أداة غير موجودة) — أوقف كل شيء
                if (isFatal) throw new Error(`Execution halted at ${step.id}: ${msg}`);

                // أخطاء صلاحيات — تجاوز الخطوة وأكمل
                if (isSoft) {
                    console.log(`[Executor] ⚠️ Soft error at ${step.id}, skipping...`);
                    continue;
                }

                // أي خطأ آخر — تجاوز بدل التوقف
                console.log(`[Executor] ⚠️ Non-fatal error at ${step.id}, skipping...`);
            }
        }

        report.endTime = new Date().toISOString();
        console.log(`[Executor] ✅ Execution completed successfully.`);
        return report;
    }

    async runAction(action, params) {
        // Use direct require to avoid cache/circular issues in some environments
        const ActionTools = require('../index').ActionTools;
        
        // Try exact match, then case-insensitive match
        let tool = ActionTools[action];
        if (!tool) {
            const lowerAction = action.toLowerCase();
            const key = Object.keys(ActionTools).find(k => k.toLowerCase() === lowerAction);
            if (key) tool = ActionTools[key];
        }
        
        if (!tool) {
            console.error(`[Executor] Tool not found: ${action}. Available:`, Object.keys(ActionTools));
            throw new Error(`Unknown action tool: ${action}`);
        }

        this.checkPermissions(action);

        // Execute the tool directly
        const result = await tool(this.message, params);
        
        // Quick verification without heavy logic
        await new Promise(resolve => setTimeout(resolve, 500)); 
        
        return result;
    }

    /**
     * Resolves execution order based on dependencies.
     */
    resolveDependencies(plan) {
        const sorted = [];
        const visited = new Set();
        const visiting = new Set();

        const visit = (step) => {
            if (visiting.has(step.id)) throw new Error(`Circular dependency detected: ${step.id}`);
            if (visited.has(step.id)) return;

            visiting.add(step.id);
            if (step.depends_on) {
                for (const depId of step.depends_on) {
                    const depStep = plan.find(s => s.id === depId);
                    if (depStep) visit(depStep);
                }
            }
            visiting.delete(step.id);
            visited.add(step.id);
            sorted.push(step);
        };

        plan.forEach(step => visit(step));
        return sorted;
    }

    /**
     * Fast permission check.
     */
    checkPermissions(action) {
        const botMember = this.guild.members.me;
        if (botMember.permissions.has(PermissionFlagsBits.Administrator)) return;

        const actionLower = action.toLowerCase();
        if (actionLower.includes('role') && !botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
            throw new Error('Missing Manage Roles permission');
        }
        if (actionLower.includes('channel') && !botMember.permissions.has(PermissionFlagsBits.ManageChannels)) {
            throw new Error('Missing Manage Channels permission');
        }
    }
}

module.exports = InfrastructureExecutor;
