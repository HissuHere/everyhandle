// Docs page: copy buttons on every code block, and the contents list follows your place.
import { wireCopy } from "./common.js";

for (const pre of document.querySelectorAll(".doc pre")) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Copy";
  const box = document.createElement("div");
  box.className = "code";
  pre.replaceWith(box);
  box.append(pre, button);
  wireCopy(button, pre);
}

const links = new Map([...document.querySelectorAll(".toc a")].map((a) => [a.hash.slice(1), a]));
const sections = [...document.querySelectorAll(".doc > section")];
function mark() {
  const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  const current = atEnd ? sections.at(-1) : sections.findLast((s) => s.getBoundingClientRect().top < 140) ?? sections[0];
  for (const [id, a] of links) a.toggleAttribute("aria-current", id === current.id);
}
addEventListener("scroll", mark, { passive: true });
mark();

// A link to one platform's guide opens it.
function openTarget() {
  const target = location.hash && document.getElementById(location.hash.slice(1));
  if (target?.tagName === "DETAILS") target.open = true;
}
addEventListener("hashchange", openTarget);
openTarget();
