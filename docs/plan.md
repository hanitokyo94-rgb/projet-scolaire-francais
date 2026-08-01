# Plan: Decompose EmbedEditor.tsx

Decompose `EmbedEditor.tsx` into smaller, manageable components.

## Proposed Components

1.  **EmbedHeader**: Bot profile display (avatar, name).
2.  **EmbedColor**: Color picker button and popover.
3.  **EmbedContent**: Main content text area.
4.  **EmbedAuthor**: Author section (avatar, name, URL).
5.  **EmbedTitle**: Title section (text, URL).
6.  **EmbedDescription**: Description section (text area).
7.  **EmbedFields**: Fields list and management.
8.  **EmbedImage**: Large media image.
9.  **EmbedFooter**: Footer section (icon, text, timestamp).
10. **EmbedStats**: Size counter.

## Steps

1.  Analyze `EmbedEditor.tsx` to identify Props shared across components.
2.  Create new files in `client/src/components/embed-editor/components/`.
3.  Refactor `EmbedEditor.tsx` to import and use these components.
4.  Verify functionality.
