# Changelog

Notes for users of each release: what to do before updating, what is new, what behaves differently, what was fixed, known problems.

## 0.2.0 (2027-01-01)

First public release, for Chrome 111 or newer and the Czech site rohlik.cz. The interface is in Czech.

### New

- Alphabetical order ("Abecedně") in the site's own sort controls, in categories, searches and favourites. Product carousels and brand pages follow it too.
- A default sort, alphabetical or one of the site's own, kept across categories and searches.
- Loads several pages of a list at once, 4 unless you choose another number or all. A bar at the top shows the progress.
- Sponsored and sold-out items can each be shown, moved to the end or hidden.
- The settings are behind the toolbar icon, apply immediately and are kept in Chrome's synced storage.

### Might surprise you

- Until you change the settings, lists load 4 pages at once and "Abecedně" is added to the sort controls. The order stays the site's own, nothing is hidden.
- Alphabetical order always loads the whole list, whatever number of pages you chose, because a partial list would be sorted wrongly.
- In a category that only previews its subcategories, the previewed items alone are sorted, not the whole subcategories.
- In carousels, "Skrýt" moves items to the end instead of hiding them.
- "Na konec" and "Skrýt" for sponsored items both remove the rows of promoted products between lists and "Oblíbené v akci" in the favourites.
- If you use the earlier userscript for alphabetical sorting in Tampermonkey, turn it off. The two cannot run together.

### Known problems

- With the default "Od nejdražšího", the sort menu of the favourites opens and closes by itself on every visit, because the favourites do not offer that sort.
- The extension relies on how rohlik.cz builds its pages. After a change there, a new kind of advertisement can slip through, or a list can stop loading early.
