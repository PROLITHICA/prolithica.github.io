import { sendEnquiry } from "./enquiry.mjs";

// Keep decorative arrows consistent, including button labels updated later by
// the multi-step forms. The original text remains available to assistive tech.
const arrowCharacters = new Set(["→", "↗", "↑", "↓", "←"]);

function circleArrows(root = document) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent || parent.closest("script, style, svg, code, pre, textarea, .arrow-circle")) {
        return NodeFilter.FILTER_REJECT;
      }
      return [...node.textContent].some((character) => arrowCharacters.has(character))
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT;
    },
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const fragment = document.createDocumentFragment();
    for (const part of node.textContent.split(/([→↗↑↓←])/)) {
      if (arrowCharacters.has(part)) {
        const badge = document.createElement("span");
        badge.className = "arrow-circle";
        badge.setAttribute("aria-hidden", "true");
        badge.textContent = part;
        fragment.append(badge);
      } else {
        fragment.append(document.createTextNode(part));
      }
    }
    node.replaceWith(fragment);
  }

  root.querySelectorAll?.("a svg").forEach((icon) => {
    if (icon.parentElement?.classList.contains("arrow-circle")) return;
    const badge = document.createElement("span");
    badge.className = "arrow-circle";
    badge.setAttribute("aria-hidden", "true");
    icon.parentNode.insertBefore(badge, icon);
    badge.append(icon);
  });
}

function installScrollMotion() {
  circleArrows();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const arrowObserver = new MutationObserver(() => circleArrows());
    arrowObserver.observe(document.body, { childList: true, subtree: true });
    return;
  }

  const installTargets = () => {
    document.querySelectorAll(".section, .folder-card, .site-footer").forEach((element) => {
      if (element.hasAttribute("data-scroll-fade")) return;
      element.setAttribute("data-scroll-fade", "");
      fadeObserver.observe(element);
    });
    document.querySelectorAll("h1, .section-heading h2").forEach(prepareTypewriter);
  };

  const fadeObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      entry.target.classList.toggle("is-in-view", entry.isIntersecting);
    }
  }, { threshold: 0.08 });

  function prepareTypewriter(heading) {
    if (heading.hasAttribute("data-scroll-typewriter")) return;
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    let index = 0;
    for (const textNode of textNodes) {
      const fragment = document.createDocumentFragment();
      for (const character of textNode.textContent) {
        if (/\s/.test(character)) {
          fragment.append(document.createTextNode(character));
          continue;
        }
        const span = document.createElement("span");
        span.className = "scroll-type-char";
        span.style.setProperty("--char-index", index++);
        span.textContent = character;
        fragment.append(span);
      }
      textNode.replaceWith(fragment);
    }
    heading.style.setProperty("--char-count", Math.max(index, 1));
    heading.setAttribute("data-scroll-typewriter", "");
  }

  const contentObserver = new MutationObserver((records) => {
    circleArrows();
    if (records.some((record) => record.addedNodes.length)) installTargets();
  });

  installTargets();
  contentObserver.observe(document.body, { childList: true, subtree: true });
}

installScrollMotion();
// Keep the address bar clean: in-page links scroll without adding "#section".
function cleanUrl() {
  if (location.hash) {
    history.replaceState(history.state, "", location.pathname + location.search);
  }
}
document.addEventListener("click", (event) => {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest("a[href*='#']");
  if (!link || link.target === "_blank") return;
  if (link.origin !== location.origin || link.pathname !== location.pathname) return;
  event.preventDefault();
  const id = decodeURIComponent(link.hash.slice(1));
  const target = id && document.getElementById(id);
  if (target) {
    target.scrollIntoView();
    if (!target.matches("a, button, input, select, textarea, [tabindex]")) {
      target.tabIndex = -1;
    }
    target.focus({ preventScroll: true });
  } else {
    window.scrollTo({ top: 0 });
  }
  cleanUrl();
});
// Arriving from another page via a section link: let the browser jump, then tidy.
if (location.hash) {
  if (document.readyState === "complete") requestAnimationFrame(cleanUrl);
  else addEventListener("load", () => requestAnimationFrame(cleanUrl), { once: true });
}

// ── Light / dark theme ─────────────────────────────────────────────────────
// One setting shared with Prolithica OS (same origin, same storage key), so a
// choice made on either applies to both, including tabs already open. With no
// saved choice the site follows the device setting live. Choosing the theme
// the device already uses clears the override, so it follows the device again.
const THEME_KEY = "prolithica.theme";
const LEGACY_THEME_KEYS = ["prolithica-theme", "pl.theme"];
const darkQuery = matchMedia("(prefers-color-scheme: dark)");
const themeIcons = `<svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a6.8 6.8 0 0 0 10.7 10.7Z"/></svg><svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>`;
function savedTheme() {
  try {
    for (const key of [THEME_KEY, ...LEGACY_THEME_KEYS]) {
      const value = localStorage.getItem(key);
      if (value === "light" || value === "dark") return value;
    }
  } catch (error) { /* storage disabled: follow the device */ }
  return null;
}
function deviceTheme() {
  return darkQuery.matches ? "dark" : "light";
}
function saveTheme(theme) {
  try {
    LEGACY_THEME_KEYS.forEach((key) => localStorage.removeItem(key));
    if (theme === deviceTheme()) localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch (error) { /* private mode: the choice lasts for this page */ }
}
function applyTheme(theme = savedTheme() || deviceTheme()) {
  const dark = theme === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelectorAll(".theme-toggle").forEach((button) => {
    const label = dark ? "Switch to light mode" : "Switch to dark mode";
    button.setAttribute("aria-label", label);
    button.title = label;
    const text = button.querySelector(".theme-toggle-text");
    if (text) text.textContent = dark ? "Light mode" : "Dark mode";
  });
}
function makeToggle(withText) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "theme-toggle";
  button.innerHTML = themeIcons + (withText ? '<span class="theme-toggle-text"></span>' : "");
  button.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    saveTheme(next);
    applyTheme(next);
  });
  return button;
}
document.querySelector(".nav-right")?.append(makeToggle(false));
document.querySelector("#mobile-menu")?.append(makeToggle(true));
darkQuery.addEventListener("change", () => applyTheme());
// Another tab (website or Prolithica OS) changed the shared setting.
addEventListener("storage", (event) => {
  if (event.key === null || event.key === THEME_KEY) applyTheme();
});
applyTheme();

const toggle = document.querySelector(".menu-toggle");
const menu = document.querySelector("#mobile-menu");
function closeMenu(returnFocus = false) {
  menu.hidden = true;
  toggle.setAttribute("aria-expanded", "false");
  if (returnFocus) toggle.focus();
}
if (toggle && menu) {
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
  });
  menu.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link) return;
    closeMenu();
    if (link.hash && link.pathname === location.pathname) {
      const target = document.getElementById(link.hash.slice(1));
      if (target) {
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
      }
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !menu.hidden) closeMenu(true);
  });
  matchMedia("(min-width: 901px)").addEventListener("change", (event) => {
    if (event.matches) closeMenu();
  });
}
const form = document.querySelector("#enquiry-form");
if (form) {
  const status = document.querySelector("#form-status");
  const button = form.querySelector('button[type="submit"]');
  const originalButton = button.innerHTML;
  const controls = [
    ...form.querySelectorAll(
      "input[required],textarea[required],select[required]",
    ),
  ];
  function validate(control) {
    control.setCustomValidity(
      control.value.trim() ? "" : "Please complete this field.",
    );
  }
  controls.forEach((control) =>
    control.addEventListener("input", () => validate(control)),
  );
  document.querySelectorAll("[data-interest]").forEach((link) =>
    link.addEventListener("click", () => {
      form.elements.interest.value = link.dataset.interest;
      form.elements.interest.setCustomValidity("");
    }),
  );
  function showStatus(message, state) {
    status.textContent = message;
    status.dataset.state = state;
    status.hidden = false;
  }
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    controls.forEach(validate);
    if (!form.reportValidity()) return;
    if (form.elements._honey.value) return;
    button.disabled = true;
    button.textContent = "Sending enquiry…";
    form.setAttribute("aria-busy", "true");
    showStatus("Sending your enquiry. Please keep this page open.", "pending");
    try {
      await sendEnquiry(new FormData(form));
      form.reset();
      showStatus(
        "Your enquiry has been accepted by our form service. Thank you for getting in touch. If you need to follow up, email info@prolithica.com.",
        "success",
      );
    } catch {
      showStatus(
        "We couldn’t confirm your enquiry was sent. Your entries are still here. Please try again, or email info@prolithica.com. If the request timed out, it may already have reached the service.",
        "error",
      );
    } finally {
      button.disabled = false;
      button.innerHTML = originalButton;
      form.removeAttribute("aria-busy");
      status.focus({ preventScroll: true });
    }
  });
}
