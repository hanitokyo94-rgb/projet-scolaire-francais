# Handoff Report: Decomposition of `ai-chat-assistant.tsx`

## Observation
The file `client/src/components/ai-chat-assistant.tsx` is 1069 lines long. It contains a mix of:
- **Interfaces**: `StepEvent`, `Message`, `ChatSession`, `StreamEvent` (Lines 14-48).
- **Utility & UI Helpers**: `StepIcon`, `renderMarkdown`, `getToken`, `getSessionUser`, `getCurrentGuildId`, `guildIconUrl`, `userAvatarUrl`, `GuildCard`, `ThinkingDots` (Lines 50-213).
- **Complex sub-components**: `MentionAutocomplete` (Lines 215-333).
- **Main Component (`AiChatAssistant`)**: Contains heavy state for sessions, input, and streaming generation (Lines 352-668), alongside a monolithic return statement rendering the layout, messages list (Lines 780-900), input area (Lines 915-951), sessions modal (Lines 958-1028), and guild picker (Lines 1030-1065).

## Logic Chain
To decompose this file effectively and satisfy the architectural requirements:
1. **Shared State (Context Provider)**: 
   Because state like `sessions`, `isGenerating`, `currentId`, and the `handleSend` streaming logic is required across the messages list, input area, and settings modal, we need a Context provider (`ChatContext`). This avoids severe prop-drilling.
2. **File Structure Strategy**: 
   Create a new directory `client/src/components/chat-assistant/` and distribute the components. The original `ai-chat-assistant.tsx` will become a slim container component.
3. **Extraction Mapping**:
   - `chat-assistant/ChatMessagesList.tsx`: Extracts Lines 780-900. Consumes context to get `messages`, `isGenerating`, `thinkingRound`, and `current`. Manages the `messagesEndRef` auto-scrolling logic.
   - `chat-assistant/ChatInputArea.tsx`: Extracts Lines 915-951. Consumes context for `input`, `setInput`, `handleSend`, and `isGenerating`. Includes the `MentionAutocomplete` logic (which can be separated into `chat-assistant/MentionAutocomplete.tsx`). Manages the `inputRef`.
   - `chat-assistant/AssistantSettings.tsx`: Extracts the Sessions Modal (Lines 958-1028) and Guild Picker modal (Lines 1030-1065). Consumes context to handle session switching, creation, and deletion.
   - `chat-assistant/chat-types.ts`: Extracts all interfaces.
   - `chat-assistant/chat-utils.ts`: Extracts helper functions (`getToken`, `userAvatarUrl`, `STEP_ICONS`, etc.) and basic UI primitives (`StepIcon`, `ThinkingDots`, `GuildCard`).
   - `ai-chat-assistant.tsx`: Wraps the layout in the `ChatProvider` and imports the extracted UI components.

## Caveats
- **Refs**: The `inputRef` is used by both the container (to auto-focus on open) and `MentionAutocomplete`. This ref should either be provided by the Context or safely forwarded.
- **Streaming State**: The `handleSend` function heavily relies on the `sessions` state. Ensure that it uses functional state updates (`setSessions((prev) => ...)`), which it currently does, so moving it to a custom hook or Context will be safe as long as dependencies are managed correctly.
- **Render Markdown**: The custom `renderMarkdown` implementation handles complex DOM strings and code blocks. Moving it to `chat-utils.ts` is required so `ChatMessagesList` can use it without issues.

## Conclusion
The Worker should perform the following actions:
1. Create `client/src/components/chat-assistant/` directory.
2. Extract types to `chat-assistant/chat-types.ts` and utils/helpers to `chat-assistant/chat-utils.ts`.
3. Create `chat-assistant/chat-context.tsx` to hold the `ChatContext`, managing all `useState` hooks, `handleSend`, `newSession`, and API loading logic.
4. Create `chat-assistant/MentionAutocomplete.tsx`.
5. Create `chat-assistant/ChatMessagesList.tsx`.
6. Create `chat-assistant/ChatInputArea.tsx`.
7. Create `chat-assistant/AssistantSettings.tsx` (containing Sessions and Guild modals).
8. Refactor `client/src/components/ai-chat-assistant.tsx` to be the `ChatAssistantContainer`, using the provider and importing the sub-components to assemble the UI.

## Verification Method
1. Ensure all TypeScript errors are resolved in the new files.
2. Verify that `npm run build` or the project build command succeeds.
3. Ensure `client/src/components/ai-chat-assistant.tsx` is significantly reduced in size (target < 200 lines).
