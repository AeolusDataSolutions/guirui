# Product renders

Blender scenes for the Guirui packshots and the refillable tin animation. They need Blender 5.3,
ImageMagick and librsvg. The renders use the wordmark in `apps/storefront/public/images/brand`.

- `render.sh <out-dir>` renders the tin and stick-pack cut-outs and the scroll-apart layers used on the retail site.
- `tin_parts.py` builds the tin's working parts, rigged and animated, as one `.blend`:

```sh
./render.sh /tmp/renders 16          # once, to make the engraving textures
RENDER_DIR=/tmp/renders blender -b -P tin_parts.py -- /tmp/guirui-refillable-tin.blend
```

## Parts and controls

| Control | Moves |
| --- | --- |
| `CTRL Tin` | the whole tin, with its cap and inner lid |
| `CTRL Cap` | the outer slip cap |
| `CTRL Inner Lid` | the pull lid and its knob |
| `CTRL Refill` | the sealed refill; its `peel` property (0 to 1) rolls the foil back |
| `CTRL Seal` | the foil and tab, to take them away once peeled |
| `CTRL Empty` | the empty can |

Timeline markers: 1 Open, 146 Remove empty, 234 Insert refill, 326 Peel seal, 428 Close, 585 End
(30 fps).

The tin is the seller's size, 75 x 80 mm with a 0.5 mm wall; the refill is a stock 65 x 50 mm can.
The seam height, mouth, inner lid and refill shape are estimates until samples are measured. The fit
values are constants at the top of `tin_parts.py`. Check a change by moving through the timeline: no
part should pass through another.

`tin_layers.py` renders the same parts as transparent layers for the scroll-apart tin on the product
pages (`apps/storefront/public/images/products/tin-parts`). If the offsets or the canvas change,
update `.tin-reveal-*` in the storefront's `globals.css`.
