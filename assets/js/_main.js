/* Move keyboard focus to the content when using skip navigation. */

const main = document.querySelector('#main');
const skipLink = document.querySelector('.skip-link');
if (main && skipLink) {
  main.tabIndex = -1;
  skipLink.addEventListener('click', () => main.focus());
}
