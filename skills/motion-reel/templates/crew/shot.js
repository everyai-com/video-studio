// Shot __ID__ · lane __LANE__ (reference/CREW.md). Intent and beats live in docs/edl.json; the editor owns timing and cuts.
// Write only this file (plus your lane's own assets: anatomy/<name>/, clayzo/<shot>/). Never edit another shot.
//   S.at('mark')  this shot's mark as a film beat (from edl.json: <id>.<mark>)
//   S.b0, S.b1    the shot's first and last beat;  S.local(b) = b - S.b0
//   The cut into this shot (hard, match, whip, wipe, push) is applied to S.root by the engine. Don't animate the cut.
//   Hand-off: if the next shot match-cuts on a shape, end with that shape where the treatment says.
C.shot('__ID__', {
  build(root, S) {
    // DOM, brush marks (BRUSH.mount), anatomy figures (ANAT.mount), Clayzo layers (C.clayzo) — once.
    // Declare this shot's promises: C.check('<what>', S.at('mark'), () => …, { … })
  },
  run(t, b, S) {
    // put() everything you animate, every frame, from t and S.at(...) only.
  },
});
