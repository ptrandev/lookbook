---
name: lookbook-outfit
description: Use when the owner asks “What can I wear today?” or “What can I wear on my trip?” Plan outfits from their closet for the weather and occasion.
metadata: { "openclaw": { "requires": { "bins": ["lookbook"] } } }
---

# Pick an outfit

## Read the forecast and closet

1. If the owner asks about today, run `lookbook weather --json`. If they name a city, pass it to the command. Use the date in the result.
2. For a trip, run `lookbook weather CITY --date YYYY-MM-DD --json` for each date within about two weeks. Omit the city for the saved location.
3. If a city is missing, ask for it. If a forecast is unavailable, ask for one or give options by temperature range.
4. Run `lookbook list --json`. Choose owned pieces that are still in the closet.
5. Read `profile.md` and the files in `days/` for the six days before the requested date. Use any outfits that the owner says they wore.

## Match the weather

Use the feels-like temperature, rain chance, gusts, and snow for the time outside. Give weather needs priority over style.

| Feels like, °C | Top warmth | Layers |
| --- | --- | --- |
| 24 or more | 1 | Skip the jacket. |
| 16 to below 24 | 1 to 2 | Add a light jacket if needed. |
| 8 to below 16 | 2 to 3 | Add a jacket of warmth 3. |
| 0 to below 8 | 3 to 4 | Add a middle layer and a coat of warmth 4. |
| Below 0 | 4 | Add a middle layer and a coat of warmth 5. |

- If rain chance reaches 40 percent, include an umbrella, a waterproof coat, and waterproof shoes.
- For snow, choose waterproof boots with grip. Add a warm hat and gloves if available.
- If gusts reach 40 km/h, choose a windproof outer layer.
- For heat, choose breathable cloth and a loose cut.
- If the day crosses warmth bands, choose a layer with `easy_off: true`.

If the closet lacks a piece the weather calls for, tell the owner what they need.

## Put the pieces together

- Put thin, close layers under thick, loose layers. Use `look.layering_room` to see what fits under a coat.
- Compare the hems so they do not bunch at the same place.
- Follow `look.tuck`. Tuck a `tuck-only` top and leave an `untucked-only` top out.
- Use shirt styles for a cardigan that opens (`out`, `open`, `full`, `front`, `half`, `ralph`, `roll`).
  Use sweater styles for a knitted vest (`out`, `full`, `front`, `half`, `roll`).
- Add `+sleeves` to a style to roll long sleeves on a warm day. The long sleeves under that layer roll too.
- For a closed cardigan with buttons, add `+bottom1`, `+bottom2`, or `+middle` to `out`. They open the bottom button, open the
  bottom two, or close only the middle ones. Follow the owner's habit in `profile.md`.
- If you tuck an outer top, tuck the tops under it. If a layer covers a dress, leave it out.
- Use a dress in place of a top and bottom. Add a middle layer or coat if the weather calls for one.
- Balance a wide piece with a close cut elsewhere. Use `look.pairs_with_leg` to match shoes to the trouser leg.
- If another top fits, skip tops from the past two days. If another piece fits, skip any piece that appears twice in six days.

Use `formality` to match the occasion. Give one to three outfits at the requested levels, such as casual, smart-casual, or dressy.

## Save and show

1. Write one JSON object per date with an outfit name for each key. List the top layers from the skin outward.
2. Add a `tucked` map from top ID to style where needed.
3. Send the JSON to `lookbook day DATE - --draw FOLDER` on standard input. A save replaces the file for that date.
4. Open each PNG. Look for clashes in color, shape, and layers. If you change an outfit, draw it again and open the new picture.
5. Send the pictures. Start with the weather and the need for an umbrella. List the pieces by slot.
6. If the owner states a lasting preference, save it in the closet's `profile.md`.

```json
{
  "Casual": {
    "ids": ["shirt-white-oxford", "jeans-mid-blue-straight", "sneakers-cream"],
    "tucked": {"shirt-white-oxford": "front"}
  }
}
```

If a picture fails, see whether the day file exists. Tell the owner which outfit still needs a picture.
