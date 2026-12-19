---
name: ecodrip-visual-motion
description: Create premium short-form visual and motion concepts for EcoDrip and ORVA ecommerce content from a supplied idea and optional reference videos. Use when the user asks for a storyboard, motion graphic, visual direction, video prompt, animation plan, or a professional alternative to an After Effects brief.
---

# EcoDrip Visual Motion

## Purpose

Turn one content idea into a polished, production-ready vertical video concept with a calm editorial motion language. The output should feel like a refined product film or product UI launch, not a crowded explainer template.

## Reference DNA

Use these recurring traits from the supplied references:

- White canvas with a very subtle blue, lilac, or pink gradient near an edge.
- Large negative space and one visual focus at a time.
- Short black headlines with generous spacing; avoid paragraphs on screen.
- Centered compositions, precise alignment, and soft rounded cards.
- Search bar, chat bubbles, crosshair guides, icons, and product cards as narrative devices.
- Slow, intentional easing: fade, scale, slide, reveal, and gentle stacking.
- Small colorful icons or thumbnails provide the visual rhythm.
- End with a transformation, a single hero object, a grouped system, or a concise statement.

## Workflow

1. Extract the idea's single promise, audience, and desired action.
2. Select one visual metaphor. Prefer one of: search-to-result, chat-to-solution, crosshair-to-focus, scattered cards-to-dashboard, or icon cluster-to-one system.
3. Build a 10–30 second vertical sequence. Use 5–8 shots; each shot has one purpose.
4. Put the human presenter at the opening or closing when the user wants to appear on camera. Keep the motion section clean and let the presenter carry the explanation.
5. Write screen text in short phrases. One headline should normally be 2–5 words.
6. Define the motion for every important element: origin, direction, scale, opacity, easing, and approximate duration.
7. Keep the visual system consistent: one type family, one weight contrast, one accent palette, and one card radius.
8. End with an ORVA/EcoDrip product association only when it is supported by the idea. Never invent a feature or metric.

## Motion Rules

- Start with a focus event: a crosshair intersection, cursor, typing caret, or single dot.
- Reveal elements sequentially rather than all at once.
- Use 250–600 ms fades and slides; use 600–1200 ms for the main transformation.
- Use ease-out for entrances, ease-in for exits, and smooth spring only for small icons or cards.
- Keep movement mostly horizontal, vertical, or scale based. Avoid random rotations and noisy particle effects.
- For stacked cards, let the rear cards enter first, then enlarge the front card by 5–12%.
- For search scenes, animate the caret and query first, then reveal the result title, then the cards.
- For chat scenes, reveal one bubble at a time and leave enough pause to read it.
- Do not place critical text near the bottom UI area of a 9:16 reel.

## Output Contract

When given an idea, return the following sections in Arabic unless the user requests another language:

```markdown
# [عنوان الفيديو]

## الفكرة في سطر
[وعد واحد واضح]

## النمط المختار
[metaphor: search, chat, focus, cards, or icon system]

## المدة والإطار
- المدة: [10–30 ثانية]
- المقاس: 9:16
- النبرة: [هادئة / تقنية / إنسانية / راقية]

## التسلسل الزمني
| الزمن | ما يظهر | النص على الشاشة | الحركة | الصوت |
|---|---|---|---|---|
| 0–3s | ... | ... | ... | ... |

## سكريبت ظهور الشخص
[جملة الافتتاح أو الخاتمة فقط، بلهجة بسيطة]

## نظام التصميم
- الخلفية: ...
- الخط: ...
- الألوان: ...
- البطاقات والأيقونات: ...

## Prompt بصري موحّد
```text
[Prompt in English for a visual/video model. Describe composition, style, camera, timing, typography placeholders, and what must not appear.]
```

## تعليمات التنفيذ
[Layer order, timing notes, transitions, and export notes]

## Caption و Hooks
- Caption: ...
- Hook 1: ...
- Hook 2: ...
- Hook 3: ...
```

## Prompt Construction

Write prompts in English for better visual-model consistency. Include:

- `vertical 9:16`, clean premium motion design, white or soft pastel gradient background.
- The exact central composition and the order of appearances.
- UI elements as simplified visual placeholders, not invented readable product claims.
- `minimal 2D vector`, `soft rounded cards`, `large negative space`, and `smooth ease-out transitions` when appropriate.
- `no clutter, no random logos, no distorted text, no excessive particles, no photorealistic hands` unless the idea explicitly needs them.

## Quality Gate

Before returning the concept, verify:

- The idea can be understood with the screen muted.
- Every shot advances the same promise.
- There is no more than one dominant element per shot.
- Text is short enough to read on a phone.
- The sequence has a clear beginning, transformation, and ending.
- The result explains a real ORVA/EcoDrip capability without making unsupported claims.
- The motion can be built from simple layers and keyframes in a visual tool, without requiring heavy After Effects compositing.

## Example Direction

For the idea “كل متجرك في مكان واحد”, choose `icon system`:

1. A crosshair lands in the center.
2. Product, order, inventory, customer, and analytics icons appear one by one.
3. Each icon slides into a soft rounded card.
4. Cards stack into a compact dashboard tile.
5. The tile resolves into the closing phrase: `وضوح في كل قرار`.

Keep the background quiet, use one accent color for active states, and reserve the final frame for the product association.
