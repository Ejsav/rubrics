// The HTML already contains the Monday example. A link to another run, or to the one-page sheet,
// must not flash that score first, so the page stays hidden until the app has drawn the right one.
if (/[?&](day|start|min|early5k|view)=/.test(location.search)) {
  document.documentElement.classList.add('opening')
  // If the app never arrives, show the example rather than nothing.
  setTimeout(() => document.documentElement.classList.remove('opening'), 5000)
}
