# Pose Party artwork handoff

The original soft-toy design is registered in art/art.js. Ship that file and the 37 WebPs directly in art/, along with the updated js/figure.js. Keep filenames case-sensitive. No game runtime dependencies or new voice IDs. Exclude art/concepts/ from the offline list and release assets. It contains development files, including the rig and gallery proofs.

## Offline installation

In the existing classic sw.js bump VERSION to a new value. Add this before FILES.

    importScripts('./art/art.js');

Include this spread inside FILES, keeping the existing art/art.js entry.

    ...POSE_ART.ids.map(id => 'art/' + id + '.' + POSE_ART.ext),

The current addAll requires every path to exist. The proposed list passed a local file check. Test a new install and an update from the previous cache. Reload online once after activation, switch offline and check unvisited cards, the album, all warm-ups and the how-to view. A missing image falls back to the drawn gymnast, so check that the soft-toy art appears.

## My gymnast

The new art is pre-rendered. Keep skin, hair, outfit and style preferences for the drawn gymnast. Add a Soft toy / Custom choice in settings, saving a separate look.useArt boolean, default true. In applyLook add the line below, then refresh visible figures when the mode changes.

    FIG.useArt = data.look.useArt !== false;

When Soft toy is selected, hide the three colour controls and the drawn-style buttons. With Custom selected, the existing FIG.style and CSS variables work as before. No saved progress needs resetting.

## Review

Open _styles.html for all poses or _styles.html?ids=frog,bridge,scorpion for a subset. Verify portrait and landscape on the target tablet. Cartwheel depicts one instant. Have a gymnastics coach review the illustrations and tips before using them as instruction, especially balances and inversions.

For art revisions, the rig is Quaternius Universal Base Characters (CC0), sourced from the CanvasPro mirror. See concepts/SOURCE.md for upstream details. Only the female geometry and skeleton were used. The custom renderer supplies its own materials, head and hair. From art/concepts run python batch.py full using Python with numpy, scipy, numba, Pillow and opencv-python. The three approved originals are copied from 0-*.webp.
