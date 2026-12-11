// Setzt das Farbschema, bevor die Seite gezeichnet wird (kein Aufblitzen des falschen Themes).
// Klassisches Skript, absichtlich ohne Module: läuft im <head> vor dem CSS.
// Auswahl aus dem Browser (lf12.theme) oder für Demo und Screenshots per Adresse: ?farbe=aqua&modus=dunkel
(function () {
  var FARBEN = ["kohle", "galaxie", "aqua"], MODI = ["hell", "dunkel", "auto"];
  // Standard für alle ohne eigene Wahl: Aqua hell (Teamentscheidung 11.12.2026)
  var wahl = { farbe: "aqua", modus: "hell" };
  try {
    var gespeichert = JSON.parse(localStorage.getItem("lf12.theme") || "null");
    if (gespeichert && FARBEN.indexOf(gespeichert.farbe) >= 0) wahl.farbe = gespeichert.farbe;
    if (gespeichert && MODI.indexOf(gespeichert.modus) >= 0) wahl.modus = gespeichert.modus;
  } catch (e) { /* ohne Speicher: Standard */ }
  var adresse = new URLSearchParams(location.search);
  if (FARBEN.indexOf(adresse.get("farbe")) >= 0) wahl.farbe = adresse.get("farbe");
  if (MODI.indexOf(adresse.get("modus")) >= 0) wahl.modus = adresse.get("modus");
  var dunkel = window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  var html = document.documentElement;
  html.setAttribute("data-farbe", wahl.farbe);
  html.setAttribute("data-modus-wahl", wahl.modus);
  html.setAttribute("data-modus", wahl.modus === "auto" ? (dunkel ? "dunkel" : "hell") : wahl.modus);
})();
