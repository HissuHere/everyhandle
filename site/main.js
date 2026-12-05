// Home page: the terminal demo and the hero wires.
import { whenSeen } from "./common.js";

// The terminal demo loads only when it is near. Without scripts the plain text stays.
const stage = document.getElementById("stage");
whenSeen(stage.parentElement, async () => {
  try {
    const { mount } = await import("./demo.jsx");
    mount(stage);
  } catch {
    stage.parentElement.classList.add("no-stage"); // show the plain text instead
  }
}, 0.1);

// The wires fire again when you point at the picture.
const flow = document.querySelector(".flow");
flow.addEventListener("pointerenter", () => {
  for (const animation of flow.getAnimations({ subtree: true })) {
    animation.cancel();
    animation.play();
  }
});
