import { getEnv } from "../../shared/config/env.js";
import { conversationService } from "./conversation.service.js";
import { checkpointService } from "./checkpoint.service.js";
import { ALL_TOOLS, makeToolsDef, buildSystemPrompt, renderReply } from "./ai-tools.service.js";
import {
  getActiveModelsList,
  sortModelsByHealthAndSpeed,
  getEmergencyFallbackCandidates,
  type ResolvedModel,
} from "../lib/ai-model-resolver.js";

export class AiAgentService {
  public async *multiRound(
    message: string,
    guildId: string,
    guildName: string,
    isUserOwner: boolean,
    discordToken: string,
    conversationId?: string,
    history: any[] = [],
    preferredModelId?: string
  ): AsyncGenerator<any, void, unknown> {
    const env = getEnv();

    let finalHistory = history;
    if (conversationId) {
      finalHistory = await conversationService.getHistory(conversationId);
      await conversationService.addUserMessage(conversationId, message);
    }

    const systemPrompt = buildSystemPrompt(guildId, guildName, isUserOwner);
    const toolsDef = makeToolsDef(isUserOwner);
    const SLEEP_MS = 800;
    const steps: any[] = [];
    let _cachedChannels: any[] = [];
    let _cachedRoles: any[] = [];
    let _cachedEmojis: any[] = [];

    const msgs: any[] = [
      { role: "system", content: systemPrompt },
      ...finalHistory,
      { role: "user", content: message },
    ];
    const MAX_ROUNDS = 6;
    let reply = "";
    let toolCount = 0;
    // Settings checkpoint taken right before the first mutating tool call of
    // this request — one per AI message, letting the user roll the guild back
    // to how it was before this exchange changed anything.
    let checkpointCreated = false;
    let lastCheckpointId: string | undefined;

    // Resolve active models pool from Redis/DB with health monitoring & latency prioritization
    const activeModels = await getActiveModelsList();
    const sortedModels = sortModelsByHealthAndSpeed(activeModels, preferredModelId);
    const emergencyCandidates = getEmergencyFallbackCandidates();

    // Deduplicate candidate models
    const seenModelKeys = new Set<string>();
    const candidateModels: ResolvedModel[] = [];

    for (const m of [...sortedModels, ...emergencyCandidates]) {
      const key = `${m.apiUrl.replace(/\/$/, "")}:${m.modelId}`;
      if (!seenModelKeys.has(key)) {
        seenModelKeys.add(key);
        candidateModels.push(m);
      }
    }

    let workingModelIndex = 0;

    for (let round = 0; round < MAX_ROUNDS; round++) {
      if (round > 0) {
        yield { type: "thinking", round };
        await new Promise(r => setTimeout(r, SLEEP_MS));
      }

      let contentAccumulator = "";
      let toolCalls: any[] = [];
      let roundSucceeded = false;
      let lastModelError: any = null;

      for (let modelIdx = workingModelIndex; modelIdx < candidateModels.length; modelIdx++) {
        const candidate = candidateModels[modelIdx];
        const apiUrl = `${candidate.apiUrl.replace(/\/$/, "")}/chat/completions`;
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (candidate.apiKey) {
          headers["Authorization"] = `Bearer ${candidate.apiKey}`;
        }

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 40000);

          const response = await fetch(apiUrl, {
            method: "POST",
            headers,
            body: JSON.stringify({
              model: candidate.modelId,
              messages: msgs,
              tools: toolsDef,
              tool_choice: "auto",
              max_tokens: 4096,
              temperature: 0.7,
              stream: true,
            }),
            signal: controller.signal,
          });

          clearTimeout(timeoutId);

          if (!response.ok) {
            const errText = await response.text().catch(() => "");
            console.warn(
              `[AiAgent Fallback] Model ${candidate.modelId} (${candidate.apiUrl}) returned HTTP ${response.status}: ${errText.slice(0, 150)}. Trying next candidate...`
            );
            lastModelError = new Error(`HTTP ${response.status}: ${errText.slice(0, 100)}`);
            continue;
          }

          if (!response.body) {
            console.warn(`[AiAgent Fallback] Model ${candidate.modelId} returned empty response body. Trying next candidate...`);
            continue;
          }
        const decoder = new TextDecoder();
        let buffer = "";

        const getStreamIterable = (streamObj: any) => {
          if (Symbol.asyncIterator in streamObj) return streamObj;
          if (typeof streamObj.getReader === "function") {
            const reader = streamObj.getReader();
            return {
              async *[Symbol.asyncIterator]() {
                try {
                  while (true) {
                    const { done, value } = await reader.read();
                    if (done) return;
                    yield value;
                  }
                } finally {
                  reader.releaseLock();
                }
              }
            };
          }
          throw new Error("Response body stream is not iterable");
        };

        const iterable = getStreamIterable(response.body);
        for await (const chunk of iterable) {
          buffer += decoder.decode(chunk, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            const cleaned = line.trim();
            if (!cleaned.startsWith("data: ")) continue;
            const dataStr = cleaned.slice(6).trim();
            if (dataStr === "[DONE]") continue;

            try {
              const parsed = JSON.parse(dataStr);
              const choice = parsed.choices?.[0];
              if (!choice) continue;

              const delta = choice.delta;
              if (!delta) continue;

              if (delta.content) {
                contentAccumulator += delta.content;
                yield { type: "token", content: delta.content };
              }

              if (delta.tool_calls) {
                for (const tc of delta.tool_calls) {
                  const idx = tc.index;
                  if (idx === undefined) continue;
                  if (!toolCalls[idx]) {
                    toolCalls[idx] = {
                      id: tc.id || "",
                      type: tc.type || "function",
                      function: { name: tc.function?.name || "", arguments: tc.function?.arguments || "" }
                    };
                  } else {
                    if (tc.id) toolCalls[idx].id = tc.id;
                    if (tc.type) toolCalls[idx].type = tc.type;
                    if (tc.function) {
                      if (tc.function.name) toolCalls[idx].function.name += tc.function.name;
                      if (tc.function.arguments) toolCalls[idx].function.arguments += tc.function.arguments;
                    }
                  }
                }
              }
            } catch (e) {}
          }
        }
        toolCalls = toolCalls.filter(Boolean);
        reply = contentAccumulator;
        workingModelIndex = modelIdx;
        roundSucceeded = true;
        break;
      } catch (modelErr: any) {
        if (contentAccumulator.length > 0 || toolCalls.length > 0) {
          // If content was already streamed to the client, preserve it
          reply = contentAccumulator;
          toolCalls = toolCalls.filter(Boolean);
          workingModelIndex = modelIdx;
          roundSucceeded = true;
          break;
        }
        console.warn(`[AiAgent Fallback] Model ${candidate.modelId} threw:`, modelErr.message);
        lastModelError = modelErr;
        continue;
      }
    }

    if (!roundSucceeded) {
      console.error("[AiAgent] All candidate AI models and fallbacks failed.");
      yield { reply: `عذراً، تعذر الاتصال بنماذج الذكاء الاصطناعي حالياً. يرجى المحاولة بعد قليل (${lastModelError?.message || "Service Unavailable"}).` };
      return;
    }

    const assistantMsg: any = { role: "assistant" };
    if (reply) assistantMsg.content = reply;
    if (toolCalls.length > 0) assistantMsg.tool_calls = toolCalls;

    if (toolCalls.length === 0) break;

    msgs.push(assistantMsg);

      for (const call of toolCalls) {
        toolCount++;
        const fnName = call.function.name;
        let args: any = {};
        try { args = JSON.parse(call.function.arguments); } catch {}

        const stepLabel = fnName.replace(/_/g, " ");
        steps.push({ fn: fnName, label: stepLabel, status: "running" });

        yield { type: "step", fn: fnName, content: stepLabel, round, toolCount };
        await new Promise(r => setTimeout(r, SLEEP_MS));

        const fn = ALL_TOOLS[fnName as keyof typeof ALL_TOOLS];
        if (!fn) {
          msgs.push({ tool_call_id: call.id, role: "tool", name: fnName, content: JSON.stringify({ success: false, error: "Tool not found" }) });
          
          const stepIdx = steps.findIndex(s => s.fn === fnName && s.status === "running");
          if (stepIdx !== -1) {
            steps[stepIdx].status = "error";
            steps[stepIdx].error = "Tool not found";
            steps[stepIdx].label = `❌ ${stepLabel}`;
          }

          yield { type: "tool_result", fn: fnName, success: false, error: "Tool not found" };
          continue;
        }

        let result: any;
        try {
          const isOwnerTool = fnName.startsWith("owner_");
          const isMutating = !fnName.startsWith("get_") && fnName !== "ask_user" && fnName !== "ask_question";
          const willRun = !(isOwnerTool && !isUserOwner);

          if (isMutating && willRun && conversationId && !checkpointCreated) {
            checkpointCreated = true;
            const cp = await checkpointService.createCheckpoint(
              conversationId,
              guildId,
              finalHistory.length + 2
            );
            if (cp) {
              lastCheckpointId = cp.id;
              yield { type: "checkpoint", checkpointId: cp.id, timestamp: cp.timestamp, messageCount: cp.messageCount };
            }
          }

          if (isOwnerTool && !isUserOwner) {
            result = { success: false, error: "Forbidden: Bot owner only" };
          } else {
            const lockedGuildId = guildId;
            result = await fn(discordToken, lockedGuildId, args.data !== undefined ? args.data : args);
          }
        } catch (e: any) {
          result = { success: false, error: e.message };
        }

        const stepIdx = steps.findIndex(s => s.fn === fnName && s.status === "running");
        if (stepIdx !== -1) {
          steps[stepIdx].status = result.success ? "done" : "error";
          if (!result.success) steps[stepIdx].error = result.error;
          steps[stepIdx].label = result.success
            ? fnName.startsWith("get_") ? `📋 ${stepLabel}` : `✅ ${stepLabel}`
            : `❌ ${stepLabel}`;
        }

        if (result.success && result.data) {
          if (fnName === "get_channels" || result.data.channels) {
            _cachedChannels = result.data.channels || result.data;
          }
          if (fnName === "get_roles" || result.data.roles) {
            _cachedRoles = result.data.roles || result.data;
          }
          if (fnName === "get_emojis" || result.data.emojis) {
            _cachedEmojis = result.data.emojis || result.data;
          }
        }

        const label = result.success
          ? fnName.startsWith("get_") ? `📋 ${stepLabel}` : `✅ ${stepLabel}`
          : `❌ ${stepLabel}`;
        yield { type: "tool_result", fn: fnName, content: label, success: result.success, error: result.error };

        if (fnName === "ask_user" || fnName === "ask_question") {
          yield {
            type: "question_flow",
            fn: fnName,
            data: result.data !== undefined ? result.data : args,
            round,
          };
        }

        msgs.push({ tool_call_id: call.id, role: "tool", name: fnName, content: JSON.stringify(result) });
      }

      yield { type: "round_done", round };
    }

    if (conversationId) {
      const newTitle = await conversationService.addAssistantMessageAndUpdateMetadata(
        conversationId,
        reply,
        steps,
        message,
        checkpointCreated ? lastCheckpointId : undefined
      );
      if (newTitle) {
        yield { type: "title_update", title: newTitle };
      }
    }

    yield { reply: renderReply(reply, _cachedChannels, _cachedRoles, _cachedEmojis) };
  }
}

export const aiAgentService = new AiAgentService();
