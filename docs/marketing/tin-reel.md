# A mountain on a tin

[Play the silent motion study](tin-reel-preview.html) · [View the five-frame storyboard](tin-reel.html) · [LEON-546](https://linear.app/leon-personal/issue/LEON-546)

**10-second Instagram Reel for Guirui Matcha** · Vertical 1080 × 1920 · 30 fps · 300 frames

The complete white tin opens to reveal its refill. The engraved lines spread into the landscape between Guirui farm and Fanjing Mountain Summit. After a 1.7-second pause, the lines curl back around the body and the tin closes. The closed tin holds for 0.7 seconds across the loop.

## Proposed sound

Record the tin close to the microphone. Let the cap slide and inner lid ring briefly. Stretch the tail of that ring into one low, warm note underneath the loop. As the map opens, blend in a breeze moving through tea leaves. Use a field recording from the garden if one is available. Let the map hold without any chimes on the pins. Use a fresh recording of the lid settling at 9.1 s and carry its quiet resonance through the loop. Skip voiceover and percussion.

## Edit and sound

| Time | Picture and movement | Sound |
| --- | --- | --- |
| 0–0.6 s | Hold the centered tin for 0.2 s. Ease back to make room for the cap. | A low sustained note continues across the loop. |
| 0.6–2 s | Lift the cap, inner lid and sealed refill in sequence. | Soft friction and a light metal tick. |
| 2–3.1 s | Pause on the open stack for 0.1 s. Fade the parts away over 1 s. At 2.3 s the contours begin to widen and rise while the white tin is still visible. | Let the ring decay. |
| 3.1–4.1 s | Continue the same movement until the full map fills the width of the frame. | Bring in a little wind. |
| 4.1–5.8 s | Hold the terrain still. Fade the two pins in and out over 0.2 s at each end of the hold. | Leave space to read the map. |
| 5.8–6.8 s | Draw the contours down toward the body of the tin. | Let the wind recede. |
| 6.8–7.9 s | Fade in the open stack as the lines continue to shrink. The lines settle onto the body at 7.6 s. The tin reaches full opacity at 7.8 s. | Bring back the low note. |
| 7.9–9.1 s | Seat the refill first, then the inner lid, then the cap. | A soft tap as the cap seats. |
| 9.1–10 s | Return to the opening scale by 9.5 s and hold. | Sustain the note through the loop. |

Only the two place labels appear over the artwork. Check the sequence on mute.

## Reuse the homepage sequence

Use `min(t, 9.9 - t)` for the map and fades. After 7.9 seconds, run the closing movement on its own timing. At 30 fps, export frames 0 through 299. The next frame is the start of the next cycle.

1. **Tin.** Keep the [six transparent layers](../../apps/storefront/public/images/products/tin-parts/) on their shared 800 × 1888 canvas in [homepage order](../../apps/storefront/src/modules/home/components/tin-unfold/index.tsx). Drive [the opening transforms](../../apps/storefront/src/styles/globals.css) from 0 to 1 between 0.6 and 2 seconds on the shared clock. Reverse those transforms over 1.2 seconds from 7.9 to 9.1 seconds, then ease back to the opening scale over 0.4 seconds. The same front rim masks the refill in both directions.
2. **Engraving.** Use the [homepage transition](../../apps/storefront/src/modules/home/components/farm-contours/index.tsx) between 2.1 and 3.1 seconds on the shared clock. Ease both ends of the dissolve over 30 frame intervals. Align the projected strokes at 1660/1888 of the open stack height. Keep the curves aligned for the first 0.2 s of the outward dissolve and the last 0.2 s of the return.
3. **Map.** Use [readContours and unwrap](../../apps/storefront/src/modules/home/components/farm-contours/projection.ts) with the [registered landscape](../../apps/storefront/public/images/guirui/fanjing-landscape.svg). From 2.3 to 4.1 seconds on the shared clock, ease the 18 strokes between the 15° cylindrical projection and the full 108 × 40 view box at 96% of frame width. Reverse the same path coordinates and vertical offset after the hold. Each fade overlaps 0.8 s of contour movement.

| Pin | Position from left and top | Label treatment |
| --- | --- | --- |
| Guirui farm | 20.64%, 73.18% | Ringed green dot with a line down to “Guirui farm” |
| Fanjing Mountain Summit | 75%, 55% | Dark dot with a line up to “Fanjing Mountain” and “Summit” |

The farm marker uses the [Guangdongping village centroid](../../scripts/product-renders/README.md) as an estimate. This is an internal production note. The on-screen label reads “Guirui farm”.

## Production references

- **Full-tin framing.** Use the [front packshot](../../apps/storefront/public/images/products/guirui-tin-cutout.webp) for scale and the [approved Blender proof](https://linear.app/leon-personal/issue/LEON-449) for the finish. Keep the cap, body and shadow fully visible. Reuse the same closed composition at both ends.
- **Playback checks.** Compare the first and last frames for a seamless loop. Watch the transition at 2.6 s and 7.3 s for doubled contours or a jump in alignment. Check the fine lines again after compression at phone size. Include the local landscape SVG and rendered layers when sharing the board.

## Instagram post

**Cover** · Use the settled front view at 0.2 s. Check the profile crop keeps the lettering and engraved band together.

**Suggested caption**

> The lines on our tin are a map of home.
>
> We traced 18 contours from a map of Fanjing Mountain in Guizhou, China, where our family grows tea. A laser reveals the steel beneath the white finish, one line at a time.
>
> When the matcha runs out, the mountain stays. Slip in a refill and brew again.

**Map credit** · Include with the caption when using the terrain artwork, following the storefront credit.

> Map adapted from Copernicus DEM GLO-30, produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA. All rights reserved.

Before posting, compare the render with a finished sample for mark contrast and refill fit. The storyboard uses design proofs.
