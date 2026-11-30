/**
 * Static loading screen shown from the first HTML paint until the client boots.
 * Server-rendered with an inline ticker so it animates before any JS bundle loads;
 * `liftBootScreen()` fades it out once the app has mounted.
 */

const BOOT_TICKER = `(function () {
  var bar = document.querySelector("#boot .boot-bar i");
  var status = document.querySelector("#boot .boot-status");
  var at = 0.1;
  var milestones = [
    [0.25, "Charging pulse cannons..."],
    [0.5, "Plotting stage vectors..."],
    [0.72, "Fueling the Nighthawk..."],
    [0.9, "Arming the arcade..."]
  ];
  var idx = 0;
  var ticker = setInterval(function () {
    if (idx < milestones.length && at < 0.9) {
      window.__boot && window.__boot.step(milestones[idx][0], milestones[idx][1]);
      idx++;
    }
  }, 320);
  window.__boot = {
    step: function (fraction, label) {
      if (fraction < at) return;
      at = fraction;
      if (bar) bar.style.width = Math.round(fraction * 100) + "%";
      if (status && label) status.textContent = label;
      if (fraction >= 1) clearInterval(ticker);
    }
  };
})();`;

export function BootScreen() {
  return (
    <>
      <div id="boot" role="status" aria-live="polite" aria-label="Loading 2141" suppressHydrationWarning>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="boot-mark" src="/brand/hall-of-the-gods.webp" alt="" />
        <div className="boot-progress">
          <div className="boot-bar">
            <i suppressHydrationWarning />
          </div>
          <small className="boot-status" suppressHydrationWarning>
            Initializing engine...
          </small>
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: BOOT_TICKER }} />
    </>
  );
}
