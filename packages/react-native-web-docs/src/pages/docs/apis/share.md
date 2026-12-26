---
title: Share
date: Last Modified
permalink: /docs/share/index.html
eleventyNavigation:
  key: Share
  parent: APIs
---

{% import "fragments/macros.html" as macro with context %}

:::lead
Open the native share dialog of the browser.
:::

Share uses the [Web Share API](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share), which is only available over HTTPS and in some browsers.

```js
import { Share } from 'react-native';
```

---

## API

### Static methods

{% call macro.prop('share', '(content: { title?: string; message?: string; url?: string }, options?: object) => Promise<{ action: string }>') %}
Opens the share dialog. At least one of `message` and `url` is required. `message` is shared as the `text` of the Web Share API.

The `Promise` resolves to an object whose `action` is `Share.sharedAction` when the user shares the content, and `Share.dismissedAction` when the user dismisses the dialog. It rejects when sharing fails, or when the browser has no Web Share API.
{% endcall %}

### Static properties

{% call macro.prop('sharedAction', '"sharedAction"') %}
The content was shared.
{% endcall %}

{% call macro.prop('dismissedAction', '"dismissedAction"') %}
The dialog was dismissed.
{% endcall %}
