# Closet reference

Your closet is a folder of files that the Lookbook command and page both read.

| File or folder | Contents |
| --- | --- |
| `wardrobe.json` | The only required file. It holds one list of owned pieces per category. |
| `lookbook.json` | The body and the city. The city has a name, latitude, and longitude. |
| `profile.md` | The style preferences and sizes your agent uses. |
| `wishlist.json` | An `items` list of wanted pieces with their categories. The page shows items with status `hunting` or `paused`. |
| `retired.json` | An `items` list of retired pieces with their categories, previous lists in `from`, and dates in `retired_on`. |
| `outfits.json` | An `outfits` list with `name`, `ids`, `tucked`, and `added` for each saved outfit. |
| `days/YYYY-MM-DD.json` | Outfit suggestions for a date. The page reads the seven newest files. |
| `marks.json` | Named SVG shapes you can use to draw private logos or prints. |
| `worn.json` | The `photos` list of photos of you in outfits. |
| `photos/` | Photos of pieces. The `photos/worn/` folder holds photos of you in outfits. |
| `cutouts/ID.webp` | A cutout, which is a piece photo with the background removed. |
| `activity.jsonl` | One JSON object per change, with `at`, `by`, `did`, `ids`, and `text`. |
| `.gitignore` | Keeps the lock, cache, temporary files, and `.DS_Store` out of [Git](https://git-scm.com/). |
| `.gitattributes` | Tells Git to keep activity lines from both sides of a merge. |
| `.lock` | A file Lookbook uses to let one process write at a time. |
| `.<name>.<random>.tmp` | A file that replaces the previous file after a complete write. |
| `.cache/models/` | Model downloads when you make cutouts with a [Docker](docker.md) image that has photo support. |

Lookbook treats an optional JSON file as empty if it's missing. To point the command at a specific closet, set `LOOKBOOK_CLOSET` or put `--closet FOLDER` before the command name.

## A piece

Run `lookbook vocabulary` to see the fields and the values you can use. Here's everything `lookbook show` prints for an example piece with a photo.

```json
{
  "id": "shirt-white-oxford",
  "category": "shirts",
  "item": "oxford button-down shirt",
  "brand": "Demo",
  "color": "white",
  "fabric": "cotton oxford",
  "size": "M",
  "warmth": 2,
  "formality": 2,
  "easy_off": true,
  "breathable": true,
  "waterproof": false,
  "windproof": false,
  "look": {
    "cut": "regular",
    "body_length": "hip",
    "sleeve": "long",
    "neckline_collar": "button-down",
    "hem": "curved",
    "tuck": "either"
  },
  "on_me": {"fit": "regular", "length": "hip"},
  "measurements": {"type": "garment", "chest_flat": 21, "body_length": 29},
  "draw": {"k": "shirt", "col": "#f4f2ec", "pat": "oxford", "pocket": 1},
  "added": "2026-12-26",
  "photos": [
    {"file": "photos/shirt-white-oxford.jpg", "kind": "mine", "source": "", "flatlay": true}
  ],
  "owned": true,
  "retired": false
}
```

Keep the same ID when you change a piece. An ID can have up to 80 characters and starts with a lowercase letter or digit. Use lowercase letters, digits, and hyphens for the rest.

The command adds `owned` and `retired` when it reads the record. In `wardrobe.json`, the name of the list is the piece's category. The `add` command skips `photos` in its input, so attach photos with `lookbook photo`.

Use `look` to describe the garment and `on_me` to describe how it fits you. The `draw` entry controls the picture. If that entry is missing or unusable, the piece appears gray and `lookbook check` tells you about it. Watches and glasses can use the default steel color.

Measure across the garment laid flat for `chest_flat` and around it for `chest_circumference`. Lookbook draws trousers at full length without `measurements.inseam`, so give shorts their inside leg measurement in inches. Changing your avatar's height changes how the garment fits on the figure. Your recorded garment measurements stay the same.

### Drawing details

| Key | What you can set |
| --- | --- |
| `draw.pat` | Cloth patterns include `oxford`, `rib`, and `hoops` (horizontal stripes). Run `lookbook vocabulary` for more. |
| `draw.sock` | A hex color for socks worn with a skirt or dress and bare legs. |
| `draw.tile` | The width and height of a repeating pattern, as `[width, height]` in drawing units. Set `draw.pat` to its name in `marks.json`. |
| `draw.mark` | One mark name or a list of names to draw together on the garment. |
| `draw.arm` | One mark name or a list of names to draw on the sleeves. |
| `draw.btn` | On a skirt, a hex color that adds buttons down the front. Use `draw.nb` to set their count. |
| `draw.col` | On eyewear, a lowercase hex color for the frame. Leave it out for the default steel color. |

## Photos

| Kind | What it shows |
| --- | --- |
| `retail-exact` | The same product and color, from a shop. |
| `retail-close` | The same product with a difference, for example another color. |
| `stand-in` | A different, similar product. |
| `mine` | Your own photo of the piece. |
| `worn` | Your photo of an outfit on you. |

The `file` path starts at your closet folder. A photo with `flatlay: true` is the source of the current cutout, and `cut` records the options you used to make it. Lookbook strips camera and location data from the photos it stores.

If a shoe photo already shows both shoes, set `flatlay.pair` to `true` on the piece. The flatlay then places that cutout once.

`lookbook check` expects a cutout only if you've marked a photo as its source. You can store a photo with `--no-cutout` and use the drawing for that piece. If you run `--recut` without a marked source, Lookbook uses the first photo.

In `worn.json`, use `ids` for the pieces you know are in the photo and `likely` for possible matches. Use `tucked` for the IDs of tucked pieces and `other` for notes about other pieces.

## Outfits

When you save an outfit, list the tops in the order you'd put them on. Owned pieces with `always_worn: true` appear automatically. Saving with the same name replaces the outfit, and retired pieces keep their place in past outfits.

In the outfit panel or with `lookbook draw --tuck ID:STYLE`, choose a tuck style for each top. Use `out` to close outerwear and `mid` to close it halfway, except on blazers.

| Top | Tuck styles |
| --- | --- |
| Shirt or cardigan that opens | `out`, `open`, `full`, `front`, `half`, `ralph`, `roll` |
| Sweater or knitted vest | `out`, `full`, `front`, `half`, `roll` |

With a `front` tuck, the front gathers into the waistband at the center and the sides hang just below it. A `ralph` tuck keeps the shirt or cardigan fully tucked with a low open front. Use `roll` to roll the hem.

Add `+collar` to open the top buttons where the collar allows it. A tie or an open front takes priority. When you tuck an outer top, the layers under it tuck too. A top over a dress stays out.

Add `+sleeves` to roll the sleeves of any top with long sleeves. The long sleeves under a rolled layer roll too.

A closed cardigan with the `out` style can leave some of its buttons open. Zip cardigans and knitted vests cannot.

| Add | Buttons |
| --- | --- |
| `+bottom1` | The bottom button is open |
| `+bottom2` | The bottom two buttons are open |
| `+middle` | Only the middle buttons are closed |

You can combine these. For example, `out+sleeves+bottom2` is an untucked cardigan with rolled sleeves and the bottom two buttons open.

## Daily picks

In a day file, each key is an outfit title and each value is a list of piece IDs or an object like the one below. If you save another set of outfits for the same date, it replaces the file.

```json
{
  "Casual": {
    "ids": ["shirt-white-oxford", "jeans-mid-blue-straight"],
    "tucked": {"shirt-white-oxford": "front"}
  }
}
```

## Marks

Keep private logos in your closet as marks, which are named [SVG](https://developer.mozilla.org/en-US/docs/Web/SVG) shapes you can draw on pieces. Give the mark a name in `marks.json` and use that name in the piece's `draw.mark`.

```json
{"chest-dots": "<g fill=\"#34567a\"><circle cx=\"213\" cy=\"215\" r=\"2\"/><circle cx=\"219\" cy=\"215\" r=\"2\"/></g>"}
```

Choose from these SVG elements when you write the mark.

```text
path circle ellipse rect line polyline polygon g
```

Choose from these attributes and put double quotes around each value. Keep `url(...)` out of the values.

```text
d cx cy r rx ry x y x1 x2 y1 y2 width height points fill stroke
stroke-width stroke-dasharray stroke-linecap stroke-linejoin opacity
fill-opacity fill-rule stroke-opacity transform
```

The drawing frame is the coordinate space where you place the mark. One inch equals 10 units, with the center line at `x = 180` and the neck point of the shoulder at `y = 150`.

## Body

Set your figure on the Avatar page, which you open from Settings, or with `lookbook body`. A new closet starts with a regular, straight figure that's 68 inches tall, with fair skin and short, dark brown hair. Any setting you leave unset uses a default. Run `lookbook body --json` to see the figure's measurements and colors.

You can enter height in feet and inches, inches, centimeters, or meters. A number on its own is in inches.

Measure the chest, waist, and hips around the body. The defaults in the table are in inches for a figure that's 68 inches tall. At another height, Lookbook multiplies each default by the height divided by 68. A measurement you give replaces the corresponding default.

Choosing a different Build or Shape on the Avatar page resets chest, waist, and hips to their defaults. You can enter your measurements again before you save. With `lookbook body --build` or `--shape`, each measurement goes back to its default unless you set it with `--chest`, `--waist`, or `--hips` in the same command.

| Build | Shape | Chest | Waist | Hips |
| --- | --- | ---: | ---: | ---: |
| Slim | Straight | 34 | 27 | 35 |
| Regular | Straight | 38 | 32 | 38.5 |
| Broad | Straight | 42 | 36 | 41.5 |
| Full | Straight | 46 | 42 | 46 |
| Slim | Curved | 33 | 25 | 35.5 |
| Regular | Curved | 37 | 29 | 40 |
| Broad | Curved | 41 | 33.5 | 44 |
| Full | Curved | 46 | 39 | 49 |

In inches, you can enter a height from 54 to 84 and a chest measurement from 26 to 64. The waist range is 20 to 64 inches, and the hip range is 28 to 68 inches.
