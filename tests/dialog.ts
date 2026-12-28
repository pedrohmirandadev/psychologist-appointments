/** jsdom has no modal dialogs: open and close them by attribute, as the components expect. */
export function installDialog() {
  HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };
}
