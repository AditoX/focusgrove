import { paint } from "../src/Landscape.jsx";
import { bindTheme } from "../src/theme";
bindTheme(document.querySelector("#theme"));

const canvas = document.createElement("canvas");
canvas.width = 1600;
canvas.height = 840;
canvas.setAttribute("aria-hidden","true");
canvas.className = "landscape";
document.querySelector(".hero").prepend(canvas);
paint(canvas);
