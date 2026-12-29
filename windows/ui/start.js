// The app's first screen: on to the plow page, or a clear word when there is no internet yet.
const PAGE = "https://jngor.github.io/plow-weather/";
const offline = document.getElementById("offline"), again = document.getElementById("again");

function go() {
  localStorage.setItem("opened", "yes");
  location.replace(PAGE);
}
async function start() {
  again.disabled = true;
  try {
    await fetch(PAGE, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(15000) });
    go();
  } catch {
    offline.hidden = false;
    again.disabled = false;
    again.focus();
  }
}
again.addEventListener("click", start);
addEventListener("online", start);
// Once it has been open, the page keeps a copy of itself on this PC, so there is nothing to check.
if (localStorage.getItem("opened")) go(); else start();
