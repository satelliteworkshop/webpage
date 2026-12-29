// Place this script where the programme should appear in the host page.
(() => {
  const script = document.currentScript;
  const url = new URL("./?embed=1", script.src);
  const frame = document.createElement("iframe");
  frame.title = "Winter Satellite Workshop 2027 programme";
  frame.style.cssText = "display:block;width:100%;height:85vh;border:0";
  frame.src = url.href;

  // Keep dialogs within the visible part of even very tall programme lists.
  function viewport() {
    const rect = frame.getBoundingClientRect();
    frame.contentWindow?.postMessage({
      type: "wsw:viewport",
      top: Math.max(0, -rect.top),
      height: window.innerHeight,
    }, url.origin);
  }
  window.addEventListener("message", (event) => {
    if (event.origin !== url.origin || event.source !== frame.contentWindow ||
        event.data?.type !== "wsw:height") return;
    const height = event.data.height;
    if (!Number.isFinite(height) || height <= 0) return;
    frame.style.height = Math.min(500000, Math.ceil(height)) + "px";
    viewport();
  });
  frame.addEventListener("load", viewport);
  window.addEventListener("scroll", viewport, {passive:true});
  window.addEventListener("resize", viewport);
  script.after(frame);
})();
