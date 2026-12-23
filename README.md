# UTM builder

**[Try it in your browser](https://khogan3212.github.io/utm-builder/)**

![The form on the left and the finished campaign link on the right](images/screenshot.png)

A form that builds campaign links with one naming system, so reports group the same campaign the same way every time.

This is a working internal tool with the company-specific parts replaced. The ad platforms, social networks, review sites, HubSpot and Shopify in the lists are well-known names, listed as examples. Other tools are listed by type, such as `event-platform`. The product, program and content syndication vendor names are placeholders. Swap in your own at the top of `lib.js`.

## Run it

Open `index.html` in a browser. There is nothing to install and no server. Keep `lib.js` next to it.

Tests need Node 22 or later and no packages:

```
node --test
```

`test/page.test.js` runs the page in headless Chrome and is skipped where Chrome is not installed.

## What it does

- You pick a use case, such as a LinkedIn ad or a partner email. That sets `utm_source` and `utm_medium`, so nobody types them by hand. Where a source has to be typed, such as a partner name, it is tidied to lowercase with hyphens.
- `utm_campaign` is built from dropdowns joined with `_`. Values only use `-` inside a part, so a report can split the name back into its parts.
- Paid use cases add creative details to `utm_content`, and only show the ones that apply. A search ad has no image size, for example. Each detail keeps its own position: one that is skipped is sent as `na`, so splitting on `_` always finds the same detail in the same place.
- Platform macros such as `{keyword}` are left unencoded so the ad platform can fill them in.
- It removes UTM tags already on a link, leaves the rest of the link as it was, and explains what is missing before you can save or copy.
- You can edit the finished link by hand. It is checked again, and the log stores the values the link really carries.
- Saved links go in a log you can filter, sort, copy to a spreadsheet or download as CSV. Cells that a spreadsheet would run as a formula are exported as plain text.

## Where links are saved

In your browser, using local storage. Several tabs can be open at once: each save or delete is applied to the newest log, and the other tabs update by themselves. If the page is published as a Claude artifact it uses a shared log instead, so everyone sees the same list.

## How it is built

Two files, plain JavaScript, no libraries and no build step.

- `lib.js` holds the lists and the rules: how a link is put together, what is checked, what is exported. It never touches the page, so the tests run it in Node.
- `index.html` holds the form, the log and the Guide tab.

The lists (`USE_CASES`, `CREATIVE_FIELDS`, `PLACEMENTS` and so on) drive the form, the checks and the Guide tab, so adding a platform is one new line.
