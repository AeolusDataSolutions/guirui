# Product renders

Blender scenes for the Guirui packshots and the refillable tin animation. They need Blender 5.3,
ImageMagick and librsvg. The renders use the wordmark in `apps/storefront/public/images/brand`.

- `render-matte-tin.sh <packed-finish-proof.blend> <out-dir>` renders the current matte-white tin,
  the sealed refill on its own, and the storefront scroll-apart layers. Use the approved Blender proof
  from the Guirui packaging handoff. It contains the packed Fanjing laser mask and finish materials.
- `render.sh <out-dir>` renders the original brushed-metal tin and the stick-pack cut-outs. Render the
  original tin in a scratch directory to preserve the newer finished-tin files.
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

## Homepage terrain

The retail homepage uses `apps/storefront/public/images/guirui/fanjing-landscape.svg`.
The original tin layers include the engraving. The map stays hidden until the
sticky opening finishes. The SVG then takes over at the same position, holding
the original strokes in place until the tin disappears. Its initial curvature
uses a 37.5 mm radius and a 15° camera elevation. Keep the projection aligned with
the 800 × 1888 animation layers when changing the camera or render dimensions.
The continuous terrain comes from
[Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/) tile N27E108.
To match the engraving, smooth elevations with a Gaussian filter (sigma 16 grid
cells on each axis) before tracing contours at 175 m intervals starting at 850 m.
The tin’s `guirui-75x80-laser-master.svg` beside `guirui-75x80-finish.blend` in the
packaging handoff omits contours beneath the wordmark. The flat map includes
the complete terrain behind that gap. Keep the web crop (`62 4 108 40`) and
marker percentages in sync.

Run `python3 scripts/product-renders/register-contours.py /path/to/guirui-75x80-laser-master.svg`
to rebuild the SVG's `data-tin` coordinates. Each of the 18 laser strokes is
paired with the corresponding terrain line at the same elevation. Repeated
anchors expand into the additional map detail. If the terrain export changes
its path order, check the stroke indices and the split at the wordmark first.

The garden marker represents Guangdongping village in [Guirui’s growing area](https://www.tongren.gov.cn/2024/0731/322119.shtml).
It uses the [Guizhou village boundary](https://github.com/chenzhuanxin/china-administrative-divisions-5level/releases/tag/v2026.10)
centroid (522226206213, 27.922137 N, 108.522257 E). Replace this estimate when a
verified garden pin is available. To place a point, scale longitude by cos(27.915°)
and use south-positive latitude, then rotate, scale and translate to match the
packaging reference points in SVG units.

| Reference | Latitude N | Longitude E | x | y |
| --- | --- | --- | --- | --- |
| Lijiazhai (factory village) | 27.919762 | 108.475643 | 68.98 | 37.46 |
| Red Clouds Golden Summit | 27.9089 | 108.6956 | 143 | 26 |
| Guangdongping (approximate) | 27.922137 | 108.522257 | 84.29 | 33.27 |
