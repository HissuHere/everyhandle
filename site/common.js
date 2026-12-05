// Shared by every page: copy buttons and the footer wave.
export const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

export const whenSeen = (node, run, threshold = 0.3) => {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    run();
  }, { threshold });
  observer.observe(node);
};

export function wireCopy(button, source) {
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(source.textContent);
      button.textContent = "Copied";
    } catch {
      getSelection().selectAllChildren(source);
      button.textContent = "Press Ctrl+C";
    }
    setTimeout(() => (button.textContent = "Copy"), 2000);
  });
}

for (const button of document.querySelectorAll("[data-copy]")) wireCopy(button, document.getElementById(button.dataset.copy));
const rail = document.querySelector(".rail");
if (rail) whenSeen(rail, () => rail.classList.add("play"));
