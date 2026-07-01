---
name: discord-components-v2
description: "Discord Components V2 — the modern message-layout system (flags: 32768 / IS_COMPONENTS_V2) that replaces legacy embeds with composable Layout, Content, and Interactive components: Container, Section, TextDisplay, Thumbnail, MediaGallery, File, Separator, Label, plus the classic ActionRow/Button/Select family. Required reference for building modern Discord bot messages, especially anything using rich media (images, galleries, thumbnails, file cards)."
tags: [discord, ui, components, v2, modern, embeds, media]
version: "2.0"
updated: "2026-07"
---

# Discord Components V2

## What it is

Components V2 is Discord's message-layout system. Instead of one rigid `embed` object, a message is assembled from small, composable **components** that can be nested and ordered freely — text blocks, images, galleries, file cards, dividers, and interactive elements all live in the same `components` array.

V2 is activated per-message with the flag:

```
flags: 1 << 15   // = 32768 (IS_COMPONENTS_V2)
```

Once a message is sent with this flag, **it cannot be removed from that message**. Editing the message still requires the flag.

### What changes when the flag is set

- `content`, `embeds`, `poll`, and `stickers` no longer work. Use **TextDisplay** and **Container** as replacements for content/embeds.
- Attached files are **not shown automatically** — every attachment must be referenced by a component (Thumbnail, MediaGallery item, or File).
- A message may contain **up to 40 total components**, counting nested ones.
- Requires **discord.js v14.15+** (current stable line: v14.26.x). Legacy component behavior (pre-V2 action rows sent alongside `content`) still works but is not recommended for new features.

## Component Type Reference

| Type | Name | Category | Where used |
|------|------|----------|------------|
| 1  | Action Row | Layout | Message, Modal |
| 2  | Button | Interactive | Message |
| 3  | String Select | Interactive | Message, Modal |
| 4  | Text Input | Interactive | Modal |
| 5  | User Select | Interactive | Message, Modal |
| 6  | Role Select | Interactive | Message, Modal |
| 7  | Mentionable Select | Interactive | Message, Modal |
| 8  | Channel Select | Interactive | Message, Modal |
| 9  | Section | Layout | Message |
| 10 | Text Display | Content | Message, Modal |
| 11 | Thumbnail | Content | Message (as Section accessory only) |
| 12 | Media Gallery | Content | Message |
| 13 | File | Content | Message |
| 14 | Separator | Layout | Message |
| 17 | Container | Layout | Message |
| 18 | Label | Layout | Modal |
| 19 | File Upload | Interactive | Modal |
| 21 | Radio Group | Interactive | Modal |
| 22 | Checkbox Group | Interactive | Modal |
| 23 | Checkbox | Interactive | Modal |

Every component supports an optional `id` (32-bit integer, auto-assigned sequentially if omitted). Interactive components additionally require `custom_id` (1–100 characters, unique per message).

---

## Replacing embeds with V2 — quick mapping

Legacy `embed` fields map onto V2 components like this:

| Embed field | V2 replacement |
|---|---|
| `title` / `description` | TextDisplay with markdown headings (`# `, `## `) |
| `color` | Container's `accent_color` (the left accent bar) |
| `image` | MediaGallery with one item, or a Thumbnail/Section accessory for a smaller image |
| `thumbnail` | Thumbnail as a Section `accessory` |
| `fields` | Additional TextDisplay blocks, or a Section per "field" with its own accessory |
| `footer` | A trailing TextDisplay, often styled small with `-# ` (subtext markdown) |
| Multiple stacked embeds | A single Container holding TextDisplay + MediaGallery + Separator blocks |

There is no dedicated "embed-like" wrapper component — a **Container** with an `accent_color` is the closest analogue to a colored embed card, and **MediaGallery / Thumbnail / File** are the media-focused components that replace `image`, `thumbnail`, and file previews.

---

## Layout Components

### Action Row (type 1)

Holds either up to 5 buttons, or a single select menu.

```json
{
  "type": 1,
  "components": [
    { "type": 2, "style": 1, "label": "Accept", "custom_id": "click_yes" },
    { "type": 2, "style": 4, "label": "Decline", "custom_id": "click_no" }
  ]
}
```

### Section (type 9)

Pairs 1–3 TextDisplay components with a single **accessory** — either a Thumbnail or a Button. This is the main way to put an image next to text, similar to an embed's thumbnail.

```json
{
  "type": 9,
  "components": [
    { "type": 10, "content": "# Real Game v7.3" },
    { "type": 10, "content": "Patch notes go here." }
  ],
  "accessory": {
    "type": 11,
    "media": { "url": "https://example.com/gamepreview.webp" }
  }
}
```

### Container (type 17)

A top-level box that visually groups components and can carry a left accent-color bar — the closest equivalent to a colored embed.

Allowed children: Action Row, Text Display, Section, Media Gallery, Separator, File. Holds up to 10 child components.

```json
{
  "type": 17,
  "accent_color": 5793266,
  "components": [
    { "type": 10, "content": "# You encountered a wild coyote!" },
    { "type": 12, "items": [{ "media": { "url": "https://example.com/coyote.webp" } }] },
    { "type": 14, "divider": true, "spacing": 1 },
    {
      "type": 1,
      "components": [
        { "type": 2, "style": 1, "label": "Pet it", "custom_id": "pet" },
        { "type": 2, "style": 4, "label": "Run away", "custom_id": "run" }
      ]
    }
  ]
}
```

`spoiler: true` on a Container blurs its entire contents.

### Separator (type 14)

Adds vertical padding and, optionally, a visible divider line between components.

```json
{ "type": 14, "divider": true,  "spacing": 1 }  // thin line
{ "type": 14, "divider": true,  "spacing": 2 }  // thick line, more padding
{ "type": 14, "divider": false, "spacing": 1 }  // padding only, no line
```

### Label (type 18) — modals only

Wraps a modal input (Text Input, any Select, File Upload, Radio/Checkbox Group) with a label and optional description. Replaces the old pattern of putting Text Inputs directly in an Action Row inside modals.

```json
{
  "type": 18,
  "label": "What did you find interesting about the game?",
  "description": "Please give as much detail as you can.",
  "component": { "type": 4, "custom_id": "feedback", "style": 2, "max_length": 4000 }
}
```

---

## Content Components — media focus

### Text Display (type 10)

Full markdown-formatted text: headings, bold/italic, code, links, lists, spoilers, subtext (`-# `), custom emoji, and mentions (which will ping according to `allowed_mentions`, even inside a Container).

```json
{ "type": 10, "content": "## Title\n**bold**, *italic*, `code`, [link](https://example.com)\n-# small footer-style text" }
```

The 4000-character limit is shared across **all** Text Display components in the same message, not per block.

### Thumbnail (type 11)

A small image, used **only** as a Section `accessory` — it cannot be a top-level component. Supports static and animated images (GIF/WEBP); video is not supported.

```json
{
  "type": 11,
  "media": { "url": "attachment://icon.png" },
  "description": "Alt text for accessibility",
  "spoiler": false
}
```

### Media Gallery (type 12)

A top-level grid of 1–10 media items — the direct replacement for an embed's `image`. Each item has its own description (alt text) and can be individually spoilered.

```json
{
  "type": 12,
  "items": [
    { "media": { "url": "https://example.com/shot1.webp" }, "description": "Aerial view of the site" },
    { "media": { "url": "attachment://shot2.png" }, "spoiler": true }
  ]
}
```

### File (type 13)

Displays one uploaded attachment as a file card. Only supports the `attachment://<filename>` protocol — not arbitrary URLs. Send multiple File components to list multiple downloads.

```json
{ "type": 13, "file": { "url": "attachment://manual.pdf" }, "spoiler": false }
```

### Unfurled media item — `url` field rules (used by Thumbnail, Media Gallery, File)

- External link: any public `https://` URL.
- Local upload: `attachment://<filename>` — the filename must match a file included in the same request's `files`/multipart payload.
- File components accept **only** the `attachment://` form.

---

## Interactive Components

### Button (type 2)

Must live inside an Action Row or a Section's `accessory`.

| Style | Value | Use | Required field |
|---|---|---|---|
| Primary | 1 | Main recommended action | `custom_id` |
| Secondary | 2 | Supporting action | `custom_id` |
| Success | 3 | Positive/confirmation | `custom_id` |
| Danger | 4 | Destructive/irreversible | `custom_id` |
| Link | 5 | Opens a URL, no interaction sent | `url` |
| Premium | 6 | SKU purchase prompt, no interaction sent | `sku_id` |

Label max 80 characters. Only one Primary button per group is recommended; use Secondary for a row of equally-weighted actions.

### Select menus (types 3, 5–8)

String Select, User Select, Role Select, Mentionable Select, Channel Select. All must sit inside an Action Row in messages (inside a Label in modals), support `min_values`/`max_values` (0–25) and `placeholder`, and return their picks via an interaction's `values` array.

```json
{
  "type": 3,
  "custom_id": "favorite_bug",
  "placeholder": "Favorite bug?",
  "options": [
    { "label": "Ant", "value": "ant", "emoji": { "name": "🐜" } },
    { "label": "Butterfly", "value": "butterfly" }
  ]
}
```

---

## discord.js Usage

Requires `discord.js` v14.15+ (`npm install discord.js`, currently v14.26.x). REST calls remain the most reliable path for full V2 support, but the builder classes below are the idiomatic v14 approach.

```js
const {
  ContainerBuilder,
  SectionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  FileBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder,
  MessageFlags,
} = require('discord.js');

const file = new AttachmentBuilder('./assets/icon.png').setName('icon.png');

const section = new SectionBuilder()
  .addTextDisplayComponents(
    new TextDisplayBuilder().setContent('## Welcome to the server'),
    new TextDisplayBuilder().setContent('Read the rules below before chatting.'),
  )
  .setThumbnailAccessory(
    new ThumbnailBuilder().setURL('attachment://icon.png').setDescription('Server icon'),
  );

const gallery = new MediaGalleryBuilder().addItems(
  new MediaGalleryItemBuilder().setURL('https://example.com/banner.png'),
);

const buttons = new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('accept_rules').setLabel('I agree').setStyle(ButtonStyle.Success),
);

const container = new ContainerBuilder()
  .setAccentColor(0x5865f2)
  .addSectionComponents(section)
  .addMediaGalleryComponents(gallery)
  .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))
  .addActionRowComponents(buttons);

await channel.send({
  components: [container],
  files: [file],
  flags: MessageFlags.IsComponentsV2,
});
```

### Raw REST payload (equivalent)

```js
await channel.client.rest.post(`/channels/${channel.id}/messages`, {
  body: {
    flags: 32768,
    components: [
      {
        type: 17,
        accent_color: 0x5865f2,
        components: [
          {
            type: 9,
            components: [{ type: 10, content: '## Welcome to the server' }],
            accessory: { type: 11, media: { url: 'attachment://icon.png' } },
          },
          { type: 12, items: [{ media: { url: 'https://example.com/banner.png' } }] },
          { type: 14, spacing: 1 },
          {
            type: 1,
            components: [
              { type: 2, style: 3, label: 'I agree', custom_id: 'accept_rules' },
            ],
          },
        ],
      },
    ],
  },
});
```

### Editing a V2 message

```js
await channel.client.rest.patch(`/channels/${channel.id}/messages/${messageId}`, {
  body: { flags: 32768, components: newComponents },
});
```

To move a message *into* V2 on edit, explicitly set `content`, `embeds`, `poll`, and `stickers` to `null` in the same edit.

---

## Common accent colors

```js
const Colors = {
  GREEN:  0x57F287,
  RED:    0xED4245,
  YELLOW: 0xFEE75C,
  BLUE:   0x5865F2,
  ORANGE: 0xFF9900,
  WHITE:  0xFFFFFF,
  DARK:   0x2B2D31,
};
```

## Limits & gotchas

- Cannot mix `flags: 32768` with legacy `content`, `embeds[]`, `poll`, or `stickers` in the same message.
- No ephemeral V2 messages via the flag combo alone — ephemeral behavior is set through the interaction response type, independent of IS_COMPONENTS_V2.
- 40 total components per message, nested components included.
- Container: up to 10 child components.
- Media Gallery: 1–10 items.
- Section: 1–3 Text Display children, exactly 1 accessory (Button or Thumbnail).
- Text Display: 4000-character budget shared across the whole message.
- File component: `attachment://` only, no external URLs.
- Once a message is sent with IS_COMPONENTS_V2, that flag is permanent for that message.

## Helper wrapper

```js
async function sendV2(channel, components, files = []) {
  return channel.send({ components, files, flags: 1 << 15 });
}
```