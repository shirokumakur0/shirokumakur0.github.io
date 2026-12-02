/* Progressive enhancement for navigation and profile links. */

function responsiveDisclosure(container, button, panel, breakpoint) {
  if (!container || !button || !panel) return;
  const wideScreen = window.matchMedia(breakpoint);
  let open = false;

  function render() {
    button.hidden = wideScreen.matches;
    button.setAttribute('aria-expanded', String(open));
    panel.hidden = !wideScreen.matches && !open;
  }

  function close(restoreFocus = false) {
    if (!open) return;
    open = false;
    render();
    if (restoreFocus && !button.hidden) button.focus();
  }

  button.addEventListener('click', () => {
    open = !open;
    render();
  });
  container.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      close(true);
    }
  });
  document.addEventListener('click', (event) => {
    if (!container.contains(event.target)) close();
  });
  container.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !container.contains(event.relatedTarget)) close();
  });
  wideScreen.addEventListener('change', () => {
    const hadPanelFocus = panel.contains(document.activeElement);
    open = false;
    render();
    if (hadPanelFocus && panel.hidden) button.focus();
  });
  render();
}

responsiveDisclosure(
  document.querySelector('#site-nav'),
  document.querySelector('.site-nav__toggle'),
  document.querySelector('#site-nav-links'),
  '(min-width: 64em)'
);
responsiveDisclosure(
  document.querySelector('.author__urls-wrapper'),
  document.querySelector('.author__links-toggle'),
  document.querySelector('#author-links'),
  '(min-width: 925px)'
);

const main = document.querySelector('#main');
const skipLink = document.querySelector('.skip-link');
if (main && skipLink) {
  main.tabIndex = -1;
  skipLink.addEventListener('click', () => main.focus());
}
