# 0215: Panning stays smooth near edges with bend points

## Status
Not Started. Logged 2026-11-28.

## Goal
Moving the camera in a diagram with bend-point edges should not stutter when things move in and out of view.

## What is wrong today
The canvas draws only what is in the window (`onlyRenderVisibleElements`). React Flow drops an edge once both its end elements are outside the window, even while the curve through its bend points is still on screen, so `edgeCulling.ts` and `Canvas.tsx` turn the setting off while such an edge reaches into the window (the Workaround in [known-issues.md](../../known-issues.md), the entry on edges with waypoints). While it is off, every element is mounted.

Measured on the features sheet (172 elements, four edges with bend points), panning across it in the dev app: the number of elements drawn went from 23 to 172 and back, with everything drawn in about one frame in four, and the worst frame took 810 ms. With the bend points and the two animated edges taken out, 23 to 67 elements were drawn, never everything, and the worst frame took 30 ms. The maintainer felt the lag as things moving in and out of view.

## Tasks
- [ ] Decide the approach with the maintainer: draw every edge but only the elements in view; or keep what was mounted for longer so the switch is not one big mount; or cull edges ourselves with the real path. Check what React Flow offers first.
- [ ] Build it, with a test for the culling decision, and measure on `examples-next/features/features.chd` before and after: frames with everything drawn, and the worst frame.
- [ ] Update the known-issues entry (it says everything is drawn while the workaround holds), and the changelog.

## Notes
- The ordinary cost of mounting what comes into view could not be made to stutter in the measurement; the switch is the part to remove.
- The sheet stays as it is: it is the stress case, and the measurement above is the baseline.
