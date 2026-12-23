# UTM builder

A form that builds campaign links with one naming system, so reports group the same campaign the same way every time.

This is a working internal tool with the company-specific parts replaced. The vendors, product names and program names in it are invented. Swap in your own at the top of the script in `index.html`.

## Run it

Open `index.html` in a browser. There is nothing to install and no server.

## What it does

- You pick a use case, such as a LinkedIn ad or a partner email. That sets `utm_source` and `utm_medium`, so nobody types them by hand.
- `utm_campaign` is built from dropdowns joined with `_`. Values only use `-` inside a part, so a report can split the name back into its parts.
- Paid use cases add creative details to `utm_content`, and only show the ones that apply. A search ad has no image size, for example.
- Platform macros such as `{keyword}` are left unencoded so the ad platform can fill them in.
- It removes UTM tags already on a link, keeps other parameters, and explains what is missing before you can save or copy.
- Saved links go in a log you can filter, sort, copy to a spreadsheet or download as CSV.

## Where links are saved

In your browser, using local storage. If the page is published as a Claude artifact it uses a shared log instead, so everyone sees the same list.

## How it is built

One HTML file with plain JavaScript and no libraries. The lists (`USE_CASES`, `CREATIVE_FIELDS`, `PLACEMENTS` and so on) drive the form, the checks and the Guide tab, so adding a platform is one new line.
